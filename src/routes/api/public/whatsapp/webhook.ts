import { createFileRoute } from "@tanstack/react-router";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-webhook-token",
} as const;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function normalizeEvent(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[._-]/g, "");
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function dataRow(payload: unknown) {
  const root = asRecord(payload);
  const data = root.data;
  return asRecord(Array.isArray(data) ? data[0] : data);
}

function getMessageId(payload: unknown) {
  const root = asRecord(payload);
  const row = dataRow(payload);
  const rowKey = asRecord(row.key);
  const updateKey = asRecord(asRecord(row.update).key);
  const rootKey = asRecord(root.key);
  return String(rowKey.id ?? row.id ?? row.messageId ?? updateKey.id ?? rootKey.id ?? "");
}

function statusFromPayload(payload: unknown) {
  const root = asRecord(payload);
  const row = dataRow(payload);
  const raw = asRecord(row.update).status ?? row.status ?? root.status;
  if (raw === 4 || String(raw).toLowerCase() === "read") return "read";
  if (raw === 3 || ["delivery_ack", "delivered"].includes(String(raw).toLowerCase())) {
    return "delivered";
  }
  if (raw === 2 || ["server_ack", "sent"].includes(String(raw).toLowerCase())) return "sent";
  if (["error", "failed"].includes(String(raw).toLowerCase())) return "failed";
  return null;
}

function inboundMessage(payload: unknown) {
  const root = asRecord(payload);
  const row = dataRow(payload);
  const key = Object.keys(asRecord(row.key)).length ? asRecord(row.key) : asRecord(root.key);
  if (!Object.keys(row).length || key.fromMe) return null;
  const remote = String(key.remoteJid ?? row.remoteJid ?? "");
  const phone = remote.split("@")[0].replace(/\D/g, "");
  const message = asRecord(row.message);
  const content =
    message.conversation ??
    asRecord(message.extendedTextMessage).text ??
    asRecord(message.imageMessage).caption ??
    asRecord(message.videoMessage).caption ??
    "Mensagem recebida";
  return phone
    ? { phone, content: String(content), externalId: String(key.id ?? "") || null }
    : null;
}

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        const [{ supabaseAdmin }, { asDynamicClient }, { readIntegrationSecret }] =
          await Promise.all([
            import("@/integrations/supabase/client.server"),
            import("@/integrations/supabase/dynamic-client"),
            import("@/lib/whatsapp.functions"),
          ]);
        const db = asDynamicClient(supabaseAdmin);
        const token =
          new URL(request.url).searchParams.get("token") ||
          request.headers.get("x-webhook-token") ||
          "";
        const { data: config, error: configError } = await supabaseAdmin
          .from("app_config")
          .select("system_settings")
          .limit(1)
          .maybeSingle();
        if (configError) return json(500, { ok: false, error: "configuração indisponível" });
        const expected =
          (await readIntegrationSecret("whatsapp_webhook_token")) ||
          String(asRecord(asRecord(config?.system_settings).whatsapp).webhook_token ?? "");
        if (!expected || token !== expected)
          return json(401, { ok: false, error: "token inválido" });

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json(400, { ok: false, error: "corpo inválido" });
        }

        const root = asRecord(body);
        const rootData = asRecord(root.data);
        const nestedInstance = asRecord(rootData.instance);
        const event = normalizeEvent(root.event ?? root.type);
        const instanceName = String(
          root.instance ??
            root.instanceName ??
            (typeof rootData.instance === "string" ? rootData.instance : undefined) ??
            nestedInstance.instanceName ??
            nestedInstance.instance ??
            root.sender ??
            "",
        );
        const instanceResult = instanceName
          ? await db
              .from("whatsapp_instance")
              .select("id,company_id")
              .eq("instance_name", instanceName)
              .maybeSingle()
          : { data: null, error: null };

        if (instanceResult.error) {
          return json(500, { ok: false, error: "falha ao localizar instância" });
        }
        const instance = instanceResult.data as { id: string; company_id: string } | null;

        if (!instance) return json(200, { ok: true, ignored: "instance_not_found" });

        if (event.includes("connectionupdate")) {
          const state = String(rootData.state ?? root.state ?? "").toLowerCase();
          const connected = ["open", "connected"].includes(state);
          const phone = String(rootData.wuid ?? nestedInstance.wuid ?? rootData.phone ?? "").split(
            "@",
          )[0];
          const { error } = await db
            .from("whatsapp_instance")
            .update({
              status: connected
                ? "connected"
                : state === "connecting"
                  ? "connecting"
                  : "disconnected",
              phone: phone || null,
              last_error: null,
              last_sync_at: new Date().toISOString(),
              ...(connected ? { last_connected_at: new Date().toISOString() } : {}),
            })
            .eq("id", instance.id);
          if (error) return json(500, { ok: false, error: "falha ao atualizar conexão" });
        }

        if (event.includes("messagesupdate") || event.includes("sendmessage")) {
          const externalId = getMessageId(body);
          const status = statusFromPayload(body);
          if (externalId && status) {
            const stamp = new Date().toISOString();
            const { error } = await db
              .from("whatsapp_message_log")
              .update({
                status,
                ...(status === "delivered" ? { delivered_at: stamp } : {}),
                ...(status === "read" ? { read_at: stamp, delivered_at: stamp } : {}),
              })
              .eq("company_id", instance.company_id)
              .eq("external_id", externalId);
            if (error) return json(500, { ok: false, error: "falha ao atualizar mensagem" });
          }
        }

        if (event.includes("messagesupsert")) {
          const inbound = inboundMessage(body);
          if (inbound) {
            if (inbound.externalId) {
              const { data: duplicate } = await db
                .from("whatsapp_message_log")
                .select("id")
                .eq("company_id", instance.company_id)
                .eq("external_id", inbound.externalId)
                .maybeSingle();
              if (duplicate) return json(200, { ok: true, ignored: "duplicate_message" });
            }
            const { error } = await db.from("whatsapp_message_log").insert({
              company_id: instance.company_id,
              instance_id: instance.id,
              direction: "inbound",
              event_key: "inbound",
              phone: inbound.phone,
              content: inbound.content,
              status: "received",
              external_id: inbound.externalId,
            });
            if (error) return json(500, { ok: false, error: "falha ao registrar mensagem" });
            try {
              const { handleInboundWhatsAppAi } = await import("@/lib/whatsapp-ai.functions");
              await handleInboundWhatsAppAi({
                companyId: instance.company_id,
                instanceId: instance.id,
                phone: inbound.phone,
                content: inbound.content,
              });
            } catch (error) {
              console.warn("[whatsapp] inbound AI processing failed", error);
            }
          }
        }

        return json(200, { ok: true });
      },
    },
  },
});
