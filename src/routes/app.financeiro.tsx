import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { KpiCard } from "@/components/kpi-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Percent,
  Sparkles,
  PiggyBank,
  Banknote,
  LockKeyhole,
  CircleCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { toast } from "sonner";
import { useCurrency } from "@/hooks/use-currency";
import { format, startOfMonth, subDays, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";

export const Route = createFileRoute("/app/financeiro")({ head: () => ({ meta: [{ title: "Financeiro | KORTZO" }, { name: "description", content: "Financeiro da sua barbearia na KORTZO." }, { property: "og:title", content: "Financeiro | KORTZO" }, { property: "og:description", content: "Financeiro da sua barbearia na KORTZO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: FinPage });

function FinPage() {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const { data: company } = useCurrentCompany();
  const cid = company?.id;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    type: "entrada",
    amount: 0,
    date: format(new Date(), "yyyy-MM-dd"),
    description: "",
    category: "",
  });

  const { data: entries = [] } = useQuery({
    queryKey: ["financial", cid],
    enabled: !!cid,
    queryFn: async () =>
      (
        await supabase
          .from("financial_entry")
          .select("*")
          .eq("company_id", cid!)
          .order("date", { ascending: false })
      ).data ?? [],
  });

  const { data: commissionSource } = useQuery({
    queryKey: ["fin-commissions-month", cid],
    enabled: !!cid,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("operational_report", {
        _company_id: cid,
        _from: format(startOfMonth(new Date()), "yyyy-MM-dd"),
        _to: format(new Date(), "yyyy-MM-dd"),
      });
      if (error) throw error;
      return data;
    },
  });
  const { data: pros = [] } = useQuery({
    queryKey: ["pros-fin", cid],
    enabled: !!cid,
    queryFn: async () =>
      (
        await supabase
          .from("professional")
          .select("id, name, commission_type, commission_value")
          .eq("company_id", cid!)
      ).data ?? [],
  });

  const totals = (entries as any[]).reduce(
    (acc, e) => {
      if (e.type === "entrada") acc.income += Number(e.amount);
      else acc.exp += Number(e.amount);
      return acc;
    },
    { income: 0, exp: 0 },
  );

  const commissions: {
    professionalId: string;
    name: string;
    revenue: number;
    commission: number;
    paid: number;
    count: number;
    pending: number;
  }[] = (commissionSource?.commissions ?? []).map((r: any) => ({
    professionalId: r.pid,
    name: r.name,
    revenue: r.revenue,
    commission: r.commission,
    paid: r.paid,
    count: r.quantity,
    pending: r.balance,
  }));

  const totalCommission = commissions.reduce((s, c) => s + c.commission, 0);

  const [commissionMethod, setCommissionMethod] = useState("pix");
  const payCommission = useMutation({
    mutationFn: async (row: (typeof commissions)[number]) => {
      if (!cid || row.pending <= 0) throw new Error("Não há comissão pendente");
      const { error } = await (supabase as any).rpc("pay_commission_balance", {
        _company_id: cid,
        _professional_id: row.professionalId,
        _method: commissionMethod,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fin-commissions-month", cid] });
      qc.invalidateQueries();
      toast.success("Pagamento de comissão registrado no financeiro");
    },
    onError: (error: any) => toast.error(error.message),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!cid) throw new Error("Sem empresa");
      const { error } = await supabase
        .from("financial_entry")
        .insert({ ...form, company_id: cid } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["financial", cid] });
      setOpen(false);
      toast.success("Salvo");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("financial_entry").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["financial", cid] }),
  });

  const entradas = (entries as any[]).filter((e) => e.type === "entrada");
  const saidas = (entries as any[]).filter((e) => e.type === "saida");

  // 30-day cashflow
  const cashflow = useMemo(() => {
    const end = new Date();
    const start = subDays(end, 29);
    return eachDayOfInterval({ start, end }).map((d) => {
      const key = format(d, "yyyy-MM-dd");
      const day = (entries as any[]).filter((e: any) => e.date === key);
      const inc = day
        .filter((e: any) => e.type === "entrada")
        .reduce((s: number, e: any) => s + Number(e.amount), 0);
      const exp = day
        .filter((e: any) => e.type === "saida")
        .reduce((s: number, e: any) => s + Number(e.amount), 0);
      return { day: format(d, "dd/MM"), Receita: inc, Despesa: exp };
    });
  }, [entries]);
  const margin = totals.income > 0 ? ((totals.income - totals.exp) / totals.income) * 100 : 0;

  return (
    <div>
      <PageHeader
        title="Financeiro"
        action={
          <Button
            onClick={() => setOpen(true)}
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            <Plus className="w-4 h-4 mr-1" /> Novo lançamento
          </Button>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          variant="cinematic"
          tone="emerald"
          label="Receitas"
          value={formatBRL(totals.income)}
          icon={TrendingUp}
        />
        <KpiCard
          variant="cinematic"
          tone="rose"
          label="Despesas"
          value={formatBRL(totals.exp)}
          icon={TrendingDown}
        />
        <KpiCard
          variant="cinematic"
          tone="brand"
          label="Saldo"
          value={formatBRL(totals.income - totals.exp)}
          icon={Wallet}
          hint="lucro do período"
        />
        <KpiCard
          variant="cinematic"
          tone="gold"
          label="Margem"
          value={`${margin.toFixed(1)}%`}
          icon={PiggyBank}
          hint="saúde do negócio"
        />
      </div>

      {/* Cinematic cashflow */}
      <Card className="relative overflow-hidden mb-6 border-border/60 shadow-[var(--shadow-soft)]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-40 blur-3xl"
          style={{
            background: "radial-gradient(circle, hsl(200 60% 40% / 0.25), transparent 70%)",
          }}
        />
        <CardHeader className="flex flex-row items-center gap-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
            style={{ background: "var(--gradient-brand)" }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <CardTitle className="text-base">Fluxo de caixa — últimos 30 dias</CardTitle>
            <p className="text-xs text-muted-foreground">Receita vs despesa diária</p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={cashflow} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="appRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="appExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e85d3a" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#e85d3a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${symbol} ${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid rgba(0,0,0,0.08)",
                    boxShadow: "0 18px 48px -18px rgba(27,58,75,0.32)",
                  }}
                  formatter={(v: any) => formatBRL(Number(v))}
                />
                <Area
                  type="monotone"
                  dataKey="Receita"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#appRev)"
                />
                <Area
                  type="monotone"
                  dataKey="Despesa"
                  stroke="#e85d3a"
                  strokeWidth={2}
                  fill="url(#appExp)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="receitas">
        <TabsList>
          <TabsTrigger value="receitas">Receitas</TabsTrigger>
          <TabsTrigger value="despesas">Despesas</TabsTrigger>
          <TabsTrigger value="comissoes">Comissões</TabsTrigger>
          <TabsTrigger value="caixa">Caixa diário</TabsTrigger>
        </TabsList>

        <TabsContent value="receitas" className="pt-4">
          <DataTable
            data={entradas}
            searchableKeys={["description", "category"]}
            columns={[
              {
                key: "date",
                header: "Data",
                render: (r) => format(new Date(r.date), "dd/MM/yyyy"),
              },
              { key: "category", header: "Categoria" },
              { key: "description", header: "Descrição" },
              {
                key: "amount",
                header: "Valor",
                render: (r) => (
                  <span className="text-emerald-600 font-medium">{formatBRL(r.amount)}</span>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (r) => (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Remover?")) remove.mutate(r.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                ),
              },
            ]}
          />
        </TabsContent>

        <TabsContent value="despesas" className="pt-4">
          <DataTable
            data={saidas}
            searchableKeys={["description", "category"]}
            columns={[
              {
                key: "date",
                header: "Data",
                render: (r) => format(new Date(r.date), "dd/MM/yyyy"),
              },
              { key: "category", header: "Categoria" },
              { key: "description", header: "Descrição" },
              {
                key: "amount",
                header: "Valor",
                render: (r) => (
                  <span className="text-red-600 font-medium">{formatBRL(r.amount)}</span>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (r) => (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Remover?")) remove.mutate(r.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                ),
              },
            ]}
          />
        </TabsContent>

        <TabsContent value="comissoes" className="pt-4">
          <div className="mb-4 max-w-sm">
            <Label>Forma usada para pagar a comissão</Label>
            <select
              className="w-full rounded border p-2"
              value={commissionMethod}
              onChange={(e) => setCommissionMethod(e.target.value)}
            >
              <option value="pix">Pix</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="outro">Outro</option>
            </select>
            <p className="text-xs text-muted-foreground mt-2">
              Saldo acumulado considera comissões anteriores, pagamentos e estornos. Registre
              somente o valor que já foi pago ao profissional.
            </p>
          </div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-50 to-white border border-amber-200/60 px-3 py-1 text-xs font-semibold text-amber-700">
            <Percent className="w-3.5 h-3.5" /> Total de comissões no mês:{" "}
            {formatBRL(totalCommission)}
          </div>
          <DataTable
            data={commissions}
            searchableKeys={["name"]}
            columns={[
              { key: "name", header: "Profissional" },
              { key: "count", header: "Atend. concluídos" },
              { key: "revenue", header: "Faturamento", render: (r) => formatBRL(r.revenue) },
              {
                key: "commission",
                header: "Gerada",
                render: (r) => (
                  <span className="font-semibold text-[var(--brand)]">
                    {formatBRL(r.commission)}
                  </span>
                ),
              },
              {
                key: "paid",
                header: "Pago",
                render: (r) => <span className="text-emerald-700">{formatBRL(r.paid)}</span>,
              },
              {
                key: "pending",
                header: "Saldo a pagar",
                render: (r) => (
                  <span className="font-semibold text-amber-700">{formatBRL(r.pending)}</span>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (r) => (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={r.pending <= 0 || payCommission.isPending}
                    onClick={() => payCommission.mutate(r)}
                  >
                    Marcar pago
                  </Button>
                ),
              },
            ]}
          />
          <p className="text-xs text-muted-foreground mt-3">
            Valores calculados no fechamento das comandas, respeitando a regra por serviço e o
            percentual padrão do profissional. Cada pagamento fica registrado por período. Saldo
            negativo indica valor já pago a compensar, inclusive após estornos; não é uma nova
            cobrança.
          </p>
        </TabsContent>

        <TabsContent value="caixa" className="pt-4">
          {cid && <CashControl companyId={cid} />}
        </TabsContent>
      </Tabs>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Novo lançamento"
        saving={save.isPending}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <Label>Tipo</Label>
          <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="entrada">Entrada</SelectItem>
              <SelectItem value="saida">Saída</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Valor</Label>
            <Input
              type="number"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>Data</Label>
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>
        </div>
        <div>
          <Label>Categoria</Label>
          <Input
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
        </div>
        <div>
          <Label>Descrição</Label>
          <Input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
      </FormDialog>
    </div>
  );
}

function CashControl({ companyId }: { companyId: string }) {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const qc = useQueryClient();
  const db = supabase as any;
  const [openDialog, setOpenDialog] = useState(false);
  const [movementDialog, setMovementDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);
  const [openingAmount, setOpeningAmount] = useState(0);
  const [closingAmount, setClosingAmount] = useState(0);
  const [movement, setMovement] = useState({ type: "sangria", amount: 0, description: "" });

  const { data: session } = useQuery({
    queryKey: ["cash-session", companyId],
    queryFn: async () =>
      (
        await db
          .from("cash_session")
          .select("*")
          .eq("company_id", companyId)
          .eq("status", "open")
          .maybeSingle()
      ).data,
  });
  const { data: movements = [] } = useQuery({
    queryKey: ["cash-movements", session?.id],
    enabled: !!session?.id,
    queryFn: async () =>
      (
        await db
          .from("cash_movement")
          .select("*")
          .eq("cash_session_id", session.id)
          .order("created_at", { ascending: false })
      ).data ?? [],
  });
  const { data: history = [] } = useQuery({
    queryKey: ["cash-history", companyId],
    queryFn: async () =>
      (
        await db
          .from("cash_session")
          .select("*")
          .eq("company_id", companyId)
          .order("opened_at", { ascending: false })
          .limit(30)
      ).data ?? [],
  });

  const expected =
    Number(session?.opening_amount ?? 0) +
    (movements as any[]).reduce((total, item) => {
      return (
        total +
        (["entrada", "suprimento"].includes(item.movement_type)
          ? Number(item.amount)
          : -Number(item.amount))
      );
    }, 0);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["cash-session", companyId] });
    qc.invalidateQueries({ queryKey: ["cash-history", companyId] });
    qc.invalidateQueries({ queryKey: ["cash-movements"] });
  };

  const openCash = useMutation({
    mutationFn: async () => {
      const { error } = await db
        .from("cash_session")
        .insert({ company_id: companyId, opening_amount: Math.max(0, openingAmount) });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      setOpenDialog(false);
      toast.success("Caixa aberto");
    },
    onError: (error: any) => toast.error(error.message),
  });

  const addMovement = useMutation({
    mutationFn: async () => {
      if (!session?.id) throw new Error("Abra o caixa primeiro");
      const { error } = await db.from("cash_movement").insert({
        company_id: companyId,
        cash_session_id: session.id,
        movement_type: movement.type,
        amount: Math.max(0, movement.amount),
        description: movement.description.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cash-movements", session?.id] });
      setMovementDialog(false);
      toast.success("Movimento registrado");
    },
    onError: (error: any) => toast.error(error.message),
  });

  const closeCash = useMutation({
    mutationFn: async () => {
      if (!session?.id) throw new Error("Caixa não encontrado");
      const { error } = await db
        .from("cash_session")
        .update({
          status: "closed",
          closing_amount: Math.max(0, closingAmount),
          expected_amount: expected,
          difference_amount: Math.max(0, closingAmount) - expected,
          closed_at: new Date().toISOString(),
        })
        .eq("id", session.id);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      setCloseDialog(false);
      toast.success("Caixa fechado e conferido");
    },
    onError: (error: any) => toast.error(error.message),
  });

  return (
    <div className="space-y-4">
      <Card
        className={`border-0 shadow-sm ring-1 ${session ? "ring-emerald-200 bg-gradient-to-r from-emerald-50 to-white" : "ring-black/5"}`}
      >
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${session ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}
          >
            <Banknote className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="font-semibold">{session ? "Caixa aberto" : "Caixa fechado"}</p>
              <Badge
                className={
                  session ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"
                }
              >
                {session ? "Em operação" : "Aguardando abertura"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {session
                ? `Aberto em ${new Date(session.opened_at).toLocaleString("pt-BR")} · saldo esperado ${formatBRL(expected)}`
                : "Abra o caixa no início do expediente para conferir entradas, saídas e diferenças."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!session ? (
              <Button
                onClick={() => setOpenDialog(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Abrir caixa
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setMovementDialog(true)}>
                  Sangria / suprimento
                </Button>
                <Button
                  onClick={() => {
                    setClosingAmount(expected);
                    setCloseDialog(true);
                  }}
                  className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
                >
                  <LockKeyhole className="w-4 h-4 mr-2" /> Fechar caixa
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {session && (
        <DataTable
          data={movements as any[]}
          columns={[
            {
              key: "created_at",
              header: "Horário",
              render: (row) =>
                new Date(row.created_at).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
            },
            {
              key: "movement_type",
              header: "Tipo",
              render: (row) => (
                <div className="flex items-center gap-2">
                  {["entrada", "suprimento"].includes(row.movement_type) ? (
                    <ArrowDownToLine className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ArrowUpFromLine className="w-4 h-4 text-rose-600" />
                  )}
                  <span className="capitalize">{row.movement_type}</span>
                </div>
              ),
            },
            { key: "description", header: "Descrição" },
            {
              key: "amount",
              header: "Valor",
              render: (row) => (
                <span
                  className={
                    ["entrada", "suprimento"].includes(row.movement_type)
                      ? "text-emerald-700 font-medium"
                      : "text-rose-700 font-medium"
                  }
                >
                  {["entrada", "suprimento"].includes(row.movement_type) ? "+" : "−"}{" "}
                  {formatBRL(row.amount)}
                </span>
              ),
            },
          ]}
          emptyMessage="Nenhum movimento depois da abertura."
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimos fechamentos</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={history as any[]}
            columns={[
              {
                key: "opened_at",
                header: "Abertura",
                render: (row) => new Date(row.opened_at).toLocaleString("pt-BR"),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <Badge variant="outline">{row.status === "open" ? "Aberto" : "Fechado"}</Badge>
                ),
              },
              {
                key: "expected_amount",
                header: "Esperado",
                render: (row) => (row.status === "closed" ? formatBRL(row.expected_amount) : "—"),
              },
              {
                key: "closing_amount",
                header: "Informado",
                render: (row) => (row.status === "closed" ? formatBRL(row.closing_amount) : "—"),
              },
              {
                key: "difference_amount",
                header: "Diferença",
                render: (row) =>
                  row.status === "closed" ? (
                    <span
                      className={
                        Number(row.difference_amount) === 0 ? "text-emerald-700" : "text-rose-700"
                      }
                    >
                      {formatBRL(row.difference_amount)}
                    </span>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <FormDialog
        open={openDialog}
        onOpenChange={setOpenDialog}
        title="Abrir caixa"
        saving={openCash.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          openCash.mutate();
        }}
      >
        <div>
          <Label>Troco inicial ({symbol})</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={openingAmount}
            onChange={(event) => setOpeningAmount(Number(event.target.value) || 0)}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Informe apenas o dinheiro que já está na gaveta antes das vendas.
        </p>
      </FormDialog>
      <FormDialog
        open={movementDialog}
        onOpenChange={setMovementDialog}
        title="Movimento de caixa"
        saving={addMovement.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          addMovement.mutate();
        }}
      >
        <div>
          <Label>Tipo</Label>
          <Select
            value={movement.type}
            onValueChange={(type) => setMovement({ ...movement, type })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sangria">Sangria (retirada)</SelectItem>
              <SelectItem value="suprimento">Suprimento (entrada)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Valor ({symbol})</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={movement.amount}
            onChange={(event) =>
              setMovement({ ...movement, amount: Number(event.target.value) || 0 })
            }
          />
        </div>
        <div>
          <Label>Motivo</Label>
          <Input
            value={movement.description}
            onChange={(event) => setMovement({ ...movement, description: event.target.value })}
            placeholder="Ex.: retirada para o cofre"
          />
        </div>
      </FormDialog>
      <FormDialog
        open={closeDialog}
        onOpenChange={setCloseDialog}
        title="Conferir e fechar caixa"
        saving={closeCash.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          closeCash.mutate();
        }}
      >
        <div className="rounded-xl border bg-muted/20 p-4">
          <p className="text-xs text-muted-foreground">Saldo esperado pelo sistema</p>
          <p className="text-2xl font-bold">{formatBRL(expected)}</p>
        </div>
        <div>
          <Label>Total contado no caixa ({symbol})</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={closingAmount}
            onChange={(event) => setClosingAmount(Number(event.target.value) || 0)}
          />
        </div>
        <div
          className={`rounded-lg p-3 text-sm ${closingAmount - expected === 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
        >
          <CircleCheck className="w-4 h-4 inline mr-2" />
          Diferença: <b>{formatBRL(closingAmount - expected)}</b>
        </div>
      </FormDialog>
    </div>
  );
}
