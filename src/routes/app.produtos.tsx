import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PackageOpen,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrency } from "@/hooks/use-currency";

export const Route = createFileRoute("/app/produtos")({ head: () => ({ meta: [{ title: "Produtos | KORTZO" }, { name: "description", content: "Produtos da sua barbearia na KORTZO." }, { property: "og:title", content: "Produtos | KORTZO" }, { property: "og:description", content: "Produtos da sua barbearia na KORTZO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: ProdPage });

type Form = {
  nome: string;
  sku: string;
  preco_reais: number;
  custo_reais: number;
  estoque: string;
  estoque_minimo: number;
  ativo: boolean;
};
const EMPTY: Form = {
  nome: "",
  sku: "",
  preco_reais: 0,
  custo_reais: 0,
  estoque: "",
  estoque_minimo: 0,
  ativo: true,
};

function ProdPage() {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const { data: company } = useCurrentCompany();
  const cid = company?.id;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [adjusting, setAdjusting] = useState<any>(null);
  const [adjustment, setAdjustment] = useState({
    type: "entrada",
    quantity: 1,
    reason: "Reposição de estoque",
  });
  const db = supabase as any;

  const { data = [] } = useQuery({
    queryKey: ["products", cid],
    enabled: !!cid,
    queryFn: async () =>
      (await db.from("product").select("*").eq("company_id", cid!).order("nome")).data ?? [],
  });

  const { data: movements = [] } = useQuery({
    queryKey: ["inventory-movements", cid],
    enabled: !!cid,
    queryFn: async () =>
      (
        await db
          .from("inventory_movement")
          .select("*, product:product_id(nome)")
          .eq("company_id", cid!)
          .order("created_at", { ascending: false })
          .limit(100)
      ).data ?? [],
  });

  const inventory = useMemo(() => {
    const tracked = (data as any[]).filter((product) => product.estoque != null);
    return {
      units: tracked.reduce((sum, product) => sum + Number(product.estoque ?? 0), 0),
      cost: tracked.reduce(
        (sum, product) => sum + Number(product.estoque ?? 0) * Number(product.custo_cents ?? 0),
        0,
      ),
      low: tracked.filter(
        (product) => Number(product.estoque) <= Number(product.estoque_minimo ?? 0),
      ).length,
    };
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!cid) throw new Error("Sem empresa");
      const payload = {
        nome: form.nome.trim(),
        sku: form.sku.trim() || null,
        preco_cents: Math.round((form.preco_reais || 0) * 100),
        custo_cents: Math.round((form.custo_reais || 0) * 100),
        estoque: form.estoque.trim() === "" ? null : Math.max(0, parseInt(form.estoque) || 0),
        estoque_minimo: Math.max(0, Number(form.estoque_minimo) || 0),
        ativo: form.ativo,
      };
      if (editing) {
        const { error } = await db.from("product").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("product").insert({ ...payload, company_id: cid });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products", cid] });
      setOpen(false);
      setEditing(null);
      toast.success("Salvo");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const adjust = useMutation({
    mutationFn: async () => {
      if (!adjusting) throw new Error("Escolha um produto");
      const { error } = await db.rpc("adjust_product_stock", {
        _product_id: adjusting.id,
        _quantity: Math.max(0, Number(adjustment.quantity) || 0),
        _movement_type: adjustment.type,
        _reason: adjustment.reason.trim() || "Ajuste manual",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products", cid] });
      qc.invalidateQueries({ queryKey: ["inventory-movements", cid] });
      setAdjusting(null);
      toast.success("Estoque atualizado e registrado");
    },
    onError: (error: any) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("product").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products", cid] });
      toast.success("Removido");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Produtos"
        description="Venda no balcão e dentro das comandas"
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setForm(EMPTY);
              setOpen(true);
            }}
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            <Plus className="w-4 h-4 mr-1" /> Novo produto
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardContent className="p-4 flex items-center gap-3">
            <PackageOpen className="w-5 h-5 text-[var(--brand)]" />
            <div>
              <p className="text-xs text-muted-foreground">Unidades em estoque</p>
              <p className="text-xl font-bold">{inventory.units}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardContent className="p-4 flex items-center gap-3">
            <ArrowDownToLine className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-xs text-muted-foreground">Capital em produtos</p>
              <p className="text-xl font-bold">{formatBRL(inventory.cost / 100)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle
              className={`w-5 h-5 ${inventory.low ? "text-amber-600" : "text-emerald-600"}`}
            />
            <div>
              <p className="text-xs text-muted-foreground">Estoque baixo</p>
              <p className="text-xl font-bold">{inventory.low}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="catalogo">
        <TabsList>
          <TabsTrigger value="catalogo">Catálogo</TabsTrigger>
          <TabsTrigger value="movimentacoes">
            <History className="w-4 h-4 mr-1" /> Movimentações
          </TabsTrigger>
        </TabsList>
        <TabsContent value="catalogo" className="pt-4">
          <DataTable
            data={data as any[]}
            searchableKeys={["nome", "sku"]}
            columns={[
              {
                key: "nome",
                header: "Produto",
                render: (r) => (
                  <div>
                    <p className="font-medium">{r.nome}</p>
                    <p className="text-[11px] text-muted-foreground">{r.sku || "Sem SKU"}</p>
                  </div>
                ),
              },
              {
                key: "preco_cents",
                header: "Preço",
                render: (r) => formatBRL(r.preco_cents / 100),
              },
              {
                key: "custo_cents",
                header: "Margem",
                render: (r) =>
                  r.preco_cents
                    ? `${Math.max(0, ((r.preco_cents - r.custo_cents) / r.preco_cents) * 100).toFixed(0)}%`
                    : "—",
              },
              {
                key: "estoque",
                header: "Estoque",
                render: (r) =>
                  r.estoque == null ? (
                    <Badge variant="outline">Não controlado</Badge>
                  ) : (
                    <Badge
                      className={
                        Number(r.estoque) <= Number(r.estoque_minimo ?? 0)
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }
                    >
                      {r.estoque} un.
                    </Badge>
                  ),
              },
              {
                key: "ativo",
                header: "Status",
                render: (r) => (
                  <Badge variant={r.ativo ? "default" : "secondary"}>
                    {r.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (r) => (
                  <div className="flex gap-1 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAdjusting(r);
                        setAdjustment({
                          type: "entrada",
                          quantity: 1,
                          reason: "Reposição de estoque",
                        });
                      }}
                    >
                      Estoque
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        setEditing(r);
                        setForm({
                          nome: r.nome,
                          sku: r.sku ?? "",
                          preco_reais: r.preco_cents / 100,
                          custo_reais: r.custo_cents / 100,
                          estoque: r.estoque == null ? "" : String(r.estoque),
                          estoque_minimo: Number(r.estoque_minimo ?? 0),
                          ativo: r.ativo,
                        });
                        setOpen(true);
                      }}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        if (confirm("Remover?")) remove.mutate(r.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </TabsContent>
        <TabsContent value="movimentacoes" className="pt-4">
          <DataTable
            data={movements as any[]}
            searchableKeys={["reason"]}
            columns={[
              {
                key: "created_at",
                header: "Quando",
                render: (r) => new Date(r.created_at).toLocaleString("pt-BR"),
              },
              { key: "product", header: "Produto", render: (r) => r.product?.nome ?? "—" },
              {
                key: "movement_type",
                header: "Movimento",
                render: (r) => <Badge variant="outline">{r.movement_type}</Badge>,
              },
              {
                key: "quantity",
                header: "Quantidade",
                render: (r) => (
                  <span
                    className={r.movement_type === "entrada" ? "text-emerald-700" : "text-rose-700"}
                  >
                    {r.movement_type === "entrada" ? "+" : "−"}
                    {r.quantity}
                  </span>
                ),
              },
              { key: "stock_after", header: "Saldo", render: (r) => r.stock_after ?? "—" },
              { key: "reason", header: "Motivo" },
            ]}
          />
        </TabsContent>
      </Tabs>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Editar produto" : "Novo produto"}
        saving={save.isPending}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-[1fr_160px] gap-3">
          <div>
            <Label>Nome *</Label>
            <Input
              required
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
            />
          </div>
          <div>
            <Label>SKU / código</Label>
            <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Preço ({symbol})</Label>
            <Input
              type="number"
              step="0.01"
              min={0}
              value={form.preco_reais}
              onChange={(e) => setForm({ ...form, preco_reais: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>Custo ({symbol})</Label>
            <Input
              type="number"
              step="0.01"
              min={0}
              value={form.custo_reais}
              onChange={(e) => setForm({ ...form, custo_reais: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Estoque atual</Label>
            <Input
              type="number"
              min={0}
              value={form.estoque}
              onChange={(e) => setForm({ ...form, estoque: e.target.value })}
              placeholder="Vazio = não controla"
            />
          </div>
          <div>
            <Label>Alerta abaixo de</Label>
            <Input
              type="number"
              min={0}
              value={form.estoque_minimo}
              onChange={(e) => setForm({ ...form, estoque_minimo: Number(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Label>Ativo</Label>
          <Switch checked={form.ativo} onCheckedChange={(v) => setForm({ ...form, ativo: v })} />
        </div>
      </FormDialog>
      <FormDialog
        open={!!adjusting}
        onOpenChange={(value) => !value && setAdjusting(null)}
        title={`Movimentar estoque · ${adjusting?.nome ?? ""}`}
        saving={adjust.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          adjust.mutate();
        }}
      >
        <div>
          <Label>Operação</Label>
          <Select
            value={adjustment.type}
            onValueChange={(type) => setAdjustment({ ...adjustment, type })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="entrada">Entrada / reposição</SelectItem>
              <SelectItem value="saida">Saída / perda</SelectItem>
              <SelectItem value="ajuste">Definir saldo exato</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>{adjustment.type === "ajuste" ? "Novo saldo" : "Quantidade"}</Label>
          <Input
            type="number"
            min={0}
            value={adjustment.quantity}
            onChange={(event) =>
              setAdjustment({ ...adjustment, quantity: Number(event.target.value) || 0 })
            }
          />
        </div>
        <div>
          <Label>Motivo</Label>
          <Input
            value={adjustment.reason}
            onChange={(event) => setAdjustment({ ...adjustment, reason: event.target.value })}
            placeholder="Ex.: compra do fornecedor, perda, inventário"
          />
        </div>
      </FormDialog>
    </div>
  );
}
