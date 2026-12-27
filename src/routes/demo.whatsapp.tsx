import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  CalendarCheck,
  CheckCheck,
  MessageCircle,
  PlugZap,
  QrCode,
  RefreshCw,
  Send,
  Settings2,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/demo/whatsapp")({ component: DemoWhatsApp });

const AUTOMATIONS = [
  {
    id: "created",
    title: "Novo agendamento",
    detail: "Confirma que o horário foi recebido",
    active: true,
  },
  {
    id: "confirmed",
    title: "Agendamento confirmado",
    detail: "Avisa quando a recepção confirma",
    active: true,
  },
  {
    id: "reminder",
    title: "Lembretes de 24h e 2h",
    detail: "A recepção revisa e envia em um clique",
    active: true,
  },
  {
    id: "completed",
    title: "Atendimento concluído",
    detail: "Agradecimento e convite para retornar",
    active: true,
  },
  {
    id: "noshow",
    title: "Cliente não compareceu",
    detail: "Mensagem de retomada sem constrangimento",
    active: false,
  },
];

const LOGS = [
  { customer: "João Pereira", event: "Lembrete", time: "Hoje, 10:32", status: "Lida" },
  {
    customer: "Lucas Almeida",
    event: "Agendamento confirmado",
    time: "Hoje, 09:18",
    status: "Entregue",
  },
  { customer: "Bruno Costa", event: "Novo agendamento", time: "Hoje, 08:47", status: "Lida" },
  {
    customer: "Felipe Rocha",
    event: "Atendimento concluído",
    time: "Ontem, 19:12",
    status: "Entregue",
  },
];

function DemoWhatsApp() {
  const [automations, setAutomations] = useState(AUTOMATIONS);

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp da barbearia"
        description="QR Code, mensagens por etapa e histórico de entrega em um só lugar."
        action={
          <Button
            onClick={() =>
              toast.info("Demonstração: o teste real é liberado depois da conexão da conta.")
            }
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            <Send className="w-4 h-4 mr-2" /> Testar mensagem
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[.85fr_1.15fr]">
        <Card className="border-0 shadow-sm ring-1 ring-emerald-200 overflow-hidden">
          <div className="h-1.5 bg-emerald-500" />
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Smartphone className="w-5 h-5 text-emerald-600" /> Celular conectado
                </CardTitle>
                <CardDescription className="mt-1">
                  O número do estabelecimento envia as mensagens.
                </CardDescription>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5" /> Online
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-sm">
                <MessageCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">(11) 99876-5432</p>
                <p className="text-xs text-muted-foreground">Última sincronização há 1 minuto</p>
              </div>
              <CheckCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Enviadas hoje</p>
                <p className="text-2xl font-bold">34</p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Taxa de entrega</p>
                <p className="text-2xl font-bold">97%</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => toast.info("Demonstração: a conta real gera um novo QR Code.")}
              >
                <QrCode className="w-4 h-4 mr-2" /> Novo QR Code
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => toast.success("Status atualizado na demonstração")}
              >
                <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground flex items-start gap-2">
              <PlugZap className="w-4 h-4 shrink-0 mt-0.5" /> A infraestrutura é configurada pelo
              dono do software no SuperAdmin. A barbearia conecta apenas o próprio número pelo QR
              Code.
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-[var(--brand)]" /> Automações de atendimento
            </CardTitle>
            <CardDescription>
              A barbearia decide quais mensagens ficam ativas e pode editar cada texto.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {automations.map((automation) => (
              <div
                key={automation.id}
                className="rounded-xl border p-3 flex items-center gap-3 hover:bg-muted/20 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--brand)]/10 text-[var(--brand)] flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{automation.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{automation.detail}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    toast.info("Demonstração: o editor permite texto e variáveis do cliente.")
                  }
                >
                  Editar
                </Button>
                <Switch
                  aria-label={`${automation.active ? "Desativar" : "Ativar"} automação: ${automation.title}`}
                  checked={automation.active}
                  onCheckedChange={(active) =>
                    setAutomations((items) =>
                      items.map((item) => (item.id === automation.id ? { ...item, active } : item)),
                    )
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm ring-1 ring-black/5">
        <CardHeader>
          <CardTitle className="text-base">Mensagens recentes</CardTitle>
          <CardDescription>
            Rastreio simples para saber se a automação saiu, foi entregue ou lida.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {LOGS.map((log) => (
              <div
                key={`${log.customer}-${log.time}`}
                className="px-5 py-4 flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-semibold">
                  {log.customer.slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{log.customer}</p>
                  <p className="text-xs text-muted-foreground">
                    {log.event} · {log.time}
                  </p>
                </div>
                <Badge variant="outline" className="text-emerald-700 border-emerald-200">
                  <CheckCheck className="w-3.5 h-3.5 mr-1" /> {log.status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
