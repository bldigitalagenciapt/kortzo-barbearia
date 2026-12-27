import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { setAutomaticReminders } from "@/lib/reminder-settings.functions";
import { dynamicSupabase as db } from "@/integrations/supabase/dynamic-client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
export function ReminderAutomation({ cid }: { cid: string }) {
  const qc = useQueryClient();
  const save = useServerFn(setAutomaticReminders);
  const query = useQuery({
    queryKey: ["reminder-automation", cid],
    refetchInterval: 30_000,
    queryFn: async () => {
      const [c, j, h] = await Promise.all([
        db.from("company").select("automatic_reminders").eq("id", cid).single(),
        db
          .from("appointment_reminder_job")
          .select("id,event_key,status,last_error,due_at")
          .eq("company_id", cid)
          .order("due_at", { ascending: false })
          .limit(20),
        db
          .from("automation_health")
          .select("last_tick_at,last_worker_at")
          .eq("id", "appointment_reminders")
          .single(),
      ]);
      if (c.error || j.error || h.error) throw c.error || j.error || h.error;
      return { enabled: Boolean(c.data?.automatic_reminders), jobs: j.data, health: h.data };
    },
  });
  const mutation = useMutation({
    mutationFn: (enabled: boolean) => save({ data: { company_id: cid, enabled } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reminder-automation", cid] });
      toast.success("Automação atualizada");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const labels: Record<string, string> = {
    queued: "Na fila",
    processing: "Enviando",
    sent: "Enviado ao provedor",
    failed: "Aguardando conexão / nova tentativa",
    uncertain: "Conferir envio na conversa",
    skipped: "Ignorado",
  };
  return (
    <section className="space-y-4 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="font-semibold">Lembretes automáticos</h2>
          <p className="max-w-xl text-sm text-muted-foreground">
            Envio aproximadamente 24 horas e 2 horas antes, mesmo com o painel fechado. Usa os
            textos configurados em WhatsApp. Reservas canceladas ou remarcadas saem da fila.
          </p>
        </div>
        <Button
          disabled={query.isPending || !!query.error || mutation.isPending}
          variant={query.data?.enabled ? "outline" : "default"}
          onClick={() => mutation.mutate(!query.data?.enabled)}
        >
          {query.data?.enabled ? "Desativar automação" : "Ativar lembretes automáticos"}
        </Button>
      </div>
      {query.error && (
        <p role="alert" className="text-red-700">
          Não foi possível consultar a automação.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Verificação a cada 5 minutos. Última execução no servidor:{" "}
        {query.data?.health?.last_worker_at
          ? new Date(String(query.data.health.last_worker_at)).toLocaleString("pt-BR")
          : "ainda não registrada; confira o domínio público no superadmin"}
        .
      </p>
      {query.data?.jobs?.map((j) => (
        <div key={String(j.id)} className="border-t pt-2 text-sm">
          <strong>{j.event_key === "reminder_24h" ? "24 horas" : "2 horas"}</strong> ·{" "}
          {new Date(String(j.due_at)).toLocaleString("pt-BR")} · {labels[String(j.status)]}
          <p className="text-xs text-muted-foreground">{String(j.last_error || "")}</p>
        </div>
      ))}
    </section>
  );
}
