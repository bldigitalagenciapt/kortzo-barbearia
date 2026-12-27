import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  MessageCircle,
  TrendingUp,
  UserPlus,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/lib/auth/superadmin-client";
import { formatBRL } from "@/lib/format";
import { startOfMonth, subDays } from "date-fns";

export const Route = createFileRoute("/master/painel")({ component: MasterPanel });

const STATUS: Record<string, { label: string; className: string }> = {
  ativo: { label: "Ativa", className: "bg-emerald-100 text-emerald-800" },
  trial: { label: "Teste", className: "bg-blue-100 text-blue-800" },
  inadimplente: { label: "Inadimplente", className: "bg-amber-100 text-amber-800" },
  suspenso: { label: "Suspensa", className: "bg-rose-100 text-rose-800" },
  cancelado: { label: "Cancelada", className: "bg-slate-100 text-slate-700" },
};

async function readAllRows<T>(query: {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>;
}) {
  const rows: T[] = [];
  for (let from = 0; from < 50000; from += 500) {
    const { data, error } = await query.range(from, from + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return { data: rows, error: null };
  }
  throw new Error(
    "Volume acima do limite desta consulta. Os indicadores não foram calculados parcialmente.",
  );
}

function MasterPanel() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["master-painel-v2"],
    queryFn: async () => {
      const db = supabase as any;
      const [companiesResult, instancesResult, logsResult, billingResult] = await Promise.all([
        readAllRows(
          supabase
            .from("company")
            .select(
              "id,name,nome_fantasia,status_cobranca,valor_mensal,selected_plan_slug,trial_ate,created_at",
            )
            .order("created_at", { ascending: false })
            .order("id"),
        ),
        readAllRows(
          db.from("whatsapp_instance").select("company_id,status,last_connected_at").order("id"),
        ),
        readAllRows(
          db
            .from("whatsapp_message_log")
            .select("status,created_at")
            .gte("created_at", subDays(new Date(), 7).toISOString())
            .order("id"),
        ),
        readAllRows(
          supabase
            .from("billing_event_log")
            .select("processed,created_at")
            .gte("created_at", subDays(new Date(), 7).toISOString())
            .order("id"),
        ),
      ]);
      for (const result of [companiesResult, instancesResult, logsResult, billingResult]) {
        if (result.error) throw result.error;
      }
      const companies = (companiesResult.data ?? []) as any[];
      const instances = (instancesResult.data ?? []) as any[];
      const messageLogs = (logsResult.data ?? []) as any[];
      const billingEvents = (billingResult.data ?? []) as any[];
      const active = companies.filter((company) =>
        ["ativo", "trial"].includes(company.status_cobranca),
      );
      const paying = companies.filter((company) => company.status_cobranca === "ativo");
      const mrr = paying.reduce((sum, company) => sum + Number(company.valor_mensal ?? 0), 0);
      const monthStart = startOfMonth(new Date()).toISOString();
      const counts = companies.reduce<Record<string, number>>((result, company) => {
        result[company.status_cobranca] = (result[company.status_cobranca] ?? 0) + 1;
        return result;
      }, {});
      return {
        companies,
        total: companies.length,
        active: active.length,
        paying: paying.length,
        mrr,
        arpu: paying.length ? mrr / paying.length : 0,
        newThisMonth: companies.filter((company) => company.created_at >= monthStart).length,
        churn: counts.cancelado ?? 0,
        overdue: (counts.inadimplente ?? 0) + (counts.suspenso ?? 0),
        counts,
        whatsappConnected: instances.filter((instance) => instance.status === "connected").length,
        whatsappConfigured: instances.length,
        messagesSent: messageLogs.filter((log) =>
          ["sent", "delivered", "read"].includes(log.status),
        ).length,
        messageFailures: messageLogs.filter((log) => log.status === "failed").length,
        billingOk: billingEvents.filter((event) => event.processed).length,
        billingFailures: billingEvents.filter((event) => !event.processed).length,
      };
    },
    refetchInterval: 30000,
  });

  if (isLoading)
    return (
      <p role="status" className="p-6 text-sm text-slate-500">
        Carregando sua operação…
      </p>
    );
  if (isError)
    return (
      <div role="alert" className="rounded-xl border bg-white p-6">
        <h1 className="font-semibold">Não foi possível consultar sua operação</h1>
        <p className="my-3 text-sm text-slate-500">
          Tente novamente antes de avaliar os indicadores.
        </p>
        <Button onClick={() => refetch()}>Tentar novamente</Button>
      </div>
    );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Visão geral do seu software"
        description="Receita, clientes e saúde operacional de todo o seu software."
        action={
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link to="/master/novaBarbearia">
              <UserPlus className="w-4 h-4 mr-2" /> Nova barbearia
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
        <KpiCard
          variant="soft"
          tone="emerald"
          label="Receita mensal prevista"
          value={formatBRL(data?.mrr)}
          hint={`${data?.paying ?? 0} assinaturas ativas · não é saldo recebido`}
          icon={TrendingUp}
        />
        <KpiCard
          variant="soft"
          tone="brand"
          label="Barbearias ativas"
          value={String(data?.active ?? 0)}
          hint={`${data?.total ?? 0} cadastradas`}
          icon={Building2}
        />
        <KpiCard
          variant="soft"
          tone="gold"
          label="Ticket médio"
          value={formatBRL(data?.arpu)}
          hint="Média por assinatura ativa"
          icon={CircleDollarSign}
        />
        <KpiCard
          variant="soft"
          tone="violet"
          label="Novas no mês"
          value={String(data?.newThisMonth ?? 0)}
          icon={UserPlus}
        />
        <KpiCard
          variant="soft"
          tone="rose"
          label="Em risco"
          value={String(data?.overdue ?? 0)}
          hint="inadimplentes ou suspensas"
          icon={AlertTriangle}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardHeader>
            <CardTitle className="text-base">Carteira de assinantes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {["ativo", "trial", "inadimplente", "suspenso", "cancelado"].map((status) => {
              const count = data?.counts?.[status] ?? 0;
              const percentage = data?.total ? Math.round((count / data.total) * 100) : 0;
              const meta = STATUS[status];
              return (
                <div key={status}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <div className="flex items-center gap-2">
                      <Badge className={meta.className}>{meta.label}</Badge>
                      <span className="text-muted-foreground">
                        {count} conta{count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <span className="font-medium">{percentage}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--brand)] transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardHeader>
            <CardTitle className="text-base">Saúde das integrações · 7 dias</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <HealthRow
              icon={MessageCircle}
              label="WhatsApp conectado"
              value={`${data?.whatsappConnected ?? 0}/${data?.whatsappConfigured ?? 0}`}
              healthy={
                (data?.whatsappConfigured ?? 0) > 0 &&
                data?.whatsappConnected === data?.whatsappConfigured
              }
            />
            <HealthRow
              icon={CheckCircle2}
              label="Mensagens enviadas"
              value={String(data?.messagesSent ?? 0)}
              healthy={(data?.messageFailures ?? 0) === 0}
              detail={`${data?.messageFailures ?? 0} falhas`}
            />
            <HealthRow
              icon={Activity}
              label="Webhooks processados"
              value={String(data?.billingOk ?? 0)}
              healthy={(data?.billingFailures ?? 0) === 0}
              detail={`${data?.billingFailures ?? 0} falhas`}
            />
            <div className="pt-2 border-t flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link to="/master/conexoes">
                  Configurar integrações <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/master/assinaturas">Ver assinaturas</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm ring-1 ring-black/5">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Barbearias mais recentes</CardTitle>
          <Button asChild size="sm" variant="ghost">
            <Link to="/master/listaBarbearias">
              Ver todas <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {isLoading && <p className="p-6 text-sm text-muted-foreground">Carregando operação…</p>}
            {(data?.companies ?? []).slice(0, 8).map((company: any) => {
              const status = STATUS[company.status_cobranca] ?? {
                label: company.status_cobranca,
                className: "",
              };
              return (
                <div key={company.id} className="p-4 flex items-center gap-3 hover:bg-muted/20">
                  <div className="w-10 h-10 rounded-xl bg-[var(--brand)]/10 text-[var(--brand)] flex items-center justify-center font-bold">
                    {String(company.nome_fantasia || company.name || "B")
                      .slice(0, 1)
                      .toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{company.nome_fantasia || company.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Criada em {new Date(company.created_at).toLocaleDateString("pt-BR")} ·{" "}
                      {company.selected_plan_slug || "plano não definido"}
                    </p>
                  </div>
                  <Badge className={status.className}>{status.label}</Badge>
                  <span className="hidden sm:block text-sm font-semibold w-24 text-right">
                    {formatBRL(company.valor_mensal)}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function HealthRow({
  icon: Icon,
  label,
  value,
  healthy,
  detail,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  healthy: boolean;
  detail?: string;
}) {
  return (
    <div className="rounded-xl border p-3 flex items-center gap-3">
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center ${healthy ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium">{label}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      </div>
      <div className="text-right">
        <p className="font-bold">{value}</p>
        {healthy ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto" />
        ) : (
          <XCircle className="w-4 h-4 text-amber-600 ml-auto" />
        )}
      </div>
    </div>
  );
}
