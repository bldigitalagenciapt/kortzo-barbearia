import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, AlertTriangle, TrendingUp, Calendar, Users, ArrowRight } from "lucide-react";
import { subDays, startOfMonth } from "date-fns";

export const Route = createFileRoute("/app/aigrowth")({ component: AIPage });

const ICONS: Record<string, any> = {
  reativacao: Users,
  performance: AlertTriangle,
  demanda: TrendingUp,
  ocupacao: Calendar,
};

function AIPage() {
  const { data: company } = useCurrentCompany();
  const cid = company?.id;

  const { data: insights = [] } = useQuery({
    queryKey: ["ai-insights", cid],
    enabled: !!cid,
    queryFn: async () => {
      const cutoff60 = subDays(new Date(), 60).toISOString();
      const monthStart = startOfMonth(new Date()).toISOString();
      const [{ count: inactives }, { data: monthApts }, { data: pros }] = await Promise.all([
        supabase
          .from("customer")
          .select("id", { count: "exact", head: true })
          .eq("company_id", cid!)
          .lt("last_appointment_at", cutoff60),
        supabase
          .from("appointment")
          .select("status, professional_name, service_name, scheduled_at")
          .eq("company_id", cid!)
          .gte("scheduled_at", monthStart),
        supabase.from("professional").select("id, name").eq("company_id", cid!).eq("active", true),
      ]);

      const apts = monthApts ?? [];
      const noShows = apts.filter((a: any) => a.status === "nao_compareceu").length;
      const noShowRate = apts.length ? noShows / apts.length : 0;

      const svcCounts = new Map<string, number>();
      apts.forEach((a: any) =>
        svcCounts.set(a.service_name ?? "—", (svcCounts.get(a.service_name ?? "—") ?? 0) + 1),
      );
      const lowDemand = Array.from(svcCounts.entries())
        .filter(([, v]) => v <= 2)
        .slice(0, 1)[0];

      const byHour = new Map<number, number>();
      apts
        .filter((appointment: any) => !["cancelado", "nao_compareceu"].includes(appointment.status))
        .forEach((appointment: any) => {
          const hour = new Date(appointment.scheduled_at).getHours();
          if (hour >= 8 && hour <= 19) byHour.set(hour, (byHour.get(hour) ?? 0) + 1);
        });
      const lowHour = Array.from({ length: 12 }, (_, index) => index + 8)
        .map((hour) => ({ hour, count: byHour.get(hour) ?? 0 }))
        .sort((first, second) => first.count - second.count)[0];

      const result: any[] = [];
      if ((inactives ?? 0) > 0) {
        result.push({
          id: "i1",
          type: "reativacao",
          priority: "alta",
          title: `${inactives} clientes sem agendar há +60 dias`,
          description:
            "Disparar campanha de reativação por WhatsApp pode recuperar uma boa parte desse público.",
          action_label: "Ver clientes",
          href: "/app/clientes",
        });
      }
      if (noShows > 0) {
        result.push({
          id: "i2",
          type: "performance",
          priority: noShowRate > 0.15 ? "alta" : "media",
          title: `${noShows} falta(s) esse mês (${Math.round(noShowRate * 100)}%)`,
          description:
            "Envie confirmação e lembrete antes do horário para reduzir o não comparecimento.",
          action_label: "Enviar lembretes",
          href: "/app/lembretes",
        });
      }
      if (lowDemand) {
        result.push({
          id: "i3",
          type: "demanda",
          priority: "baixa",
          title: `Serviço '${lowDemand[0]}' com baixa demanda`,
          description: `Apenas ${lowDemand[1]} agendamento(s) no mês. Crie um combo ou promoção pra esquentar.`,
          action_label: "Revisar serviço",
          href: "/app/servicos",
        });
      }
      if (apts.length > 0 && lowHour) {
        result.push({
          id: "i4",
          type: "ocupacao",
          priority: "media",
          title: `Faixa com menor procura: ${String(lowHour.hour).padStart(2, "0")}:00`,
          description: `${lowHour.count} agendamento(s) no mês nessa faixa, considerando ${(pros ?? []).length} profissionais ativos. Avalie uma ação comercial para preencher esse horário.`,
          action_label: "Ver relatórios",
          href: "/app/relatorios",
        });
      }
      return result;
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Oportunidades"
        description="Alertas objetivos calculados a partir dos dados reais da barbearia."
      />

      <Card className="bg-gradient-to-br from-[var(--brand)] to-[var(--brand-mid)] text-white border-0">
        <CardContent className="pt-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-white/15 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm opacity-80">Ações encontradas na operação</p>
              <p className="text-3xl font-bold">{insights.length}</p>
            </div>
          </div>
          <Badge className="bg-white/15 text-white border-white/20">Atualização automática</Badge>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        {insights.map((ins) => {
          const Icon = ICONS[ins.type] ?? Sparkles;
          const priorityColor =
            ins.priority === "alta"
              ? "bg-red-100 text-red-700"
              : ins.priority === "media"
                ? "bg-amber-100 text-amber-700"
                : "bg-slate-100 text-slate-700";
          return (
            <Card key={ins.id}>
              <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                <div className="w-10 h-10 rounded-lg bg-[var(--brand)]/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[var(--brand)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-tight">{ins.title}</CardTitle>
                    <Badge className={`${priorityColor} border-0 shrink-0`}>{ins.priority}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{ins.description}</p>
                <div className="flex items-center justify-end mt-4 pt-4 border-t">
                  <Button size="sm" asChild>
                    <Link to={ins.href}>
                      {ins.action_label} <ArrowRight className="w-3 h-3 ml-1" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
