import { companyRegion } from "@/lib/company-region";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { QRCodeSVG } from "qrcode.react";
import {
  Bot,
  CheckCircle2,
  CircleDashed,
  History,
  MessagesSquare,
  Loader2,
  Megaphone,
  MessageCircle,
  Plug,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Smartphone,
  UserRoundCheck,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentCompany } from "@/hooks/use-current-company";
import {
  disconnectWhatsApp,
  getWhatsAppDashboard,
  refreshWhatsAppConnection,
  requestWhatsAppQr,
  saveWhatsAppTemplates,
  sendWhatsAppTest,
} from "@/lib/whatsapp.functions";
import {
  getWhatsAppAutomationHub,
  getWhatsAppConversationMessages,
  saveWhatsAppAiSettings,
  sendWhatsAppCampaign,
  sendWhatsAppConversationReply,
  setWhatsAppConversationMode,
  type WhatsAppAiSettings,
} from "@/lib/whatsapp-ai.functions";
import { WHATSAPP_TEMPLATE_VARIABLES, type WhatsAppTemplate } from "@/lib/whatsapp-templates";

export const Route = createFileRoute("/app/whatsapp")({ component: WhatsAppPage });

type LogRow = {
  id: string;
  event_key: string | null;
  phone: string;
  status: string;
  error: string | null;
  sent_at: string | null;
  created_at: string;
};

type ConversationRow = {
  id: string;
  phone: string;
  customer_name: string | null;
  status: "ai" | "human" | "closed";
  last_message: string | null;
  last_message_at: string;
  unread_count: number;
};

type CampaignRow = {
  id: string;
  name: string;
  audience: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  sent_at: string | null;
  created_at: string;
};

const initialAiSettings: WhatsAppAiSettings = {
  enabled: false,
  assistant_name: "Assistente virtual",
  greeting_message:
    "Olá! Sou a assistente virtual da barbearia. Posso mostrar serviços, valores e horários, fazer um agendamento ou trocar um horário já marcado.",
  handoff_message:
    "Certo! Vou chamar uma pessoa da equipe para continuar seu atendimento por aqui.",
  instructions: "Seja objetivo, educado e confirme todos os dados antes de criar um agendamento.",
  allow_booking: true,
  show_prices: true,
  handoff_keywords: ["atendente", "humano", "pessoa", "recepção"],
  timezone: "America/Sao_Paulo",
};

const statusCopy: Record<string, { label: string; className: string }> = {
  connected: { label: "Conectado", className: "bg-emerald-100 text-emerald-800" },
  connecting: { label: "Aguardando leitura", className: "bg-amber-100 text-amber-800" },
  disconnected: { label: "Desconectado", className: "bg-slate-100 text-slate-700" },
  error: { label: "Atenção", className: "bg-rose-100 text-rose-800" },
};

const logCopy: Record<string, string> = {
  queued: "Na fila",
  sent: "Enviada",
  delivered: "Entregue",
  read: "Lida",
  failed: "Falhou",
  received: "Recebida",
};

const audienceCopy: Record<"all" | "active" | "vip" | "inactive", string> = {
  all: "Todos os clientes",
  active: "Clientes ativos",
  vip: "Clientes VIP",
  inactive: "Clientes inativos",
};

const campaignStatusCopy: Record<string, string> = {
  draft: "Rascunho",
  sending: "Enviando",
  sent: "Concluído",
  partial: "Concluído com falhas",
  failed: "Falhou",
  cancelled: "Cancelado",
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function WhatsAppPage() {
  const { data: company } = useCurrentCompany();
  const region = companyRegion(company?.currency);
  const companyId = company?.id;
  const queryClient = useQueryClient();
  const getDashboard = useServerFn(getWhatsAppDashboard);
  const connect = useServerFn(requestWhatsAppQr);
  const refresh = useServerFn(refreshWhatsAppConnection);
  const disconnect = useServerFn(disconnectWhatsApp);
  const saveTemplates = useServerFn(saveWhatsAppTemplates);
  const sendTest = useServerFn(sendWhatsAppTest);
  const getAutomationHub = useServerFn(getWhatsAppAutomationHub);
  const getConversationMessages = useServerFn(getWhatsAppConversationMessages);
  const saveAiSettings = useServerFn(saveWhatsAppAiSettings);
  const sendCampaign = useServerFn(sendWhatsAppCampaign);
  const sendConversationReply = useServerFn(sendWhatsAppConversationReply);
  const setConversationMode = useServerFn(setWhatsAppConversationMode);
  const [qrCode, setQrCode] = useState("");
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [aiSettings, setAiSettings] = useState<WhatsAppAiSettings>(initialAiSettings);
  const [handoffKeywords, setHandoffKeywords] = useState(
    initialAiSettings.handoff_keywords.join(", "),
  );
  const [phone, setPhone] = useState("");
  const [testText, setTestText] = useState(
    "Teste do WhatsApp da sua barbearia. Conexão realizada com sucesso!",
  );
  const [campaignName, setCampaignName] = useState("");
  const [campaignAudience, setCampaignAudience] = useState<"all" | "active" | "vip" | "inactive">(
    "all",
  );
  const [campaignContent, setCampaignContent] = useState(
    "Olá, {{cliente}}! Temos um recado da {{barbearia}} para você.",
  );
  const [campaignConsent, setCampaignConsent] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [conversationReply, setConversationReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["whatsapp-dashboard", companyId],
    enabled: Boolean(companyId),
    queryFn: () => getDashboard({ data: { company_id: companyId! } }),
    refetchInterval: (query) =>
      query.state.data?.instance?.status === "connecting" ? 7000 : false,
  });

  const { data: automationHub } = useQuery({
    queryKey: ["whatsapp-automation-hub", companyId],
    enabled: Boolean(companyId),
    queryFn: () => getAutomationHub({ data: { company_id: companyId! } }),
    refetchInterval: 10000,
  });

  const { data: conversationThread, isLoading: threadLoading } = useQuery({
    queryKey: ["whatsapp-conversation", companyId, selectedConversationId],
    enabled: Boolean(companyId && selectedConversationId),
    queryFn: () =>
      getConversationMessages({
        data: {
          company_id: companyId!,
          conversation_id: selectedConversationId!,
        },
      }),
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (data?.templates) setTemplates(data.templates as WhatsAppTemplate[]);
  }, [data?.templates]);

  useEffect(() => {
    if (!automationHub?.ai_settings) return;
    setAiSettings(automationHub.ai_settings as WhatsAppAiSettings);
    setHandoffKeywords(
      (automationHub.ai_settings.handoff_keywords ?? initialAiSettings.handoff_keywords).join(", "),
    );
  }, [automationHub?.ai_settings]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["whatsapp-dashboard", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["whatsapp-automation-hub", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["whatsapp-conversation", companyId] }),
    ]);
  };

  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await action();
      await invalidate();
      toast.success(success);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Não foi possível concluir"));
    } finally {
      setBusy(null);
    }
  };

  const handleConnect = async () => {
    if (!companyId) return;
    setBusy("connect");
    try {
      const result = await connect({ data: { company_id: companyId } });
      setQrCode(result.qr_code);
      await invalidate();
      toast.success("QR Code gerado. Leia pelo WhatsApp do estabelecimento.");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Falha ao gerar o QR Code"));
    } finally {
      setBusy(null);
    }
  };

  const updateTemplate = (index: number, patch: Partial<WhatsAppTemplate>) =>
    setTemplates((current) =>
      current.map((template, position) =>
        position === index ? { ...template, ...patch } : template,
      ),
    );

  const handleSaveAi = async () => {
    if (!companyId) return;
    const keywords = handoffKeywords
      .split(",")
      .map((keyword) => keyword.trim())
      .filter(Boolean);
    if (keywords.length === 0) {
      toast.error("Informe ao menos uma palavra para chamar o atendimento humano");
      return;
    }
    await run(
      "ai-settings",
      () =>
        saveAiSettings({
          data: {
            company_id: companyId,
            ...aiSettings,
            handoff_keywords: keywords,
          },
        }),
      "Atendente de IA atualizado",
    );
  };

  const handleCampaign = async () => {
    if (!companyId || !campaignConsent) return;
    setBusy("campaign");
    try {
      const result = await sendCampaign({
        data: {
          company_id: companyId,
          name: campaignName,
          content: campaignContent,
          audience: campaignAudience,
        },
      });
      await invalidate();
      toast.success(
        `${result.sent} mensagem(ns) enviada(s)${result.failed ? ` · ${result.failed} falha(s)` : ""}`,
      );
      setCampaignName("");
      setCampaignConsent(false);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Não foi possível enviar o aviso"));
    } finally {
      setBusy(null);
    }
  };

  const changeConversationMode = async (
    conversationId: string,
    nextStatus: "ai" | "human" | "closed",
  ) => {
    if (!companyId) return;
    await run(
      `conversation-${conversationId}`,
      () =>
        setConversationMode({
          data: {
            company_id: companyId,
            conversation_id: conversationId,
            status: nextStatus,
          },
        }),
      nextStatus === "ai"
        ? "Atendente de IA retomado"
        : nextStatus === "human"
          ? "Conversa assumida pela equipe"
          : "Conversa encerrada",
    );
  };

  const handleConversationReply = async () => {
    if (!companyId || !selectedConversationId || !conversationReply.trim()) return;
    setBusy("conversation-reply");
    try {
      await sendConversationReply({
        data: {
          company_id: companyId,
          conversation_id: selectedConversationId,
          content: conversationReply,
        },
      });
      setConversationReply("");
      await invalidate();
      toast.success("Resposta enviada pelo WhatsApp");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Não foi possível responder"));
    } finally {
      setBusy(null);
    }
  };

  const status = data?.instance?.status ?? "disconnected";
  const statusInfo = statusCopy[status] ?? statusCopy.disconnected;
  const isConnected = status === "connected";
  const logRows = useMemo(() => (data?.logs ?? []) as LogRow[], [data?.logs]);
  const conversations = useMemo(
    () => (automationHub?.conversations ?? []) as ConversationRow[],
    [automationHub?.conversations],
  );
  const campaigns = useMemo(
    () => (automationHub?.campaigns ?? []) as CampaignRow[],
    [automationHub?.campaigns],
  );
  const metrics = useMemo(
    () => ({
      sent: logRows.filter((row) => ["sent", "delivered", "read"].includes(row.status)).length,
      read: logRows.filter((row) => row.status === "read").length,
      failed: logRows.filter((row) => row.status === "failed").length,
    }),
    [logRows],
  );

  if (isLoading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Não foi possível carregar o WhatsApp</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{getErrorMessage(error, "Tente novamente em alguns instantes.")}</p>
          <Button type="button" variant="outline" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp da barbearia"
        description="Conecte o número do estabelecimento, configure as mensagens e acompanhe cada envio."
      />

      {!data?.provider_configured && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-950">
          <Settings2 className="h-4 w-4" />
          <AlertTitle>Integração aguardando configuração</AlertTitle>
          <AlertDescription>
            O responsável pelo software precisa configurar a Evolution API no SuperAdmin. Nenhuma
            credencial técnica é exigida da barbearia.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Conexão" value={statusInfo.label} icon={Smartphone} accent="emerald" />
        <Metric title="Envios recentes" value={String(metrics.sent)} icon={Send} accent="blue" />
        <Metric
          title="Mensagens lidas"
          value={String(metrics.read)}
          icon={CheckCircle2}
          accent="violet"
        />
        <Metric
          title="Conversas com IA"
          value={String(
            conversations.filter((conversation) => conversation.status === "ai").length,
          )}
          icon={Bot}
          accent="blue"
        />
      </div>

      <Tabs defaultValue="conexao" className="space-y-4">
        <TabsList className="w-full h-auto p-1 grid grid-cols-2 lg:grid-cols-5">
          <TabsTrigger value="conexao" className="gap-2">
            <Plug className="w-4 h-4" /> Conexão
          </TabsTrigger>
          <TabsTrigger value="ia" className="gap-2">
            <Bot className="w-4 h-4" /> Atendente IA
          </TabsTrigger>
          <TabsTrigger value="automacoes" className="gap-2">
            <Settings2 className="w-4 h-4" /> Mensagens
          </TabsTrigger>
          <TabsTrigger value="campanhas" className="gap-2">
            <Megaphone className="w-4 h-4" /> Avisos
          </TabsTrigger>
          <TabsTrigger value="historico" className="gap-2">
            <History className="w-4 h-4" /> Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="conexao" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-black/5">
              <CardHeader className="bg-gradient-to-br from-emerald-50 to-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <MessageCircle className="w-5 h-5 text-emerald-600" /> Número do
                      estabelecimento
                    </CardTitle>
                    <CardDescription className="mt-1">
                      O cliente continuará falando com o WhatsApp que já conhece.
                    </CardDescription>
                  </div>
                  <Badge className={statusInfo.className}>{statusInfo.label}</Badge>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {data?.instance?.phone && (
                  <div className="rounded-xl border bg-muted/20 p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Número conectado</p>
                      <p className="font-semibold">+{data.instance.phone}</p>
                    </div>
                  </div>
                )}
                {data?.instance?.last_error && (
                  <p className="text-sm text-rose-700 rounded-lg bg-rose-50 p-3">
                    {data.instance.last_error}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {!isConnected && (
                    <Button
                      onClick={handleConnect}
                      disabled={!data?.provider_configured || busy === "connect"}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {busy === "connect" ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Plug className="w-4 h-4 mr-2" />
                      )}
                      Gerar QR Code
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={!data?.instance || busy === "refresh"}
                    onClick={() =>
                      companyId &&
                      run(
                        "refresh",
                        () => refresh({ data: { company_id: companyId } }),
                        "Status atualizado",
                      )
                    }
                  >
                    <RefreshCw
                      className={`w-4 h-4 mr-2 ${busy === "refresh" ? "animate-spin" : ""}`}
                    />{" "}
                    Atualizar status
                  </Button>
                  {isConnected && (
                    <Button
                      variant="outline"
                      className="text-rose-700"
                      disabled={busy === "disconnect"}
                      onClick={() =>
                        companyId &&
                        run(
                          "disconnect",
                          () => disconnect({ data: { company_id: companyId } }),
                          "WhatsApp desconectado",
                        )
                      }
                    >
                      <Unplug className="w-4 h-4 mr-2" /> Desconectar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm ring-1 ring-black/5">
              <CardHeader>
                <CardTitle className="text-base">Leitura do QR Code</CardTitle>
                <CardDescription>
                  WhatsApp › Aparelhos conectados › Conectar aparelho.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex min-h-[260px] items-center justify-center p-6">
                {qrCode ? (
                  <div className="p-4 bg-white rounded-2xl border shadow-sm">
                    {qrCode.startsWith("data:image") ? (
                      <img
                        src={qrCode}
                        alt="QR Code do WhatsApp"
                        className="w-52 h-52 object-contain"
                      />
                    ) : (
                      <QRCodeSVG value={qrCode} size={208} level="M" />
                    )}
                  </div>
                ) : isConnected ? (
                  <div className="text-center">
                    <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
                    <p className="font-semibold">Conexão ativa</p>
                    <p className="text-sm text-muted-foreground">Pronto para enviar mensagens.</p>
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground">
                    <CircleDashed className="w-12 h-12 mx-auto mb-3" />
                    <p className="text-sm">Gere o QR Code para começar.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-0 shadow-sm ring-1 ring-black/5">
            <CardHeader>
              <CardTitle className="text-base">Teste antes de ativar</CardTitle>
              <CardDescription>Envie uma mensagem real para o seu próprio celular.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
              <div>
                <Label htmlFor="whatsapp-test-phone">Telefone (WhatsApp)</Label>
                <Input
                  id="whatsapp-test-phone"
                  value={phone}
                  onChange={(event) => setPhone(region.formatPhone(event.target.value))}
                  placeholder={region.phonePlaceholder}
                  inputMode="tel"
                  autoComplete="tel"
                />
              </div>
              <div>
                <Label htmlFor="whatsapp-test-message">Mensagem</Label>
                <Input
                  id="whatsapp-test-message"
                  value={testText}
                  onChange={(event) => setTestText(event.target.value)}
                />
              </div>
              <Button
                disabled={!isConnected || !phone || busy === "test"}
                onClick={() =>
                  companyId &&
                  run(
                    "test",
                    () => sendTest({ data: { company_id: companyId, phone, content: testText } }),
                    "Mensagem de teste enviada",
                  )
                }
                className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
              >
                {busy === "test" ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 mr-2" />
                )}{" "}
                Testar
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ia" className="space-y-4">
          {!automationHub?.ai_provider_configured && (
            <Alert className="border-amber-200 bg-amber-50 text-amber-950">
              <Bot className="h-4 w-4" />
              <AlertTitle>IA aguardando configuração do software</AlertTitle>
              <AlertDescription>
                O dono do software precisa salvar e testar o provedor de IA no SuperAdmin. A
                barbearia não precisa informar nenhuma chave.
              </AlertDescription>
            </Alert>
          )}
          <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-black/5">
            <CardHeader className="bg-gradient-to-r from-blue-50 via-white to-white">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <MessagesSquare className="h-5 w-5 text-blue-600" /> Atendimento e agenda
                    sincronizados
                  </CardTitle>
                  <CardDescription className="mt-1 max-w-2xl">
                    A IA atende somente agendamentos e trocas de horário. Ela filtra serviço,
                    profissional, dia e disponibilidade diretamente na agenda interna.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 rounded-full border bg-white px-3 py-2">
                  <span className="text-xs font-medium">Atendente ativo</span>
                  <Switch
                    checked={aiSettings.enabled}
                    onCheckedChange={(enabled) => setAiSettings({ ...aiSettings, enabled })}
                    disabled={!automationHub?.ai_provider_configured}
                    aria-label={`${aiSettings.enabled ? "Desativar" : "Ativar"} atendente de IA`}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <Label htmlFor="ai-assistant-name">Nome do atendente</Label>
                  <Input
                    id="ai-assistant-name"
                    value={aiSettings.assistant_name}
                    onChange={(event) =>
                      setAiSettings({ ...aiSettings, assistant_name: event.target.value })
                    }
                    placeholder="Ex.: Bia"
                  />
                </div>
                <div>
                  <Label htmlFor="ai-handoff-keywords">Palavras para chamar uma pessoa</Label>
                  <Input
                    id="ai-handoff-keywords"
                    value={handoffKeywords}
                    onChange={(event) => setHandoffKeywords(event.target.value)}
                    placeholder="atendente, humano, recepção"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">Separe por vírgulas.</p>
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <Label htmlFor="ai-greeting">Mensagem de apresentação</Label>
                  <Textarea
                    id="ai-greeting"
                    rows={4}
                    value={aiSettings.greeting_message}
                    onChange={(event) =>
                      setAiSettings({ ...aiSettings, greeting_message: event.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ai-handoff">Mensagem de transferência</Label>
                  <Textarea
                    id="ai-handoff"
                    rows={4}
                    value={aiSettings.handoff_message}
                    onChange={(event) =>
                      setAiSettings({ ...aiSettings, handoff_message: event.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="ai-instructions">Jeito de atender e regras da barbearia</Label>
                <Textarea
                  id="ai-instructions"
                  rows={4}
                  value={aiSettings.instructions}
                  onChange={(event) =>
                    setAiSettings({ ...aiSettings, instructions: event.target.value })
                  }
                  placeholder="Ex.: responda de forma curta, chame o cliente pelo nome e não confirme encaixes sem horário livre."
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 rounded-xl border p-4">
                  <span>
                    <span className="block text-sm font-semibold">Agendar e trocar horários</span>
                    <span className="block text-xs text-muted-foreground">
                      Só grava depois do resumo e da confirmação explícita do cliente.
                    </span>
                  </span>
                  <Switch
                    checked={aiSettings.allow_booking}
                    onCheckedChange={(allow_booking) =>
                      setAiSettings({ ...aiSettings, allow_booking })
                    }
                    aria-label="Permitir agendamento pela IA"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border p-4">
                  <span>
                    <span className="block text-sm font-semibold">Mostrar valores</span>
                    <span className="block text-xs text-muted-foreground">
                      Usa os preços cadastrados em Serviços.
                    </span>
                  </span>
                  <Switch
                    checked={aiSettings.show_prices}
                    onCheckedChange={(show_prices) => setAiSettings({ ...aiSettings, show_prices })}
                    aria-label="Mostrar preços no WhatsApp"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                <p className="max-w-2xl text-xs text-muted-foreground">
                  Cada mensagem usa os serviços, barbeiros, horários individuais, bloqueios e
                  compromissos salvos naquele momento. Não existe base antiga para sincronizar.
                </p>
                <Button
                  onClick={handleSaveAi}
                  disabled={!companyId || busy === "ai-settings"}
                  className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
                >
                  {busy === "ai-settings" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Salvar atendente
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="automacoes" className="space-y-4">
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Mensagens sob controle</AlertTitle>
            <AlertDescription>
              Ative somente o que deseja enviar. Variáveis são preenchidas automaticamente com os
              dados do agendamento.
            </AlertDescription>
          </Alert>
          <div className="grid gap-4 xl:grid-cols-2">
            {templates.map((template, index) => (
              <Card key={template.event_key} className="border-0 shadow-sm ring-1 ring-black/5">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">{template.name}</CardTitle>
                      <CardDescription className="font-mono text-[11px] mt-1">
                        {template.event_key}
                      </CardDescription>
                    </div>
                    <Switch
                      checked={template.active}
                      onCheckedChange={(active) => updateTemplate(index, { active })}
                      aria-label={`${template.active ? "Desativar" : "Ativar"} ${template.name}`}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    aria-label={`Mensagem: ${template.name}`}
                    value={template.content}
                    onChange={(event) => updateTemplate(index, { content: event.target.value })}
                    rows={5}
                  />
                  <div className="flex flex-wrap gap-1">
                    {WHATSAPP_TEMPLATE_VARIABLES.map((variable) => (
                      <button
                        key={variable}
                        type="button"
                        className="text-[10px] rounded-full border px-2 py-1 text-muted-foreground hover:bg-muted"
                        onClick={() =>
                          updateTemplate(index, { content: `${template.content} ${variable}` })
                        }
                      >
                        {variable}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="sticky bottom-3 flex justify-end">
            <Button
              disabled={!companyId || busy === "templates"}
              onClick={() =>
                companyId &&
                run(
                  "templates",
                  () => saveTemplates({ data: { company_id: companyId, templates } }),
                  "Mensagens salvas",
                )
              }
              className="shadow-lg bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
            >
              {busy === "templates" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Salvar
              mensagens
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="campanhas" className="space-y-4">
          <Alert className="border-blue-200 bg-blue-50 text-blue-950">
            <Megaphone className="h-4 w-4" />
            <AlertTitle>Avisos e recados para a base</AlertTitle>
            <AlertDescription>
              Envie novidades, lembretes e campanhas somente para clientes que autorizaram contato
              no WhatsApp. Cada disparo fica registrado.
            </AlertDescription>
          </Alert>
          <div className="grid gap-4 xl:grid-cols-[1.05fr_.95fr]">
            <Card className="border-0 shadow-sm ring-1 ring-black/5">
              <CardHeader>
                <CardTitle className="text-base">Criar novo aviso</CardTitle>
                <CardDescription>
                  Personalize a mensagem e escolha quem deve receber.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="campaign-name">Nome interno</Label>
                    <Input
                      id="campaign-name"
                      value={campaignName}
                      onChange={(event) => setCampaignName(event.target.value)}
                      placeholder="Ex.: Agenda de sábado"
                    />
                  </div>
                  <div>
                    <Label htmlFor="campaign-audience">Público</Label>
                    <Select
                      value={campaignAudience}
                      onValueChange={(value) =>
                        setCampaignAudience(value as "all" | "active" | "vip" | "inactive")
                      }
                    >
                      <SelectTrigger id="campaign-audience">
                        <SelectValue placeholder="Selecione o público" />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(audienceCopy) as Array<keyof typeof audienceCopy>).map(
                          (audience) => (
                            <SelectItem key={audience} value={audience}>
                              {audienceCopy[audience]} ·{" "}
                              {automationHub?.audience_counts?.[audience] ?? 0}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="campaign-content">Mensagem</Label>
                  <Textarea
                    id="campaign-content"
                    rows={7}
                    value={campaignContent}
                    onChange={(event) => setCampaignContent(event.target.value)}
                    placeholder="Escreva o recado que será enviado aos clientes"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {["{{cliente}}", "{{barbearia}}"].map((variable) => (
                      <button
                        key={variable}
                        type="button"
                        className="rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted"
                        onClick={() => setCampaignContent((current) => `${current} ${variable}`)}
                      >
                        Inserir {variable}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-muted/20 p-4">
                  <Checkbox
                    checked={campaignConsent}
                    onCheckedChange={(checked) => setCampaignConsent(checked === true)}
                    aria-label="Confirmar autorização dos contatos"
                  />
                  <span className="text-sm leading-5">
                    Confirmo que esse público autorizou o recebimento de mensagens e que este envio
                    respeita as regras do WhatsApp.
                  </span>
                </label>
                <Button
                  onClick={handleCampaign}
                  disabled={
                    !isConnected ||
                    !campaignName.trim() ||
                    !campaignContent.trim() ||
                    !campaignConsent ||
                    busy === "campaign"
                  }
                  className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
                >
                  {busy === "campaign" ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  Enviar para até{" "}
                  {Math.min(automationHub?.audience_counts?.[campaignAudience] ?? 0, 100)}{" "}
                  contato(s)
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Por segurança operacional, cada envio processa no máximo 100 contatos autorizados.
                </p>
                {!isConnected && (
                  <p className="text-center text-xs text-amber-700">
                    Conecte o WhatsApp da barbearia antes de enviar.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm ring-1 ring-black/5">
              <CardHeader>
                <CardTitle className="text-base">Últimos avisos</CardTitle>
                <CardDescription>Resultado dos disparos feitos por esta barbearia.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {campaigns.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    Nenhum aviso enviado ainda.
                  </div>
                ) : (
                  campaigns.map((campaign) => (
                    <div key={campaign.id} className="rounded-xl border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{campaign.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {audienceCopy[campaign.audience as keyof typeof audienceCopy] ??
                              campaign.audience}
                            {" · "}
                            {new Date(campaign.created_at).toLocaleString("pt-BR")}
                          </p>
                        </div>
                        <Badge variant="secondary">
                          {campaignStatusCopy[campaign.status] ?? campaign.status}
                        </Badge>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="rounded-lg bg-muted/50 p-2">
                          <strong className="block text-sm">{campaign.total_recipients}</strong>
                          público
                        </div>
                        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">
                          <strong className="block text-sm">{campaign.sent_count}</strong>
                          enviados
                        </div>
                        <div className="rounded-lg bg-rose-50 p-2 text-rose-800">
                          <strong className="block text-sm">{campaign.failed_count}</strong>
                          falhas
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="historico" className="space-y-4">
          <Card className="border-0 shadow-sm ring-1 ring-black/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessagesSquare className="h-4 w-4 text-blue-600" /> Conversas recentes
              </CardTitle>
              <CardDescription>
                A equipe pode assumir o atendimento, encerrar ou devolver a conversa para a IA.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 lg:grid-cols-2">
              {conversations.length === 0 ? (
                <div className="col-span-full rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  As conversas aparecerão aqui quando o WhatsApp receber mensagens.
                </div>
              ) : (
                conversations.map((conversation) => {
                  const isBusy = busy === `conversation-${conversation.id}`;
                  return (
                    <div
                      key={conversation.id}
                      className={`rounded-xl border p-4 ${selectedConversationId === conversation.id ? "border-blue-300 bg-blue-50/40" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {conversation.customer_name || `+${conversation.phone}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {conversation.customer_name ? `+${conversation.phone} · ` : ""}
                            {new Date(conversation.last_message_at).toLocaleString("pt-BR")}
                          </p>
                        </div>
                        <Badge
                          className={
                            conversation.status === "ai"
                              ? "bg-blue-100 text-blue-800"
                              : conversation.status === "human"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                          }
                        >
                          {conversation.status === "ai"
                            ? "IA atendendo"
                            : conversation.status === "human"
                              ? "Equipe atendendo"
                              : "Encerrada"}
                        </Badge>
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-10 text-sm text-muted-foreground">
                        {conversation.last_message || "Sem prévia da mensagem"}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                        <Button
                          size="sm"
                          variant={
                            selectedConversationId === conversation.id ? "default" : "outline"
                          }
                          onClick={() => setSelectedConversationId(conversation.id)}
                          className={
                            selectedConversationId === conversation.id
                              ? "bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
                              : ""
                          }
                        >
                          <MessageCircle className="mr-1.5 h-4 w-4" /> Abrir atendimento
                        </Button>
                        {conversation.status !== "human" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => changeConversationMode(conversation.id, "human")}
                          >
                            <UserRoundCheck className="mr-1.5 h-4 w-4" /> Assumir conversa
                          </Button>
                        )}
                        {conversation.status !== "ai" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => changeConversationMode(conversation.id, "ai")}
                          >
                            <Bot className="mr-1.5 h-4 w-4" /> Devolver para IA
                          </Button>
                        )}
                        {conversation.status !== "closed" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            onClick={() => changeConversationMode(conversation.id, "closed")}
                          >
                            Encerrar
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {selectedConversationId && (
            <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-black/5">
              <CardHeader className="border-b bg-gradient-to-r from-blue-50 to-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      {conversationThread?.conversation.customer_name ||
                        (conversationThread?.conversation.phone
                          ? `+${conversationThread.conversation.phone}`
                          : "Atendimento")}
                    </CardTitle>
                    <CardDescription>
                      {conversationThread?.conversation.phone
                        ? `+${conversationThread.conversation.phone}`
                        : "Carregando conversa..."}
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedConversationId(null)}>
                    Fechar
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[440px] min-h-64 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
                  {threadLoading ? (
                    <div className="flex min-h-56 items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : conversationThread?.messages.length ? (
                    conversationThread.messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.direction === "outbound" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                            message.direction === "outbound"
                              ? "rounded-br-md bg-blue-600 text-white"
                              : "rounded-bl-md border bg-white text-slate-900"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{message.content}</p>
                          <p
                            className={`mt-1 text-[10px] ${
                              message.direction === "outbound"
                                ? "text-blue-100"
                                : "text-muted-foreground"
                            }`}
                          >
                            {new Date(message.created_at).toLocaleString("pt-BR")}
                            {message.direction === "outbound"
                              ? ` · ${logCopy[message.status] ?? message.status}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex min-h-56 items-center justify-center text-sm text-muted-foreground">
                      Nenhuma mensagem registrada nesta conversa.
                    </div>
                  )}
                </div>
                <div className="border-t bg-white p-4">
                  <div className="flex gap-2">
                    <Textarea
                      rows={2}
                      value={conversationReply}
                      onChange={(event) => setConversationReply(event.target.value)}
                      placeholder="Digite a resposta da equipe..."
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void handleConversationReply();
                        }
                      }}
                    />
                    <Button
                      onClick={handleConversationReply}
                      disabled={!conversationReply.trim() || busy === "conversation-reply"}
                      className="self-stretch bg-[var(--brand)] px-5 text-white hover:bg-[var(--brand)]/90"
                    >
                      {busy === "conversation-reply" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="sr-only">Enviar resposta</span>
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Ao responder, a conversa passa para a equipe e a IA fica pausada até você
                    devolvê-la.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-0 shadow-sm ring-1 ring-black/5">
            <CardHeader>
              <CardTitle className="text-base">Últimas mensagens</CardTitle>
              <CardDescription>
                Envios, entregas, leituras e falhas registrados pelo sistema.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MessageLogTable data={logRows} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  icon: typeof Smartphone;
  accent: "emerald" | "blue" | "violet";
}) {
  const colors = {
    emerald: "bg-emerald-50 text-emerald-700",
    blue: "bg-blue-50 text-blue-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <Card className="border-0 shadow-sm ring-1 ring-black/5">
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[accent]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function MessageLogTable({ data }: { data: LogRow[] }) {
  const columns = [
    {
      key: "created_at",
      header: "Quando",
      render: (row: LogRow) => new Date(row.created_at).toLocaleString("pt-BR"),
    },
    { key: "event_key", header: "Automação", render: (row: LogRow) => row.event_key || "Manual" },
    { key: "phone", header: "Destino", render: (row: LogRow) => `+${row.phone}` },
    {
      key: "status",
      header: "Status",
      render: (row: LogRow) => (
        <Badge variant="secondary">{logCopy[row.status] ?? row.status}</Badge>
      ),
    },
    {
      key: "error",
      header: "Detalhe",
      render: (row: LogRow) => <span className="text-rose-700">{row.error || "—"}</span>,
    },
  ];
  return <DataTable columns={columns} data={data} emptyMessage="Nenhuma mensagem enviada ainda." />;
}
