import { getPublicAppUrl, normalizePublicAppUrl } from "./public-app-url.server";
import { companyRegion } from "./company-region";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseISO } from "date-fns";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { asDynamicClient } from "@/integrations/supabase/dynamic-client";
import type { WhatsAppTemplate } from "@/lib/whatsapp-templates";
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  WHATSAPP_EVENT_KEYS,
  mergeWhatsAppTemplates,
  renderWhatsAppTemplate,
} from "@/lib/whatsapp-templates";

const EVENT_KEYS = WHATSAPP_EVENT_KEYS;

export type EvolutionConfig = {
  enabled: boolean;
  base_url: string;
  api_key: string;
};

type JsonRecord = Record<string, unknown>;
type ServerContext = { supabase: typeof supabaseAdmin };
type WhatsAppSettings = JsonRecord & {
  webhook_token?: string;
  evolution?: Partial<EvolutionConfig>;
};
type WhatsAppInstance = {
  id: string;
  company_id: string;
  instance_name: string;
  status: "disconnected" | "connecting" | "connected" | "error";
  phone?: string | null;
  display_name?: string | null;
  last_error?: string | null;
};
type WhatsAppLog = {
  id: string;
  event_key?: string | null;
  phone: string;
  status: string;
  error?: string | null;
  sent_at?: string | null;
  created_at: string;
};

const adminDb = asDynamicClient(supabaseAdmin);

export async function readIntegrationSecret(key: string) {
  const { data, error } = await adminDb
    .from("integration_secret")
    .select("secret_value")
    .eq("key", key)
    .maybeSingle();
  if (error) return "";
  return String(data?.secret_value ?? "");
}

export async function writeIntegrationSecret(key: string, secretValue: string) {
  if (!secretValue) return;
  const { error } = await adminDb
    .from("integration_secret")
    .upsert({ key, secret_value: secretValue }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function nestedValue(value: unknown, ...path: string[]) {
  let current: unknown = value;
  for (const key of path) current = asRecord(current)[key];
  return current;
}

function randomToken(length = 36) {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => chars[byte % chars.length]).join("");
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

export { normalizeBrazilPhone as normalizePhone } from "./booking-guards";

export async function assertSuperAdmin(context: ServerContext) {
  const { data, error } = await context.supabase.rpc("is_super_admin");
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Apenas o SuperAdmin pode configurar o provedor.");
}

export async function assertCompanyManager(context: ServerContext, companyId: string) {
  const { data: isSuperAdmin } = await context.supabase.rpc("is_super_admin");
  if (isSuperAdmin) return;
  const { data, error } = await context.supabase.rpc("has_company_role", {
    _company_id: companyId,
    _roles: ["owner", "admin"],
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Sem permissão para gerenciar o WhatsApp desta barbearia.");
}

async function loadOrCreateAppConfig() {
  const { data: existing, error } = await supabaseAdmin
    .from("app_config")
    .select("id,system_settings")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (existing) return existing;
  const { data, error: createError } = await supabaseAdmin
    .from("app_config")
    .insert({ app_name: "Kortzo", super_admin_emails: [], system_settings: {} })
    .select("id,system_settings")
    .single();
  if (createError) throw new Error(createError.message);
  return data;
}

export async function readWhatsAppSettings() {
  const row = await loadOrCreateAppConfig();
  const settings = asRecord(row.system_settings);
  const whatsapp = asRecord(settings.whatsapp) as WhatsAppSettings;
  const evolution = whatsapp.evolution ?? {};
  const secureApiKey = await readIntegrationSecret("whatsapp_evolution_api_key");
  const config: EvolutionConfig = {
    enabled: Boolean(evolution.enabled),
    base_url: normalizeBaseUrl(String(evolution.base_url ?? "")),
    api_key: secureApiKey || String(evolution.api_key ?? ""),
  };
  return { row, settings, whatsapp, config };
}

async function ensureWebhookToken() {
  const { whatsapp } = await readWhatsAppSettings();
  const secureToken = await readIntegrationSecret("whatsapp_webhook_token");
  if (secureToken) return secureToken;
  if (whatsapp.webhook_token) {
    const legacyToken = String(whatsapp.webhook_token);
    await writeIntegrationSecret("whatsapp_webhook_token", legacyToken);
    return legacyToken;
  }
  const webhookToken = randomToken();
  await writeIntegrationSecret("whatsapp_webhook_token", webhookToken);
  return webhookToken;
}

async function evolutionRequest(path: string, init: RequestInit = {}, override?: EvolutionConfig) {
  const { config } = override ? { config: override } : await readWhatsAppSettings();
  if (!config.enabled || !config.base_url || !config.api_key) {
    throw new Error("Evolution API ainda não foi configurada pelo SuperAdmin.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${config.base_url}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        apikey: config.api_key,
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    const raw = await response.text();
    let body: unknown = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = { message: raw };
    }
    if (!response.ok) {
      const responseMessages = nestedValue(body, "response", "message");
      const message =
        (Array.isArray(responseMessages) ? responseMessages[0] : responseMessages) ??
        asRecord(body).message ??
        asRecord(body).error ??
        `Erro ${response.status}`;
      throw new Error(Array.isArray(message) ? message.join(", ") : String(message));
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

function extractQrCode(payload: unknown) {
  const value =
    asRecord(payload).base64 ??
    nestedValue(payload, "qrcode", "base64") ??
    nestedValue(payload, "qrcode", "code") ??
    asRecord(payload).code ??
    asRecord(payload).pairingCode ??
    "";
  return String(value);
}

function readConnectionState(payload: unknown) {
  const state = String(
    nestedValue(payload, "instance", "state") ??
      asRecord(payload).state ??
      asRecord(payload).connectionStatus ??
      "",
  );
  return ["open", "connected", "CONNECTED"].includes(state) ? "connected" : "disconnected";
}

async function configureEvolutionWebhook(instanceName: string) {
  const publicUrl = await getPublicAppUrl();
  if (!publicUrl)
    throw new Error(
      "Defina o endereço público do software no Superadmin, em WhatsApp e IA, antes de conectar o número.",
    );
  const token = await ensureWebhookToken();
  try {
    await evolutionRequest(`/webhook/set/${encodeURIComponent(instanceName)}`, {
      method: "POST",
      body: JSON.stringify({
        webhook: {
          enabled: true,
          url: `${publicUrl}/api/public/whatsapp/webhook?token=${encodeURIComponent(token)}`,
          webhookByEvents: false,
          events: ["CONNECTION_UPDATE", "MESSAGES_UPSERT", "MESSAGES_UPDATE", "SEND_MESSAGE"],
        },
      }),
    });
  } catch (error) {
    throw new Error(
      "A Evolution respondeu, mas não confirmou a configuração de recebimento das mensagens. Confira a URL e a chave no Superadmin e tente novamente.",
    );
  }
}

const EvolutionConfigSchema = z.object({
  enabled: z.boolean(),
  public_app_url: z.string().trim().max(500).optional().default(""),
  base_url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => !value || URL.canParse(value), "Informe uma URL válida"),
  api_key: z.string().trim().max(500).optional().default(""),
});

export const getWhatsAppProviderConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context);
    const { config } = await readWhatsAppSettings();
    return {
      enabled: config.enabled,
      base_url: config.base_url,
      has_api_key: Boolean(config.api_key),
      api_key_hint: config.api_key ? `••••${config.api_key.slice(-4)}` : "",
      public_app_url: await getPublicAppUrl(),
    };
  });

export const saveWhatsAppProviderConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => EvolutionConfigSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context);
    const { row, settings, whatsapp, config } = await readWhatsAppSettings();
    const apiKey = data.api_key || config.api_key;
    const publicUrl = normalizePublicAppUrl(
      data.public_app_url || String(settings.public_app_url || process.env.PUBLIC_APP_URL || ""),
    );
    if (data.enabled && !publicUrl)
      throw new Error(
        "Informe o endereço público do seu software para receber mensagens e confirmações.",
      );
    if (data.enabled && !apiKey) throw new Error("Informe a chave global da Evolution API.");
    if (data.enabled && !data.base_url) throw new Error("Informe a URL da Evolution API.");
    await writeIntegrationSecret("whatsapp_evolution_api_key", apiKey);
    const { error } = await supabaseAdmin
      .from("app_config")
      .update({
        system_settings: {
          ...settings,
          public_app_url: publicUrl,
          whatsapp: {
            ...whatsapp,
            provider: "evolution",
            evolution: {
              enabled: data.enabled,
              base_url: normalizeBaseUrl(data.base_url),
            },
          },
        },
      })
      .eq("id", row.id);
    if (error) throw new Error(error.message);
    await ensureWebhookToken();
    return { ok: true };
  });

export const testWhatsAppProviderConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context);
    const payload = await evolutionRequest("/instance/fetchInstances", { method: "GET" });
    return { ok: true, instances: Array.isArray(payload) ? payload.length : 0 };
  });

const CompanySchema = z.object({ company_id: z.string().uuid() });

export const getWhatsAppDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CompanySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const [instanceResult, templatesResult, logsResult, provider] = await Promise.all([
      adminDb.from("whatsapp_instance").select("*").eq("company_id", data.company_id).maybeSingle(),
      adminDb
        .from("whatsapp_message_template")
        .select("event_key,name,content,active,delay_minutes")
        .eq("company_id", data.company_id)
        .order("created_at"),
      adminDb
        .from("whatsapp_message_log")
        .select("id,event_key,phone,status,error,sent_at,created_at")
        .eq("company_id", data.company_id)
        .order("created_at", { ascending: false })
        .limit(30),
      readWhatsAppSettings(),
    ]);
    const instance = instanceResult.data as WhatsAppInstance | null;
    const templates = (templatesResult.data ?? []) as Partial<WhatsAppTemplate>[];
    const logs = (logsResult.data ?? []) as WhatsAppLog[];
    return {
      instance,
      templates: mergeWhatsAppTemplates(templates),
      logs,
      provider_configured: Boolean(
        provider.config.enabled && provider.config.base_url && provider.config.api_key,
      ),
    };
  });

export const requestWhatsAppQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CompanySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const { data: company, error: companyError } = await supabaseAdmin
      .from("company")
      .select("id,nome_fantasia,name")
      .eq("id", data.company_id)
      .single();
    if (companyError) throw new Error(companyError.message);

    const instanceResult = await adminDb
      .from("whatsapp_instance")
      .select("*")
      .eq("company_id", data.company_id)
      .maybeSingle();
    let instance = instanceResult.data as WhatsAppInstance | null;

    if (!instance) {
      const instanceName = `barbeiropro-${data.company_id.slice(0, 8)}`;
      const { data: created, error } = await adminDb
        .from("whatsapp_instance")
        .insert({
          company_id: data.company_id,
          provider: "evolution",
          instance_name: instanceName,
          display_name: company.nome_fantasia || company.name,
          status: "connecting",
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      instance = created as WhatsAppInstance;
    }

    try {
      let payload: unknown;
      try {
        payload = await evolutionRequest("/instance/create", {
          method: "POST",
          body: JSON.stringify({
            instanceName: instance.instance_name,
            integration: "WHATSAPP-BAILEYS",
            qrcode: true,
          }),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message.toLowerCase() : "";
        if (
          !message.includes("already") &&
          !message.includes("exist") &&
          !message.includes("uso")
        ) {
          throw error;
        }
        payload = await evolutionRequest(
          `/instance/connect/${encodeURIComponent(instance.instance_name)}`,
          { method: "GET" },
        );
      }

      await configureEvolutionWebhook(instance.instance_name);
      await adminDb
        .from("whatsapp_instance")
        .update({ status: "connecting", last_error: null, last_sync_at: new Date().toISOString() })
        .eq("id", instance.id);
      return { qr_code: extractQrCode(payload), instance_name: instance.instance_name };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao gerar QR Code";
      await adminDb
        .from("whatsapp_instance")
        .update({ status: "error", last_error: message, last_sync_at: new Date().toISOString() })
        .eq("id", instance.id);
      throw new Error(message);
    }
  });

export const refreshWhatsAppConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CompanySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const { data: instanceData } = await adminDb
      .from("whatsapp_instance")
      .select("*")
      .eq("company_id", data.company_id)
      .maybeSingle();
    const instance = instanceData as WhatsAppInstance | null;
    if (!instance) return { status: "disconnected" };
    try {
      const payload = await evolutionRequest(
        `/instance/connectionState/${encodeURIComponent(instance.instance_name)}`,
        { method: "GET" },
      );
      const status = readConnectionState(payload);
      await adminDb
        .from("whatsapp_instance")
        .update({
          status,
          last_error: null,
          last_sync_at: new Date().toISOString(),
          ...(status === "connected" ? { last_connected_at: new Date().toISOString() } : {}),
        })
        .eq("id", instance.id);
      return { status };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao consultar conexão";
      await adminDb
        .from("whatsapp_instance")
        .update({ status: "error", last_error: message, last_sync_at: new Date().toISOString() })
        .eq("id", instance.id);
      throw new Error(message);
    }
  });

export const disconnectWhatsApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CompanySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const { data: instanceData } = await adminDb
      .from("whatsapp_instance")
      .select("*")
      .eq("company_id", data.company_id)
      .maybeSingle();
    const instance = instanceData as WhatsAppInstance | null;
    if (!instance) return { ok: true };
    await evolutionRequest(`/instance/logout/${encodeURIComponent(instance.instance_name)}`, {
      method: "DELETE",
    });
    await adminDb
      .from("whatsapp_instance")
      .update({ status: "disconnected", phone: null, last_sync_at: new Date().toISOString() })
      .eq("id", instance.id);
    return { ok: true };
  });

const TemplatesSchema = z.object({
  company_id: z.string().uuid(),
  templates: z
    .array(
      z.object({
        event_key: z.enum(EVENT_KEYS),
        name: z.string().trim().min(1).max(100),
        content: z.string().trim().min(1).max(2000),
        active: z.boolean(),
        delay_minutes: z.number().int().min(0).max(10080).default(0),
      }),
    )
    .max(20),
});

export const saveWhatsAppTemplates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => TemplatesSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const payload = data.templates.map((template) => ({
      ...template,
      company_id: data.company_id,
    }));
    const { error } = await adminDb
      .from("whatsapp_message_template")
      .upsert(payload, { onConflict: "company_id,event_key" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export async function sendEvolutionText({
  companyId,
  phone,
  content,
  eventKey,
  appointmentId,
  customerId,
  campaignId,
}: {
  companyId: string;
  phone: string;
  content: string;
  eventKey: string;
  appointmentId?: string | null;
  customerId?: string | null;
  campaignId?: string | null;
}) {
  const { data: instanceData } = await adminDb
    .from("whatsapp_instance")
    .select("*")
    .eq("company_id", companyId)
    .maybeSingle();
  const instance = instanceData as WhatsAppInstance | null;
  if (!instance || instance.status !== "connected") {
    throw new Error("Conecte o WhatsApp da barbearia antes de enviar mensagens.");
  }
  const { data: company } = await adminDb.from("company").select("currency").eq("id", companyId).single();
  const normalizedPhone = companyRegion(company?.currency).normalizePhone(phone);
  const { data: logData, error: logError } = await adminDb
    .from("whatsapp_message_log")
    .insert({
      company_id: companyId,
      instance_id: instance.id,
      appointment_id: appointmentId ?? null,
      customer_id: customerId ?? null,
      campaign_id: campaignId ?? null,
      direction: "outbound",
      event_key: eventKey,
      phone: normalizedPhone,
      content,
      status: "queued",
    })
    .select("id")
    .single();
  if (logError) throw new Error(logError.message);
  const log = logData as { id: string };

  try {
    const payload = await evolutionRequest(
      `/message/sendText/${encodeURIComponent(instance.instance_name)}`,
      {
        method: "POST",
        body: JSON.stringify({ number: normalizedPhone, text: content }),
      },
    );
    const externalId =
      String(
        nestedValue(payload, "key", "id") ??
          asRecord(payload).messageId ??
          asRecord(payload).id ??
          "",
      ) || null;
    await adminDb
      .from("whatsapp_message_log")
      .update({
        status: "sent",
        external_id: externalId,
        sent_at: new Date().toISOString(),
        error: null,
      })
      .eq("id", log.id);
    return { ok: true, log_id: log.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha no envio";
    await adminDb
      .from("whatsapp_message_log")
      .update({ status: "failed", error: message })
      .eq("id", log.id);
    throw new Error(message);
  }
}

const SendTestSchema = z.object({
  company_id: z.string().uuid(),
  phone: z.string().trim().min(10).max(30),
  content: z.string().trim().min(1).max(1000),
});

export const sendWhatsAppTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SendTestSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    return sendEvolutionText({
      companyId: data.company_id,
      phone: data.phone,
      content: data.content,
      eventKey: "test",
    });
  });

const SendAppointmentSchema = z.object({
  company_id: z.string().uuid(),
  appointment_id: z.string().uuid(),
  event_key: z.enum(EVENT_KEYS),
});

export const sendAppointmentWhatsApp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SendAppointmentSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    return dispatchAppointmentWhatsApp(data.company_id, data.appointment_id, data.event_key);
  });

export async function dispatchAppointmentWhatsApp(
  companyId: string,
  appointmentId: string,
  eventKey: (typeof EVENT_KEYS)[number],
  reminderJobId?: string,
) {
  const [{ data: appointment, error }, { data: company }, { data: savedTemplate }] =
    await Promise.all([
      supabaseAdmin
        .from("appointment")
        .select("*")
        .eq("id", appointmentId)
        .eq("company_id", companyId)
        .single(),
      supabaseAdmin.from("company").select("name,nome_fantasia").eq("id", companyId).single(),
      adminDb
        .from("whatsapp_message_template")
        .select("*")
        .eq("company_id", companyId)
        .eq("event_key", eventKey)
        .maybeSingle(),
    ]);
  if (error || !appointment) throw new Error(error?.message ?? "Agendamento não encontrado");
  if (!appointment.customer_phone) throw new Error("O cliente não possui telefone cadastrado.");

  const fallback = DEFAULT_WHATSAPP_TEMPLATES.find((template) => template.event_key === eventKey);
  const template = (savedTemplate as Partial<WhatsAppTemplate> | null) ?? fallback;
  if (!template || template.active === false) throw new Error("Esta mensagem está desativada.");
  if (!template.content) throw new Error("O conteúdo desta mensagem não foi configurado.");
  const scheduledAt = parseISO(appointment.scheduled_at);
  const publicUrl = await getPublicAppUrl();
  const content = renderWhatsAppTemplate(template.content, {
    cliente: appointment.customer_name,
    barbearia: company?.nome_fantasia || company?.name || "Barbearia",
    data: scheduledAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    hora: scheduledAt.toLocaleTimeString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
    }),
    servico: appointment.service_name,
    profissional: appointment.professional_name,
    link_confirmacao:
      publicUrl && appointment.confirm_token
        ? `${publicUrl}/confirmar/${appointment.confirm_token}`
        : "",
  });
  let jobId = reminderJobId;
  if (eventKey === "reminder_24h" || eventKey === "reminder_2h") {
    if (!["agendado", "confirmado"].includes(appointment.status) || scheduledAt <= new Date())
      throw new Error("O agendamento está encerrado ou o horário já passou.");
    if (!publicUrl)
      throw new Error("Configure o domínio público do software antes de enviar lembretes.");
    if (!jobId) {
      const { data: job, error } = await adminDb.rpc("claim_manual_reminder", {
        _appointment_id: appointment.id,
        _event_key: eventKey,
        _scheduled_at: appointment.scheduled_at,
      });
      if (error) throw new Error(error.message);
      jobId = String((job as { id: string }).id);
    }
  }
  try {
    const sent = await sendEvolutionText({
      companyId,
      phone: appointment.customer_phone,
      content,
      eventKey,
      appointmentId: appointment.id,
      customerId: appointment.customer_id,
    });
    if (jobId) {
      const { error } = await adminDb
        .from("appointment_reminder_job")
        .update({
          status: "sent",
          log_id: sent.log_id,
          finished_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", jobId);
      if (error) throw new Error(error.message);
    }
    return sent;
  } catch (error) {
    if (jobId)
      await adminDb
        .from("appointment_reminder_job")
        .update({
          status: "uncertain",
          last_error: "Confira a conversa antes de reenviar; o provedor não confirmou o resultado.",
          finished_at: new Date().toISOString(),
        })
        .eq("id", jobId);
    throw error;
  }
}
