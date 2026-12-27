import { createFileRoute } from "@tanstack/react-router";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/whatsapp/appointment-created")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let appointmentId = "";
        try {
          appointmentId = String((await request.json())?.appointment_id ?? "");
        } catch {
          return json(400, { ok: false });
        }
        if (!/^[0-9a-f-]{36}$/i.test(appointmentId)) return json(400, { ok: false });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { asDynamicClient } = await import("@/integrations/supabase/dynamic-client");
        const { dispatchAppointmentWhatsApp } = await import("@/lib/whatsapp.functions");
        // This column is introduced by the V2 migration and is intentionally
        // accessed through the ungenerated client shape until Lovable Cloud
        // regenerates the Supabase types after applying that migration.
        const database = asDynamicClient(supabaseAdmin);
        const { data: appointment } = await database
          .from("appointment")
          .select("id,company_id,created_at,whatsapp_created_sent_at")
          .eq("id", appointmentId)
          .maybeSingle();
        if (!appointment) return json(200, { ok: true, ignored: true });
        const row = appointment as {
          id: string;
          company_id: string;
          created_at: string;
          whatsapp_created_sent_at: string | null;
        };
        const age = Date.now() - new Date(row.created_at).getTime();
        if (row.whatsapp_created_sent_at || age < 0 || age > 15 * 60_000) {
          return json(200, { ok: true, ignored: true });
        }

        const reservedAt = new Date().toISOString();
        const { data: reserved } = await database
          .from("appointment")
          .update({ whatsapp_created_sent_at: reservedAt })
          .eq("id", appointmentId)
          .is("whatsapp_created_sent_at", null)
          .select("id")
          .maybeSingle();
        if (!reserved) return json(200, { ok: true, ignored: true });

        try {
          await dispatchAppointmentWhatsApp(row.company_id, row.id, "appointment_created");
          return json(200, { ok: true });
        } catch {
          await database
            .from("appointment")
            .update({ whatsapp_created_sent_at: null })
            .eq("id", appointmentId)
            .eq("whatsapp_created_sent_at", reservedAt);
          return json(200, { ok: true, skipped: true });
        }
      },
    },
  },
});
