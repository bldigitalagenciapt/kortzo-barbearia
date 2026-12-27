import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { dynamicSupabase as db } from "@/integrations/supabase/dynamic-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useCurrency } from "@/hooks/use-currency";

type Period = {
  id: string;
  member_id: string;
  customer_id: string;
  starts_at: string;
  ends_at: string;
  quota: number;
  paid_cents: number;
  customer: { name: string };
  club_usage: { quantity: number }[];
};
export function ClubMembers({ cid }: { cid: string }) {
  const { formatMoney: formatBRL } = useCurrency();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState("");
  const [plan, setPlan] = useState("");
  const [date, setDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }),
  );
  const [method, setMethod] = useState("pix");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const query = useQuery({
    queryKey: ["club-periods", cid],
    queryFn: async () => {
      const { data, error } = await db
        .from("club_period")
        .select("*,customer(name),club_usage(quantity)")
        .eq("company_id", cid)
        .order("starts_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as unknown as Period[];
    },
  });
  const catalog = useQuery({
    queryKey: ["club-catalog", cid],
    queryFn: async () => {
      const [c, p] = await Promise.all([
        db.from("customer").select("id,name").eq("company_id", cid).order("name").limit(1000),
        db
          .from("club_plan")
          .select("id,nome,preco_cents,service_quota")
          .eq("company_id", cid)
          .eq("ativo", true),
      ]);
      if (c.error || p.error) throw c.error || p.error;
      return {
        customers: c.data as { id: string; name: string }[],
        plans: p.data as { id: string; nome: string; preco_cents: number; service_quota: number }[],
      };
    },
  });
  const renew = useMutation({
    mutationFn: async () => {
      const { error } = await db.rpc("renew_club_period", {
        _company_id: cid,
        _customer_id: customer,
        _plan_id: plan,
        _start_date: date,
        _method: method,
        _request_id: requestId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries();
      setOpen(false);
      setRequestId(crypto.randomUUID());
      toast.success("Período ativado e recebimento registrado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3 rounded-xl border bg-blue-50 p-4">
        <p className="max-w-xl text-sm text-blue-950">
          Cada pagamento libera um mês de serviços. O saldo é utilizado na comanda, vence ao final
          do período e não acumula. Renovação é registrada após receber a mensalidade. Cadastros
          antigos precisam de um período para liberar consumo.
        </p>
        <Button onClick={() => setOpen(true)}>Ativar ou renovar período</Button>
      </div>
      {(query.error || catalog.error) && (
        <p role="alert" className="text-red-700">
          Não foi possível consultar o clube. Atualize e tente novamente.
        </p>
      )}
      {query.isPending && <p>Carregando períodos…</p>}
      {query.data?.length === 0 && (
        <p className="rounded-xl border p-6 text-muted-foreground">
          Nenhum período pago registrado. Cadastre um plano e ative o primeiro assinante.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {query.data?.map((p) => {
          const used = p.club_usage.reduce((s, u) => s + u.quantity, 0);
          const expired = new Date(p.ends_at) <= new Date();
          const future = new Date(p.starts_at) > new Date();
          return (
            <article key={p.id} className="space-y-3 rounded-xl border bg-white p-5">
              <div className="flex justify-between gap-2">
                <h3 className="font-semibold">{p.customer?.name}</h3>
                <span className="text-xs text-muted-foreground">
                  {expired ? "Encerrado" : future ? "Próximo período" : "Vigente"}
                </span>
              </div>
              <p className="text-2xl font-bold">
                {Math.max(0, p.quota - used)}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  de {p.quota} serviços disponíveis
                </span>
              </p>
              <p className="text-sm">
                {used} usado(s) · Recebido: {formatBRL(p.paid_cents / 100)}
              </p>
              <p className="text-xs text-muted-foreground">
                De {new Date(p.starts_at).toLocaleDateString("pt-BR")} até{" "}
                {new Date(new Date(p.ends_at).getTime() - 1).toLocaleDateString("pt-BR")}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCustomer(p.customer_id);
                  setDate(p.ends_at.slice(0, 10));
                  setOpen(true);
                }}
              >
                Renovar a partir do vencimento
              </Button>
            </article>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Exibindo os últimos 200 períodos. O histórico de consumo e estornos permanece vinculado às
        comandas.
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar mensalidade recebida</DialogTitle>
            <DialogDescription>
              Escolha o cliente, o plano e o início dos benefícios.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="club-customer">Cliente</Label>
              <select
                id="club-customer"
                className="w-full rounded border p-2"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              >
                <option value="">Escolher cliente</option>
                {catalog.data?.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="club-plan">Plano</Label>
              <select
                id="club-plan"
                className="w-full rounded border p-2"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
              >
                <option value="">Escolher plano</option>
                {catalog.data?.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} · {p.service_quota} serviços · {formatBRL(p.preco_cents / 100)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="club-start">Início do período (um mês)</Label>
              <Input
                id="club-start"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="club-method">Pagamento recebido por</Label>
              <select
                id="club-method"
                className="w-full rounded border p-2"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {[
                  ["pix", "Pix"],
                  ["dinheiro", "Dinheiro"],
                  ["cartao_credito", "Cartão de crédito"],
                  ["cartao_debito", "Cartão de débito"],
                  ["outro", "Outro"],
                ].map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-muted-foreground">
              Registre depois do recebimento. Este botão não cria uma cobrança automática no cartão.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Voltar
            </Button>
            <Button
              disabled={!customer || !plan || !date || renew.isPending}
              onClick={() => renew.mutate()}
            >
              Confirmar recebimento e ativar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
