import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/auth/superadmin-client";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordCard } from "@/components/change-password-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Palette,
  ShieldCheck,
  Webhook,
  X,
  Plus,
  Copy,
  MessageCircle,
  Server,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Activity,
  Bot,
  BrainCircuit,
} from "lucide-react";
import { setAppBrand, setSuperAdminEmails } from "@/lib/master.functions";
import {
  getBillingWebhookInfo,
  regenerateWebhookToken,
  listBillingEvents,
} from "@/lib/billing.functions";
import {
  getWhatsAppProviderConfig,
  saveWhatsAppProviderConfig,
  testWhatsAppProviderConfig,
} from "@/lib/whatsapp.functions";
import {
  getWhatsAppAiProviderConfig,
  saveWhatsAppAiProviderConfig,
  testWhatsAppAiProviderConfig,
} from "@/lib/whatsapp-ai.functions";
import { Switch } from "@/components/ui/switch";
import { useOrigin } from "@/hooks/use-origin";

type BillingProvider = "kiwify" | "cakto" | "perfectpay" | "hotmart" | "kirvano";

type BillingEvent = {
  id: string;
  provider: string;
  event_type: string | null;
  buyer_email: string | null;
  matched_company_id: string | null;
  processed: boolean;
  error: string | null;
  created_at: string;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function primaryColorFrom(settings: unknown) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
  const color = (settings as Record<string, unknown>).primary_color;
  return typeof color === "string" ? color : null;
}

export const Route = createFileRoute("/master/configuracoes")({ component: ConfigPage });

function ConfigPage() {
  const qc = useQueryClient();
  const saveBrand = useServerFn(setAppBrand);
  const saveEmails = useServerFn(setSuperAdminEmails);

  const {
    data: cfg,
    isPending: configPending,
    isError: configError,
  } = useQuery({
    queryKey: ["app_config"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_config")
        .select("app_name, super_admin_emails, system_settings")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [appName, setAppName] = useState("");
  const [color, setColor] = useState("#D97706");
  const [emails, setEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [savingBrand, setSavingBrand] = useState(false);
  const [savingEmails, setSavingEmails] = useState(false);

  useEffect(() => {
    if (!cfg) return;
    setAppName(cfg.app_name ?? "Kortzo");
    const c = primaryColorFrom(cfg.system_settings);
    setColor(c || "#D97706");
    setEmails(cfg.super_admin_emails ?? []);
  }, [cfg]);

  const handleSaveBrand = async () => {
    setSavingBrand(true);
    try {
      await saveBrand({ data: { app_name: appName, primary_color: color } });
      qc.invalidateQueries({ queryKey: ["app_config"] });
      toast.success("Marca atualizada");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Erro ao salvar"));
    } finally {
      setSavingBrand(false);
    }
  };

  const addEmail = () => {
    const e = newEmail.trim().toLowerCase();
    if (!e.includes("@")) return toast.error("Email inválido");
    if (emails.includes(e)) return toast.error("Email já está na lista");
    setEmails([...emails, e]);
    setNewEmail("");
  };

  const removeEmail = (e: string) => setEmails(emails.filter((x) => x !== e));

  const handleSaveEmails = async () => {
    setSavingEmails(true);
    try {
      const res = await saveEmails({ data: { emails } });
      qc.invalidateQueries({ queryKey: ["app_config"] });
      toast.success(`Lista salva. ${res.promoted.length} usuário(s) promovido(s) imediatamente.`);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Erro ao salvar"));
    } finally {
      setSavingEmails(false);
    }
  };

  if (configPending) return <p role="status">Carregando configurações…</p>;
  if (configError)
    return (
      <p role="alert">
        Não foi possível carregar as configurações. Atualize a página para tentar novamente.
      </p>
    );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        description="Identidade do software e pessoas autorizadas a administrá-lo."
      />

      {/* Marca */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color }} />
            Marca
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 max-w-xl">
          <div>
            <Label htmlFor="master-app-name">Nome do aplicativo</Label>
            <Input
              id="master-app-name"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="master-primary-color">Cor primária padrão</Label>
            <div className="flex gap-2 items-center">
              <Input
                id="master-primary-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-16 h-10 p-1"
              />
              <Input
                aria-label="Código hexadecimal da cor primária"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="max-w-[160px] font-mono"
              />
            </div>
          </div>
          <Button
            onClick={handleSaveBrand}
            disabled={savingBrand}
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {savingBrand ? "Salvando…" : "Salvar marca"}
          </Button>
        </CardContent>
      </Card>

      {/* Super admins */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            Super admins
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Emails autorizados a acessar o painel master. Ao adicionar um email que já tem conta, o
            usuário recebe acesso automaticamente. Ao remover um e-mail e salvar, o acesso
            administrativo é revogado. Mantenha seu próprio e-mail na lista.
          </p>
          <div className="flex flex-wrap gap-2">
            {emails.length === 0 && (
              <span className="text-xs text-muted-foreground">Nenhum email cadastrado.</span>
            )}
            {emails.map((e) => (
              <Badge key={e} variant="secondary" className="gap-1 pr-1 text-xs">
                {e}
                <button
                  onClick={() => removeEmail(e)}
                  className="ml-1 rounded-full hover:bg-foreground/10 p-0.5"
                  aria-label="Remover"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <Input
              aria-label="Novo email de SuperAdmin"
              type="email"
              placeholder="novo@email.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addEmail();
                }
              }}
            />
            <Button variant="outline" onClick={addEmail}>
              <Plus className="w-4 h-4 mr-1" /> Adicionar
            </Button>
          </div>
          <Button
            onClick={handleSaveEmails}
            disabled={savingEmails}
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {savingEmails ? "Salvando…" : "Salvar lista"}
          </Button>
        </CardContent>
      </Card>

      {/* Minha senha */}
      <ChangePasswordCard
        title="Minha senha de acesso"
        description="Senha do seu acesso de superadmin. Troque aqui sempre que precisar."
      />
    </div>
  );
}

export function WhatsAppProviderSection() {
  const qc = useQueryClient();
  const getConfig = useServerFn(getWhatsAppProviderConfig);
  const saveConfig = useServerFn(saveWhatsAppProviderConfig);
  const testConfig = useServerFn(testWhatsAppProviderConfig);
  const [enabled, setEnabled] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const origin = useOrigin();
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | null>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ["whatsapp-provider-config"],
    queryFn: () => getConfig(),
  });

  useEffect(() => {
    if (!data) return;
    setEnabled(data.enabled);
    setBaseUrl(data.base_url ?? "");
    setPublicUrl(data.public_app_url || (origin.startsWith("https://") ? origin : ""));
  }, [data, origin]);

  const handleSave = async () => {
    setBusy("save");
    try {
      await saveConfig({
        data: { enabled, base_url: baseUrl, api_key: apiKey, public_app_url: publicUrl },
      });
      setApiKey("");
      await qc.invalidateQueries({ queryKey: ["whatsapp-provider-config"] });
      toast.success("Provedor do WhatsApp salvo");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Falha ao salvar"));
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    setBusy("test");
    try {
      const result = await testConfig();
      toast.success(`Conexão validada. ${result.instances} instância(s) encontrada(s).`);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "A Evolution API não respondeu"));
    } finally {
      setBusy(null);
    }
  };

  if (isPending) return <p role="status">Carregando provedor…</p>;
  if (isError)
    return (
      <p role="alert">
        Não foi possível consultar o provedor. Atualize a página antes de editar as credenciais.
      </p>
    );
  return (
    <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-black/5">
      <CardHeader className="bg-gradient-to-r from-emerald-50 via-white to-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              Central WhatsApp
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Uma credencial global do software. Cada barbearia conecta seu próprio número por QR
              Code.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border bg-white px-3 py-2">
            <span className="text-xs font-medium">Integração ativa</span>
            <Switch
              checked={enabled}
              onCheckedChange={setEnabled}
              aria-label={`${enabled ? "Desativar" : "Ativar"} integração com WhatsApp`}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5 space-y-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <Label htmlFor="evolution-base-url">URL da Evolution API</Label>
              <Input
                id="evolution-base-url"
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder="https://evolution.seudominio.com"
                autoComplete="url"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Sem barra no final. Exemplo: https://api.suaempresa.com
              </p>
            </div>
            <div>
              <Label htmlFor="evolution-api-key">Chave global da API</Label>
              <Input
                id="evolution-api-key"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={
                  data?.has_api_key
                    ? `Chave salva (${data.api_key_hint}) — deixe vazio para manter`
                    : "Cole a API key"
                }
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Fica protegida no servidor e nunca aparece para o assinante.
              </p>
            </div>
            <div>
              <Label htmlFor="software-public-url">Endereço público do seu software</Label>
              <Input
                id="software-public-url"
                type="url"
                value={publicUrl}
                onChange={(event) => setPublicUrl(event.target.value)}
                placeholder="https://seusistema.lovable.app"
                autoComplete="url"
              />
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Use o domínio da sua cópia publicada. É por ele que chegam as mensagens e
                confirmações. Ao trocar de domínio, salve aqui e gere novamente a conexão de cada
                número para atualizar o recebimento.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleSave}
                disabled={busy !== null}
                className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
              >
                {busy === "save" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Salvar
                integração
              </Button>
              <Button
                variant="outline"
                onClick={handleTest}
                disabled={!data?.enabled || busy !== null}
              >
                {busy === "test" ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Server className="w-4 h-4 mr-2" />
                )}{" "}
                Testar conexão
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border bg-muted/20 p-4 space-y-3">
            <p className="font-semibold text-sm">Como entregar ao assinante</p>
            {[
              "Você instala a Evolution API e coloca URL + chave aqui uma única vez.",
              "A barbearia abre WhatsApp no painel e lê o QR Code do próprio número.",
              "O sistema registra envio, entrega, leitura e falha das automações.",
            ].map((text, index) => (
              <div key={text} className="flex gap-3 text-sm">
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-xs font-bold">
                  {index + 1}
                </span>
                <span>{text}</span>
              </div>
            ))}
            <div className="pt-2 border-t text-xs text-muted-foreground flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />A estrutura já separa
              cada empresa. API oficial da Meta poderá usar o mesmo painel como provedor adicional.
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function WhatsAppAiProviderSection() {
  const qc = useQueryClient();
  const getConfig = useServerFn(getWhatsAppAiProviderConfig);
  const saveConfig = useServerFn(saveWhatsAppAiProviderConfig);
  const testConfig = useServerFn(testWhatsAppAiProviderConfig);
  const [enabled, setEnabled] = useState(false);
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("gpt-4.1-mini");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | null>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ["whatsapp-ai-provider-config"],
    queryFn: () => getConfig(),
  });

  useEffect(() => {
    if (!data) return;
    setEnabled(data.enabled);
    setBaseUrl(data.base_url || "https://api.openai.com/v1");
    setModel(data.model || "gpt-4.1-mini");
  }, [data]);

  const handleSave = async () => {
    setBusy("save");
    try {
      await saveConfig({ data: { enabled, base_url: baseUrl, model, api_key: apiKey } });
      setApiKey("");
      await qc.invalidateQueries({ queryKey: ["whatsapp-ai-provider-config"] });
      toast.success("Provedor de IA salvo");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Falha ao salvar a IA"));
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    setBusy("test");
    try {
      await testConfig();
      toast.success("IA respondeu corretamente");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "O provedor de IA não respondeu"));
    } finally {
      setBusy(null);
    }
  };

  if (isPending) return <p role="status">Carregando provedor…</p>;
  if (isError)
    return (
      <p role="alert">
        Não foi possível consultar o provedor. Atualize a página antes de editar as credenciais.
      </p>
    );
  return (
    <Card className="overflow-hidden border border-border shadow-xs">
      <CardHeader className="bg-brand-light/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-brand" />
              IA para agendamento no WhatsApp
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              A chave é configurada uma vez pelo dono do software. Cada barbearia personaliza o
              próprio atendente sem enxergar a credencial.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border bg-white px-3 py-2">
            <span className="text-xs font-medium">IA global ativa</span>
            <Switch
              checked={enabled}
              onCheckedChange={setEnabled}
              aria-label={`${enabled ? "Desativar" : "Ativar"} provedor de IA`}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5">
        <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ai-base-url">URL compatível com OpenAI</Label>
                <Input
                  id="ai-base-url"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="https://api.openai.com/v1"
                  autoComplete="url"
                />
              </div>
              <div>
                <Label htmlFor="ai-model">Modelo</Label>
                <Input
                  id="ai-model"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="gpt-4.1-mini"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ai-api-key">Chave do provedor</Label>
              <Input
                id="ai-api-key"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={
                  data?.has_api_key
                    ? `Chave salva (${data.api_key_hint}) — deixe vazio para manter`
                    : "Cole a chave da API"
                }
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground mt-1">
                A chave fica protegida no servidor e nunca é enviada ao navegador da barbearia.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleSave}
                disabled={busy !== null}
                className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
              >
                {busy === "save" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Salvar IA
              </Button>
              <Button
                variant="outline"
                onClick={handleTest}
                disabled={!data?.enabled || !data?.has_api_key || busy !== null}
              >
                {busy === "test" ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Bot className="w-4 h-4 mr-2" />
                )}
                Testar resposta
              </Button>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-brand-light/50 p-4 space-y-3">
            <p className="font-semibold text-sm">O que essa IA poderá fazer</p>
            {[
              "Ler serviços, valores, duração e profissionais cadastrados.",
              "Consultar os horários realmente livres da agenda interna.",
              "Criar o agendamento e disparar a confirmação no mesmo WhatsApp.",
              "Transferir a conversa para uma pessoa quando o cliente pedir.",
            ].map((text) => (
              <div key={text} className="flex gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>{text}</span>
              </div>
            ))}
            <p className="border-t pt-3 text-xs text-muted-foreground">
              Primeiro salve e teste o provedor. Depois cada assinante ativa a IA em WhatsApp ›
              Atendente IA.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function WebhooksSection() {
  const qc = useQueryClient();
  const getInfo = useServerFn(getBillingWebhookInfo);
  const regen = useServerFn(regenerateWebhookToken);
  const listEvents = useServerFn(listBillingEvents);

  const { data: info } = useQuery({
    queryKey: ["billing-webhook-info"],
    queryFn: () => getInfo(),
  });
  const { data: ev } = useQuery({
    queryKey: ["billing-events"],
    queryFn: () => listEvents(),
    refetchInterval: 10000,
  });

  const origin = useOrigin();
  const baseUrl = info?.baseUrl?.trim() ? info.baseUrl : origin;
  const recentEvents = (ev?.events ?? []) as unknown as BillingEvent[];
  const processedEvents = recentEvents.filter((event) => event.processed).length;
  const failedEvents = recentEvents.filter((event) => !event.processed).length;
  const providers: {
    key: BillingProvider;
    label: string;
  }[] = [
    { key: "kiwify", label: "Kiwify" },
    { key: "cakto", label: "Cakto" },
    { key: "perfectpay", label: "Perfectpay" },
    { key: "hotmart", label: "Hotmart" },
    { key: "kirvano", label: "Kirvano" },
  ];

  const buildUrl = (provider: string, token: string) =>
    `${baseUrl}/api/public/billing/webhook?provider=${provider}&token=${token}`;

  const copy = (s: string) => {
    navigator.clipboard.writeText(s);
    toast.success("URL copiada");
  };

  const handleRegen = async (provider: BillingProvider) => {
    try {
      await regen({ data: { provider } });
      qc.invalidateQueries({ queryKey: ["billing-webhook-info"] });
      toast.success("Token regenerado");
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Não foi possível regenerar o token"));
    }
  };

  return (
    <>
      <Card className="overflow-hidden border-0 shadow-sm ring-1 ring-black/5">
        <CardHeader className="bg-gradient-to-r from-indigo-50 via-white to-white">
          <CardTitle className="flex items-center gap-2">
            <Webhook className="w-5 h-5 text-indigo-600" />
            Webhooks de cobrança
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 p-5">
          <div className="grid gap-3 md:grid-cols-3">
            {[
              [
                "1",
                "Escolha o checkout",
                "Abra a área de webhooks do provedor usado na sua oferta.",
              ],
              [
                "2",
                "Copie a URL",
                "Use a URL do mesmo provedor e habilite eventos de compra e cancelamento.",
              ],
              [
                "3",
                "Faça uma compra teste",
                "O evento deve aparecer como Processado na lista abaixo.",
              ],
            ].map(([step, title, text]) => (
              <div key={step} className="rounded-2xl border bg-muted/20 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                    {step}
                  </span>
                  <p className="text-sm font-semibold">{title}</p>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>

          {!info?.baseUrl?.trim() && origin.includes("localhost") && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Defina a URL pública do aplicativo antes de copiar webhooks. Endereços locais não
              recebem eventos do checkout.
            </div>
          )}

          {providers.map((p) => {
            const token = info?.tokens?.[p.key] ?? "";
            const url = buildUrl(p.key, token);
            return (
              <div
                key={p.key}
                className="space-y-3 rounded-2xl border p-4 transition-colors hover:border-indigo-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{p.label}</span>
                    <Badge
                      variant="secondary"
                      className={
                        token ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                      }
                    >
                      {token ? "URL pronta" : "Gerando URL"}
                    </Badge>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handleRegen(p.key)}>
                    Regenerar token
                  </Button>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    readOnly
                    value={url}
                    aria-label={`URL do webhook ${p.label}`}
                    className="font-mono text-xs"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copy(url)}
                    className="shrink-0"
                    disabled={!token}
                  >
                    <Copy className="mr-2 h-3.5 w-3.5" /> Copiar URL
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Guarde o token em segredo. Regenerar invalida imediatamente a URL anterior.
                </p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm ring-1 ring-black/5">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-slate-600" />
              Últimos eventos recebidos
            </CardTitle>
            <div className="flex gap-2 text-xs">
              <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">
                {processedEvents} processado(s)
              </Badge>
              {failedEvents > 0 && (
                <Badge variant="secondary" className="bg-red-50 text-red-700">
                  {failedEvents} com erro
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs">
              <thead className="bg-muted/40">
                <tr className="text-left">
                  <th className="px-2 py-1.5">Quando</th>
                  <th className="px-2 py-1.5">Provider</th>
                  <th className="px-2 py-1.5">Evento</th>
                  <th className="px-2 py-1.5">Email</th>
                  <th className="px-2 py-1.5">Empresa</th>
                  <th className="px-2 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentEvents.map((e) => (
                  <tr key={e.id} className="border-t">
                    <td className="px-2 py-1.5">
                      {new Date(e.created_at).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-2 py-1.5">{e.provider}</td>
                    <td className="px-2 py-1.5">{e.event_type ?? "—"}</td>
                    <td className="px-2 py-1.5">{e.buyer_email ?? "—"}</td>
                    <td className="px-2 py-1.5 font-mono text-[10px]">
                      {e.matched_company_id ?? "—"}
                    </td>
                    <td className="px-2 py-1.5">
                      {e.processed ? (
                        <span className="font-medium text-emerald-700">Processado</span>
                      ) : (
                        <span className="font-medium text-red-700" title={e.error ?? ""}>
                          Erro
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {recentEvents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-muted-foreground py-8">
                      Nenhum evento ainda. Faça uma compra teste depois de configurar seu checkout.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
