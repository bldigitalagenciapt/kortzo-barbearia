import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import {
  format,
  subDays,
  startOfMonth,
  eachMonthOfInterval,
  subMonths,
  parseISO,
  startOfDay,
  endOfDay,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { useCurrency } from "@/hooks/use-currency";
import { TrendingUp, TrendingDown, Percent, Receipt, Download, Lock } from "lucide-react";
import { featureEnabled, effectivePlanSlug } from "@/lib/plan-features";

export const Route = createFileRoute("/app/relatorios")({ head: () => ({ meta: [{ title: "Relatórios | KORTZO" }, { name: "description", content: "Relatórios da sua barbearia na KORTZO." }, { property: "og:title", content: "Relatórios | KORTZO" }, { property: "og:description", content: "Relatórios da sua barbearia na KORTZO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: RelPage });

const COLORS = ["#1B3A4B", "#3b6fa0", "#5cbdb9", "#c9a84c", "#e85d3a", "#7c3aed"];

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c ?? "");
          return s.includes(",") || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function RelPage() {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const { data: company } = useCurrentCompany();
  const cid = company?.id;
  const planSlug = effectivePlanSlug(company);
  const hasAdvanced = featureEnabled(planSlug, "relatoriosAvancados");

  // janela de comissões / ranking
  const [from, setFrom] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));

  const { data, isPending, error } = useQuery({
    queryKey: ["reports", cid, from, to],
    enabled: !!cid && !!from && !!to,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("operational_report", {
        _company_id: cid,
        _from: from,
        _to: to,
      });
      if (error) throw error;
      return data as {
        totalRevenue30: number;
        refundTotal: number;
        grossSales: number;
        saleCount: number;
        ticketMedio: number;
        totalAttended: number;
        totalNoShow: number;
        totalConfirmed: number;
        noShowRate: number;
        byMonth: any[];
        byService: any[];
        noShowByMonth: any[];
        rankFat: { pid: string; name: string; value: number }[];
        rankCom: { pid: string; name: string; value: number }[];
      };
    },
  });
  const salesData = data;

  const exportComissoes = () => {
    const rows: (string | number)[][] = [["Profissional", `Comissão (${symbol})`]];
    (salesData?.rankCom ?? []).forEach((r) => rows.push([r.name, r.value.toFixed(2)]));
    rows.push(["TOTAL", (salesData?.rankCom ?? []).reduce((s, r) => s + r.value, 0).toFixed(2)]);
    downloadCsv(`comissoes_${from}_a_${to}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios"
        description="Comandas, recebimentos e comparecimento com critérios claros."
      />
      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4">
        <div>
          <Label>De</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label>Até</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <p className="text-xs text-muted-foreground max-w-xl">
          Vendas líquidas = comandas fechadas menos estornos registrados no período. Mensalidades do
          clube aparecem nas entradas financeiras. Taxa de faltas = faltas ÷ (atendidos + faltas);
          cancelamentos não entram.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          Não foi possível calcular os relatórios. Confira o período e tente novamente.
        </p>
      )}
      {isPending && <p>Calculando indicadores…</p>}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KpiCard
          variant="cinematic"
          tone="emerald"
          label="Vendas líquidas"
          value={formatBRL(data?.totalRevenue30)}
          icon={TrendingUp}
        />
        <KpiCard
          variant="cinematic"
          tone="brand"
          label="Atendimentos"
          value={String(data?.totalAttended ?? 0)}
          icon={Receipt}
        />
        <KpiCard
          variant="cinematic"
          tone="violet"
          label="Confirmados"
          value={String(data?.totalConfirmed ?? 0)}
          icon={Receipt}
        />
        <KpiCard
          variant="cinematic"
          tone="gold"
          label="Faltas"
          value={String(data?.totalNoShow ?? 0)}
          icon={TrendingDown}
        />
        <KpiCard
          variant="cinematic"
          tone="rose"
          label="Taxa no-show"
          value={`${Math.round((data?.noShowRate ?? 0) * 100)}%`}
          icon={Percent}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Entradas e saídas confirmadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={data?.byMonth ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatBRL(Number(v))} />
                  <Tooltip formatter={(v: any) => formatBRL(Number(v))} />
                  <Legend />
                  <Bar dataKey="revenue" name="Receita" fill="#1B3A4B" />
                  <Bar dataKey="expense" name="Despesa" fill="#e85d3a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Serviços realizados no período</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data?.byService ?? []}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={90}
                    label
                  >
                    {(data?.byService ?? []).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Taxa de no-show por mês</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer>
                <LineChart data={data?.noShowByMonth ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: any) => `${v}%`} />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    stroke="#e85d3a"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ticket médio (período)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">De</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Até</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Vendas líquidas</p>
                <p className="text-2xl font-bold">{formatBRL(salesData?.totalRevenue30 ?? 0)}</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  Ticket médio ({salesData?.saleCount ?? 0} comandas)
                </p>
                <p className="text-2xl font-bold">{formatBRL(salesData?.ticketMedio ?? 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Avançados — gated por plano */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Indicadores avançados</h2>
          {!hasAdvanced && (
            <Badge variant="outline">
              <Lock className="w-3 h-3 mr-1" /> Plano Pro ou superior
            </Badge>
          )}
        </div>

        {!hasAdvanced ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Faça upgrade para liberar ranking de barbeiros, comissões a pagar e exportação CSV.
            </CardContent>
          </Card>
        ) : (
          <div className="grid lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Ranking de barbeiros — valor bruto dos itens ({from} a {to})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer>
                    <BarChart data={salesData?.rankFat ?? []} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => formatBRL(Number(v))}
                      />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                      <Tooltip formatter={(v: any) => formatBRL(Number(v))} />
                      <Bar dataKey="value" fill="#1B3A4B" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Saldo de comissões até {to}</CardTitle>
                <Button size="sm" variant="outline" onClick={exportComissoes}>
                  <Download className="w-3.5 h-3.5 mr-1" /> Exportar CSV
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5">
                  {(salesData?.rankCom ?? []).length === 0 && (
                    <p className="text-sm text-muted-foreground italic">
                      Sem comissões no período.
                    </p>
                  )}
                  {(salesData?.rankCom ?? []).map((r) => (
                    <div
                      key={r.pid}
                      className="flex items-center justify-between border rounded-md p-2 text-sm"
                    >
                      <span>{r.name}</span>
                      <span className="font-semibold">{formatBRL(r.value)}</span>
                    </div>
                  ))}
                  {(salesData?.rankCom?.length ?? 0) > 0 && (
                    <div className="flex items-center justify-between border-t pt-2 mt-2 font-bold">
                      <span>Total</span>
                      <span>
                        {formatBRL((salesData?.rankCom ?? []).reduce((s, r) => s + r.value, 0))}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
