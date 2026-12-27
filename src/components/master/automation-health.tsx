import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/auth/superadmin-client";
import { asDynamicClient } from "@/integrations/supabase/dynamic-client";
const db = asDynamicClient(supabase);
export function AutomationHealth() {
  const query = useQuery({
    queryKey: ["master-automation-health"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const [health, shops, issues] = await Promise.all([
        db
          .from("automation_health")
          .select("last_tick_at,last_worker_at")
          .eq("id", "appointment_reminders")
          .single(),
        db
          .from("company")
          .select("id", { count: "exact", head: true })
          .eq("automatic_reminders", true),
        db
          .from("appointment_reminder_job")
          .select("id", { count: "exact", head: true })
          .in("status", ["failed", "uncertain"]),
      ]);
      if (health.error || shops.error || issues.error)
        throw health.error || shops.error || issues.error;
      return { health: health.data, shops: shops.count, issues: issues.count };
    },
  });
  return (
    <section className="rounded-2xl border bg-white p-5 space-y-3">
      <h2 className="font-semibold">Monitor dos lembretes automáticos</h2>
      {query.error ? (
        <p role="alert" className="text-sm text-red-700">
          Não foi possível consultar a rotina no Lovable Cloud.
        </p>
      ) : (
        <>
          <p className="text-sm">
            {query.data?.shops ?? 0} barbearia(s) com automação ativada · {query.data?.issues ?? 0}{" "}
            envio(s) aguardando conferência.
          </p>
          <p className="text-xs text-muted-foreground">
            Rotina no banco:{" "}
            {query.data?.health?.last_tick_at
              ? new Date(String(query.data.health.last_tick_at)).toLocaleString("pt-BR")
              : "aguardando primeira execução"}
            . Processador de envio:{" "}
            {query.data?.health?.last_worker_at
              ? new Date(String(query.data.health.last_worker_at)).toLocaleString("pt-BR")
              : "aguardando domínio público configurado"}
            .
          </p>
        </>
      )}
      <p className="text-sm text-muted-foreground">
        Salve o endereço público HTTPS do software na integração abaixo. Após conectar o QR Code,
        cada barbearia ativa os envios na tela Lembretes. A rotina verifica a fila a cada 5 minutos,
        mesmo com o navegador fechado. Envio ao provedor e entrega ao cliente são acompanhados
        separadamente em WhatsApp.
      </p>
    </section>
  );
}
