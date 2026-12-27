import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/auth/superadmin-client";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import {
  formatPlanMoney,
  resolvePlanPriceCents,
  type BillingCurrency,
} from "@/lib/billing/plan-pricing";

export const Route = createFileRoute("/master/assinaturas")({ component: AssinaturasPage });

type Row = {
  id: string;
  company_id: string;
  plan_id: string | null;
  status: string;
  provider: string;
  current_period_end: string | null;
  trial_ends_at: string | null;
  updated_at: string;
  metadata?: Record<string, unknown> | null;
  company: { name: string | null; nome_fantasia: string | null; currency?: string | null } | null;
  plan: { nome: string | null; preco_cents: number | null; provider_price_ids?: unknown } | null;
};

const STATUS_STYLE: Record<string, string> = {
  trialing: "bg-blue-100 text-blue-800 border-blue-200",
  active: "bg-emerald-100 text-emerald-800 border-emerald-200",
  past_due: "bg-amber-100 text-amber-900 border-amber-200",
  canceled: "bg-gray-200 text-gray-700 border-gray-300",
  paused: "bg-purple-100 text-purple-800 border-purple-200",
};

const STATUS_LABEL: Record<string, string> = {
  trialing: "Em teste",
  active: "Ativa",
  past_due: "Pagamento atrasado",
  canceled: "Cancelada",
  paused: "Suspensa",
};

function resolveSubCurrency(r: Row): BillingCurrency {
  const metaCur = String(r.metadata?.currency ?? "").toUpperCase();
  if (metaCur === "EUR" || metaCur === "BRL") return metaCur;
  if (r.company?.currency === "EUR") return "EUR";
  return "BRL";
}

function resolveSubMonthlyCents(r: Row): number {
  const currency = resolveSubCurrency(r);
  const metaAmount = typeof r.metadata?.amount_cents === "number" ? r.metadata.amount_cents : null;
  const metaInterval = r.metadata?.interval === "year" ? "year" : "month";

  if (metaAmount !== null && metaAmount > 0) {
    return metaInterval === "year" ? Math.round(metaAmount / 12) : metaAmount;
  }

  if (r.plan) {
    const planPrice = resolvePlanPriceCents(
      { preco_cents: r.plan.preco_cents ?? 0, provider_price_ids: r.plan.provider_price_ids },
      currency,
      "month",
    );
    if (planPrice !== null) return planPrice;
    return r.plan.preco_cents ?? 0;
  }

  return 0;
}

function AssinaturasPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currencyFilter, setCurrencyFilter] = useState<string>("all");

  const { data = [] } = useQuery({
    queryKey: ["master-subscriptions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription" as any)
        .select(
          "*, company:company_id(name, nome_fantasia, currency), plan:plan_id(nome, preco_cents, provider_price_ids)",
        )
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
    refetchInterval: 10000,
  });

  const filtered = useMemo(
    () =>
      data.filter((r) => {
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (currencyFilter !== "all" && resolveSubCurrency(r) !== currencyFilter) return false;
        return true;
      }),
    [data, statusFilter, currencyFilter],
  );

  const stats = useMemo(() => {
    const ativas = data.filter((r) => r.status === "active");
    const trial = data.filter((r) => r.status === "trialing").length;
    const pastDue = data.filter((r) => r.status === "past_due").length;
    const mrrBrl = ativas
      .filter((r) => resolveSubCurrency(r) === "BRL")
      .reduce((sum, r) => sum + resolveSubMonthlyCents(r), 0);
    const mrrEur = ativas
      .filter((r) => resolveSubCurrency(r) === "EUR")
      .reduce((sum, r) => sum + resolveSubMonthlyCents(r), 0);
    return { mrrBrl, mrrEur, ativas: ativas.length, trial, pastDue };
  }, [data]);

  const markPaid = useMutation({
    mutationFn: async (r: Row) => {
      const { error } = await (supabase as any).rpc("mark_subscription_paid", {
        _subscription_id: r.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["master-subscriptions"] });
      qc.invalidateQueries({ queryKey: ["all-companies"] });
      toast.success("Assinatura marcada como paga");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assinaturas"
        description="Receita recorrente separada por moeda (Brasil R$ e Portugal €), testes e pendências"
      />

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <StatCard label="MRR Brasil (R$)" value={formatPlanMoney(stats.mrrBrl, "BRL")} />
        <StatCard label="MRR Portugal (€)" value={formatPlanMoney(stats.mrrEur, "EUR")} />
        <StatCard label="Ativas" value={String(stats.ativas)} />
        <StatCard label="Em trial" value={String(stats.trial)} />
        <StatCard label="Inadimplentes" value={String(stats.pastDue)} tone="warn" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtrar status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="trialing">Trial</SelectItem>
            <SelectItem value="active">Ativas</SelectItem>
            <SelectItem value="past_due">Inadimplentes</SelectItem>
            <SelectItem value="canceled">Canceladas</SelectItem>
            <SelectItem value="paused">Pausadas</SelectItem>
          </SelectContent>
        </Select>

        <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtrar moeda" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas moedas</SelectItem>
            <SelectItem value="BRL">Brasil (R$)</SelectItem>
            <SelectItem value="EUR">Portugal (€)</SelectItem>
          </SelectContent>
        </Select>

        <span className="text-xs text-muted-foreground ml-auto">Atualiza a cada 10s</span>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm ring-1 ring-black/[0.02]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Empresa</TableHead>
              <TableHead>Plano</TableHead>
              <TableHead>Moeda / Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Período atual</TableHead>
              <TableHead>Trial até</TableHead>
              <TableHead>Atualizado</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-sm text-muted-foreground py-10">
                  Nenhuma assinatura encontrada.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((r) => {
              const cur = resolveSubCurrency(r);
              const monthlyCents = resolveSubMonthlyCents(r);
              const isAnnual = r.metadata?.interval === "year";
              return (
                <TableRow key={r.id}>
                  <TableCell>{r.company?.nome_fantasia || r.company?.name || "—"}</TableCell>
                  <TableCell>{r.plan?.nome ?? "—"}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    <Badge variant="outline" className="mr-1.5 font-semibold">
                      {cur}
                    </Badge>
                    {monthlyCents > 0
                      ? `${formatPlanMoney(monthlyCents, cur)}/mês${isAnnual ? " (anual)" : ""}`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_STYLE[r.status] ?? ""}>
                      {STATUS_LABEL[r.status] ?? r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{r.provider}</TableCell>
                  <TableCell className="text-xs">
                    {r.current_period_end
                      ? format(parseISO(r.current_period_end), "dd/MM/yyyy")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {r.trial_ends_at ? format(parseISO(r.trial_ends_at), "dd/MM/yyyy") : "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {format(parseISO(r.updated_at), "dd/MM HH:mm")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={r.status === "active" || markPaid.isPending}
                      onClick={() => markPaid.mutate(r)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Marcar como paga
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: string; tone?: "warn" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold mt-1 ${tone === "warn" ? "text-amber-700" : ""}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
