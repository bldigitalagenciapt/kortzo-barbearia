import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  UserRoundSearch,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBRL } from "@/lib/format";

export const Route = createFileRoute("/demo/operacao")({ component: DemoOperation });

const SALES = [
  {
    id: "#1048",
    customer: "João Pereira",
    professional: "Rafael",
    total: 105,
    status: "aberta",
    items: 2,
  },
  {
    id: "#1047",
    customer: "Lucas Almeida",
    professional: "Carlos",
    total: 55,
    status: "fechada",
    items: 1,
  },
  {
    id: "#1046",
    customer: "Bruno Costa",
    professional: "Pedro",
    total: 142,
    status: "fechada",
    items: 3,
  },
];

const PRODUCTS = [
  { name: "Pomada modeladora", sku: "POM-01", stock: 18, min: 6, price: 42, margin: 55 },
  { name: "Óleo para barba", sku: "OLE-02", stock: 4, min: 5, price: 38, margin: 48 },
  { name: "Shampoo masculino", sku: "SHA-03", stock: 11, min: 4, price: 34, margin: 44 },
  { name: "Balm pós-barba", sku: "BAL-04", stock: 2, min: 4, price: 46, margin: 58 },
];

const WAITING = [
  {
    name: "Daniel Ramos",
    phone: "(11) 99121-4408",
    preference: "Hoje à tarde",
    service: "Corte + barba",
  },
  {
    name: "Caio Mendes",
    phone: "(11) 99884-1720",
    preference: "Sexta à noite",
    service: "Corte premium",
  },
];

function DemoOperation() {
  const [cashOpen, setCashOpen] = useState(true);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operação da barbearia"
        description="Comandas, produtos, caixa e aproveitamento dos horários em uma visão prática."
        action={
          <Button
            onClick={() =>
              toast.info("Demonstração: na conta real, uma nova comanda é aberta e salva.")
            }
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            <Plus className="w-4 h-4 mr-2" /> Nova comanda
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric icon={Receipt} label="Comandas hoje" value="27" tone="brand" />
        <Metric icon={CircleDollarSign} label="Vendas hoje" value="R$ 2.846" tone="emerald" />
        <Metric icon={Package} label="Estoque baixo" value="2 itens" tone="amber" />
        <Metric icon={UserRoundSearch} label="Lista de espera" value="2 clientes" tone="violet" />
      </div>

      <Tabs defaultValue="comandas" className="space-y-4">
        <TabsList className="h-auto flex flex-wrap justify-start">
          <TabsTrigger value="comandas">Comandas</TabsTrigger>
          <TabsTrigger value="estoque">Produtos e estoque</TabsTrigger>
          <TabsTrigger value="caixa">Caixa diário</TabsTrigger>
          <TabsTrigger value="espera">Bloqueios e espera</TabsTrigger>
        </TabsList>

        <TabsContent value="comandas" className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            {SALES.map((sale) => (
              <Card key={sale.id} className="border-0 shadow-sm ring-1 ring-black/5">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Comanda {sale.id}</CardTitle>
                    <Badge
                      className={
                        sale.status === "aberta"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }
                    >
                      {sale.status === "aberta" ? "Em atendimento" : "Fechada"}
                    </Badge>
                  </div>
                  <CardDescription>
                    {sale.customer} · {sale.professional}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {sale.items} {sale.items === 1 ? "item" : "itens"}
                      </p>
                      <p className="text-2xl font-bold">{formatBRL(sale.total)}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info(`Demonstração da comanda ${sale.id}`)}
                    >
                      Ver detalhes
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5" /> Ao fechar, o sistema
              calcula comissão, baixa estoque, gera receita e envia a mensagem configurada no
              WhatsApp.
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="estoque" className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            {PRODUCTS.map((product) => {
              const low = product.stock <= product.min;
              return (
                <Card
                  key={product.sku}
                  className={`border-0 shadow-sm ring-1 ${low ? "ring-amber-200" : "ring-black/5"}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center ${low ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-700"}`}
                      >
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{product.name}</p>
                            <p className="text-xs text-muted-foreground">{product.sku}</p>
                          </div>
                          {low && (
                            <Badge className="bg-amber-100 text-amber-800">
                              <AlertTriangle className="w-3 h-3 mr-1" /> Repor
                            </Badge>
                          )}
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                          <div>
                            <p className="text-xs text-muted-foreground">Estoque</p>
                            <p className="font-bold">{product.stock} un.</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Preço</p>
                            <p className="font-bold">{formatBRL(product.price)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Margem</p>
                            <p className="font-bold text-emerald-700">{product.margin}%</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="caixa" className="space-y-4">
          <Card
            className={`border-0 shadow-sm ring-1 ${cashOpen ? "ring-emerald-200 bg-gradient-to-r from-emerald-50 to-white" : "ring-black/5"}`}
          >
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Banknote className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">{cashOpen ? "Caixa aberto" : "Caixa fechado"}</p>
                <p className="text-sm text-muted-foreground">
                  {cashOpen
                    ? "Saldo esperado: R$ 684,00 · somente dinheiro físico"
                    : "Abra no início do expediente para acompanhar a gaveta."}
                </p>
              </div>
              <div className="flex gap-2">
                {cashOpen ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => toast.info("Demonstração de sangria e suprimento")}
                    >
                      Movimentar
                    </Button>
                    <Button
                      onClick={() => setCashOpen(false)}
                      className="bg-[var(--brand)] text-white"
                    >
                      Conferir e fechar
                    </Button>
                  </>
                ) : (
                  <Button onClick={() => setCashOpen(true)} className="bg-emerald-600 text-white">
                    Abrir caixa
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-3 sm:grid-cols-3">
            <SmallCash title="Troco inicial" value="R$ 150,00" />
            <SmallCash title="Entradas em dinheiro" value="R$ 584,00" />
            <SmallCash title="Sangrias" value="R$ 50,00" />
          </div>
        </TabsContent>

        <TabsContent value="espera" className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-2">
            {WAITING.map((person) => (
              <Card key={person.phone} className="border-0 shadow-sm ring-1 ring-black/5">
                <CardContent className="p-5 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-violet-50 text-violet-700 flex items-center justify-center">
                    <UserRoundSearch className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{person.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {person.service} · {person.preference}
                    </p>
                    <p className="text-xs text-muted-foreground">{person.phone}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() =>
                      toast.info("Demonstração: o formulário de agenda abre já preenchido.")
                    }
                    className="bg-[var(--brand)] text-white"
                  >
                    <CalendarClock className="w-4 h-4 mr-1" /> Agendar
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground">
              Bloqueios de almoço, reunião e folga são respeitados tanto pela recepção quanto pelo
              link de agendamento público.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Receipt;
  label: string;
  value: string;
  tone: "brand" | "emerald" | "amber" | "violet";
}) {
  const colors = {
    brand: "bg-[var(--brand)]/10 text-[var(--brand)]",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <Card className="border-0 shadow-sm ring-1 ring-black/5">
      <CardContent className="p-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[tone]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <p className="text-xs text-muted-foreground mt-3">{label}</p>
        <p className="text-xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function SmallCash({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-lg font-bold mt-1">{value}</p>
        <Progress value={68} className="mt-3 h-1.5" />
      </CardContent>
    </Card>
  );
}
