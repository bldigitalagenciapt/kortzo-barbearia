import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { asDynamicClient } from "@/integrations/supabase/dynamic-client";
import {
  readIntegrationSecret,
  dispatchAppointmentWhatsApp,
  readWhatsAppSettings,
} from "@/lib/whatsapp.functions";
import { getPublicAppUrl } from "@/lib/public-app-url.server";
const db = asDynamicClient(supabaseAdmin);
type Job = {
  id: string;
  company_id: string;
  appointment_id: string;
  scheduled_at: string;
  event_key: "reminder_24h" | "reminder_2h";
};
export async function runReminderQueue(request: Request) {
  const token = await readIntegrationSecret("reminder_scheduler_token");
  if (!token || request.headers.get("x-cron-token") !== token)
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await db.rpc("claim_appointment_reminders", {});
  if (error) return Response.json({ error: "Queue unavailable" }, { status: 503 });
  const results = await Promise.all(
    (data as Job[]).map(async (job) => {
      let dispatched = false;
      try {
        const [appointment, company, instance, settings, url] = await Promise.all([
          db
            .from("appointment")
            .select("scheduled_at,status")
            .eq("id", job.appointment_id)
            .single(),
          db
            .from("company")
            .select("automatic_reminders,status_cobranca")
            .eq("id", job.company_id)
            .single(),
          db
            .from("whatsapp_instance")
            .select("status")
            .eq("company_id", job.company_id)
            .maybeSingle(),
          readWhatsAppSettings(),
          getPublicAppUrl(),
        ]);
        if (appointment.error || company.error || instance.error)
          throw new Error("Não foi possível confirmar a reserva e a conexão.");
        if (
          !company.data?.automatic_reminders ||
          !["ativo", "trial"].includes(String(company.data.status_cobranca)) ||
          !["agendado", "confirmado"].includes(String(appointment.data?.status)) ||
          new Date(String(appointment.data?.scheduled_at)).getTime() !==
            new Date(job.scheduled_at).getTime() ||
          new Date(job.scheduled_at) <= new Date()
        ) {
          await db
            .from("appointment_reminder_job")
            .update({
              status: "skipped",
              finished_at: new Date().toISOString(),
              last_error: "Reserva alterada ou encerrada",
            })
            .eq("id", job.id);
          return "skipped";
        }
        if (
          instance.data?.status !== "connected" ||
          !settings.config.enabled ||
          !settings.config.api_key ||
          !url
        )
          throw new Error("Conecte o WhatsApp e confira o domínio público no superadmin.");
        dispatched = true;
        const sent = await dispatchAppointmentWhatsApp(
          job.company_id,
          job.appointment_id,
          job.event_key,
          job.id,
        );
        const saved = await db
          .from("appointment_reminder_job")
          .update({
            status: "sent",
            log_id: sent.log_id,
            finished_at: new Date().toISOString(),
            last_error: null,
          })
          .eq("id", job.id);
        if (saved.error) throw saved.error;
        return "sent";
      } catch (error) {
        const status = dispatched ? "uncertain" : "failed";
        await db
          .from("appointment_reminder_job")
          .update({
            status,
            last_error: dispatched
              ? "Envio sem confirmação segura. Confira a conversa antes de reenviar."
              : error instanceof Error
                ? error.message
                : "Falha ao preparar lembrete",
            finished_at: new Date().toISOString(),
            next_attempt_at: new Date(Date.now() + 5 * 60_000).toISOString(),
          })
          .eq("id", job.id);
        return status;
      }
    }),
  );
  return Response.json({ processed: results.length, results });
}
