import { companyRegion } from "@/lib/company-region";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyAccount } from "@/lib/users.functions";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader } from "@/components/page-header";
import { BookingLinkCard } from "@/components/booking-link-card";
import { BrandLogoUpload } from "@/components/brand-logo-upload";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatBRL } from "@/lib/format";
import { CalendarClock, ExternalLink, Users } from "lucide-react";
import { ChangePasswordCard } from "@/components/change-password-card";
import { CompanyCurrencySettings } from "@/components/company-currency-settings";
import {
  BOOKING_DAY_KEYS,
  type BookingDayHours,
  type BookingDayKey,
  type BookingSettings,
  normalizeBusinessHours,
  readBookingSettings,
  serializeBusinessHours,
} from "@/lib/booking-hours";

const TAB_VALUES = [
  "empresa",
  "agenda",
  "equipe",
  "aparencia",
  "fidelidade",
  "cobranca",
  "conta",
] as const;
type ConfigTab = (typeof TAB_VALUES)[number];

export const Route = createFileRoute("/app/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações da barbearia | KORTZO" },
    { name: "description", content: "Configure sua barbearia, moeda, agenda e conta na KORTZO." },
    { property: "og:title", content: "Configurações da barbearia | KORTZO" },
    { property: "og:description", content: "Preferências da barbearia e da sua conta KORTZO." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { tab?: ConfigTab } => {
    const tab = TAB_VALUES.includes(search.tab as ConfigTab) ? (search.tab as ConfigTab) : undefined;
    return tab ? { tab } : {};
  },
  component: ConfigPage,
});

function ConfigPage() {
  const { data: company } = useCurrentCompany();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const [active, setActive] = useState<ConfigTab>(tab ?? "empresa");

  useEffect(() => {
    if (tab) setActive(tab);
  }, [tab]);

  const changeTab = (value: string) => {
    const next = TAB_VALUES.includes(value as ConfigTab) ? (value as ConfigTab) : "empresa";
    setActive(next);
    navigate({ to: "/app/configuracoes", search: { tab: next }, replace: true });
  };

  return (
    <div>
      <PageHeader title="Configurações" />
      <BookingLinkCard className="mb-6" />
      <Tabs value={active} onValueChange={changeTab}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="empresa">Empresa</TabsTrigger>
          <TabsTrigger value="agenda">Agenda online</TabsTrigger>
          <TabsTrigger value="equipe">Equipe</TabsTrigger>
          <TabsTrigger value="aparencia">Aparência</TabsTrigger>
          <TabsTrigger value="fidelidade">Fidelidade</TabsTrigger>
          <TabsTrigger value="cobranca">Cobrança</TabsTrigger>
          <TabsTrigger value="conta">Conta</TabsTrigger>
        </TabsList>

        <TabsContent value="empresa">
          <EmpresaTab />
        </TabsContent>
        <TabsContent value="agenda">
          <AgendaOnlineTab />
        </TabsContent>
        <TabsContent value="equipe">
          <EquipeTab cid={company?.id} />
        </TabsContent>
        <TabsContent value="aparencia">
          <AparenciaTab />
        </TabsContent>
        <TabsContent value="fidelidade">
          <FidelidadeTab />
        </TabsContent>
        <TabsContent value="cobranca">
          <CobrancaTab />
        </TabsContent>
        <TabsContent value="conta">
          <ContaTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ContaTab() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const deleteAccountFn = useServerFn(deleteMyAccount);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      toast.error("Digite exatamente o seu e-mail para confirmar.");
      return;
    }
    if (
      !confirm(
        "Tem certeza? Sua conta será encerrada permanentemente, a assinatura será cancelada e os dados pessoais serão removidos/anonimizados.",
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      await deleteAccountFn({ data: { confirmEmail: confirmEmail.trim() } });
      toast.success("Sua conta foi encerrada com sucesso.");
      await signOut();
      navigate({ to: "/" });
    } catch (err: any) {
      toast.error(err?.message ?? "Não foi possível encerrar a conta.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mt-4 space-y-4 max-w-2xl">
      <Card>
        <CardContent className="p-6 space-y-1">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Conta logada</p>
          <p className="font-semibold">{user?.email ?? "—"}</p>
          <p className="text-xs text-muted-foreground">
            Esta é a senha de acesso ao painel. Quem esquece pode redefinir pelo link
            "Esqueci minha senha" na tela de entrada.
          </p>
          <p className="text-xs text-muted-foreground pt-2">
            Consulte nossos{" "}
            <Link to="/termos" target="_blank" className="underline text-foreground">
              Termos de Uso
            </Link>{" "}
            e{" "}
            <Link to="/privacidade" target="_blank" className="underline text-foreground">
              Política de Privacidade (LGPD/RGPD)
            </Link>
            .
          </p>
        </CardContent>
      </Card>
      <ChangePasswordCard />
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base text-destructive">
            Encerrar conta e excluir dados (LGPD / RGPD)
          </CardTitle>
          <CardDescription>
            Esta ação cancela eventual assinatura ativa na Stripe, anonimiza os dados pessoais da
            barbearia (se você for o único proprietário) e exclui definitivamente seu acesso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDeleteAccount} className="space-y-3">
            <div>
              <Label htmlFor="delete-confirm-email">
                Digite seu e-mail ({user?.email ?? ""}) para confirmar
              </Label>
              <Input
                id="delete-confirm-email"
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={user?.email ?? "seu@email.com"}
                required
              />
            </div>
            <Button
              type="submit"
              variant="destructive"
              disabled={
                deleting ||
                !user?.email ||
                confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()
              }
            >
              {deleting ? "Encerrando conta..." : "Encerrar minha conta permanentemente"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

const BOOKING_DAY_LABELS: Record<BookingDayKey, string> = {
  dom: "Domingo",
  seg: "Segunda-feira",
  ter: "Terça-feira",
  qua: "Quarta-feira",
  qui: "Quinta-feira",
  sex: "Sexta-feira",
  sab: "Sábado",
};

function AgendaOnlineTab() {
  const { data: company } = useCurrentCompany();
  const qc = useQueryClient();
  const [hours, setHours] = useState<Record<BookingDayKey, BookingDayHours>>(() =>
    normalizeBusinessHours(null),
  );
  const [settings, setSettings] = useState<BookingSettings>(() => readBookingSettings(null));

  useEffect(() => {
    if (!company) return;
    setHours(normalizeBusinessHours(company.business_hours));
    setSettings(readBookingSettings(company.business_hours));
  }, [company]);

  const save = useMutation({
    mutationFn: async () => {
      if (!company?.id) throw new Error("Sem empresa");
      const businessHours = serializeBusinessHours(company.business_hours, hours, settings);
      const { error } = await supabase
        .from("company")
        .update({ business_hours: businessHours })
        .eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["current-company"] });
      toast.success("Regras da agenda online atualizadas");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const patchDay = (key: BookingDayKey, patch: Partial<BookingDayHours>) => {
    setHours((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));
  };

  return (
    <div className="mt-4 grid xl:grid-cols-[1.3fr_0.7fr] gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarClock className="w-4 h-4" /> Horários de atendimento
          </CardTitle>
          <CardDescription>
            Estes horários alimentam o link público e impedem o cliente de escolher períodos
            fechados.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {BOOKING_DAY_KEYS.map((key) => {
            const day = hours[key];
            return (
              <div
                key={key}
                className="grid grid-cols-[1fr_auto] sm:grid-cols-[150px_110px_1fr_1fr] gap-3 items-center rounded-lg border p-3"
              >
                <span className="text-sm font-medium">{BOOKING_DAY_LABELS[key]}</span>
                <div className="flex items-center gap-2 justify-end sm:justify-start">
                  <Switch
                    checked={day.enabled}
                    onCheckedChange={(enabled) => patchDay(key, { enabled })}
                  />
                  <span className="text-xs text-muted-foreground">
                    {day.enabled ? "Aberto" : "Fechado"}
                  </span>
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Abre</Label>
                  <Input
                    type="time"
                    value={day.from}
                    disabled={!day.enabled}
                    onChange={(event) => patchDay(key, { from: event.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Fecha</Label>
                  <Input
                    type="time"
                    value={day.to}
                    disabled={!day.enabled}
                    onChange={(event) => patchDay(key, { to: event.target.value })}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-base">Regras do agendamento</CardTitle>
          <CardDescription>Controle como os horários aparecem para o cliente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Intervalo da grade</Label>
            <select
              value={settings.slotIntervalMinutes}
              onChange={(event) =>
                setSettings({ ...settings, slotIntervalMinutes: Number(event.target.value) })
              }
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {[10, 15, 20, 30, 45, 60].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutos
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>Antecedência mínima</Label>
            <select
              value={settings.minAdvanceMinutes}
              onChange={(event) =>
                setSettings({ ...settings, minAdvanceMinutes: Number(event.target.value) })
              }
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value={0}>Sem antecedência</option>
              <option value={30}>30 minutos</option>
              <option value={60}>1 hora</option>
              <option value={120}>2 horas</option>
              <option value={240}>4 horas</option>
              <option value={1440}>1 dia</option>
            </select>
          </div>

          <div>
            <Label>Agenda aberta para</Label>
            <select
              value={settings.bookingWindowDays}
              onChange={(event) =>
                setSettings({ ...settings, bookingWindowDays: Number(event.target.value) })
              }
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {[7, 14, 30, 60, 90].map((days) => (
                <option key={days} value={days}>
                  {days} dias
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            Um serviço só aparece quando cabe inteiro antes do fechamento. Horários passados e fora
            da antecedência mínima são ocultados automaticamente.
          </div>

          <Button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {save.isPending ? "Salvando..." : "Salvar regras da agenda"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function EmpresaTab() {
  const { data: company } = useCurrentCompany();
  const region = companyRegion(company?.currency);
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: "",
    nome_fantasia: "",
    telefone_comercial: "",
    whatsapp: "",
    slug: "",
    email_contato: "",
  });

  useEffect(() => {
    if (company)
      setForm({
        name: company.name ?? "",
        nome_fantasia: company.nome_fantasia ?? "",
        telefone_comercial: company.telefone_comercial ?? "",
        whatsapp: company.whatsapp ?? "",
        slug: company.slug ?? "",
        email_contato: (company as any).email_contato ?? "",
      });
  }, [company]);

  const save = useMutation({
    mutationFn: async () => {
      if (!company?.id) throw new Error("Sem empresa");
      const { error } = await supabase.from("company").update(form).eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["current-company"] });
      toast.success("Salvo");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card className="mt-4">
      <CardContent className="p-6 space-y-3 max-w-2xl">
        <div>
          <Label>Razão social</Label>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <Label>Nome fantasia</Label>
          <Input
            value={form.nome_fantasia}
            onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Email contato</Label>
            <Input
              type="email"
              value={form.email_contato}
              onChange={(e) => setForm({ ...form, email_contato: e.target.value })}
            />
          </div>
          <div>
            <Label>Telefone</Label>
            <Input
              placeholder={region.phonePlaceholder}
              value={form.telefone_comercial}
              onChange={(e) => setForm({ ...form, telefone_comercial: region.formatPhone(e.target.value) })}
            />
          </div>
        </div>
        <div>
          <Label>WhatsApp</Label>
          <Input
            placeholder={region.phonePlaceholder}
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: region.formatPhone(e.target.value) })}
          />
        </div>
        <div>
          <Label>Slug público</Label>
          <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          {form.slug && (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" />
              <Link
                to="/agendar/$slug"
                params={{ slug: form.slug }}
                className="text-[var(--brand)] hover:underline"
              >
                /agendar/{form.slug}
              </Link>
            </p>
          )}
        </div>
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
        >
          Salvar
        </Button>
        <CompanyCurrencySettings />
      </CardContent>
    </Card>
  );
}

function EquipeTab({ cid }: { cid?: string }) {
  const { data = [] } = useQuery({
    queryKey: ["team-config", cid],
    enabled: !!cid,
    queryFn: async () =>
      (await supabase.from("company_user").select("*").eq("company_id", cid!).order("created_at"))
        .data ?? [],
  });
  return (
    <Card className="mt-4">
      <CardContent className="p-6 space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <p className="font-semibold">Equipe</p>
            <p className="text-xs text-muted-foreground">
              Gerencie convites e papéis em /app/Equipe
            </p>
          </div>
          <Link to="/app/equipe">
            <Button variant="outline" size="sm">
              <Users className="w-3.5 h-3.5 mr-1" /> Abrir Equipe
            </Button>
          </Link>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data as any[]).length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-sm text-muted-foreground text-center">
                  Sem membros cadastrados.
                </TableCell>
              </TableRow>
            )}
            {(data as any[]).map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.nome || "—"}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>
                  <Badge variant="outline">{u.role}</Badge>
                </TableCell>
                <TableCell>
                  {u.convite_aceito || u.user_id ? (
                    <Badge className="bg-emerald-100 text-emerald-700">Ativo</Badge>
                  ) : (
                    <Badge variant="secondary">Pendente</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function AparenciaTab() {
  const { data: company } = useCurrentCompany();
  const qc = useQueryClient();
  const [color, setColor] = useState("#1B3A4B");
  const [logo, setLogo] = useState("");

  useEffect(() => {
    if (company) {
      setColor(company.primary_color ?? "#1B3A4B");
      setLogo(company.logo_url ?? "");
    }
  }, [company]);

  const save = useMutation({
    mutationFn: async () => {
      if (!company?.id) throw new Error("Sem empresa");
      const { error } = await supabase
        .from("company")
        .update({ primary_color: color, logo_url: logo || null })
        .eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["current-company"] });
      toast.success("Aparência atualizada");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card className="mt-4">
      <CardContent className="p-6 space-y-4 max-w-2xl">
        <div>
          <Label>Cor primária</Label>
          <div className="flex gap-2 items-center mt-1">
            <Input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-16 h-10 p-1"
            />
            <Input value={color} onChange={(e) => setColor(e.target.value)} className="font-mono" />
          </div>
        </div>
        <BrandLogoUpload companyId={company?.id} value={logo} onChange={setLogo} />
        <div className="p-4 rounded-md border" style={{ backgroundColor: color, color: "#fff" }}>
          <p className="font-semibold">Preview header</p>
          <p className="text-xs opacity-80">Assim ficará a página pública de agendamento.</p>
        </div>
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
        >
          Salvar aparência
        </Button>
      </CardContent>
    </Card>
  );
}

function CobrancaTab() {
  const { data: company } = useCurrentCompany();
  const { user, isSuperAdmin } = useAuth();
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <CardContent className="p-6 space-y-3 max-w-2xl">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-muted-foreground text-xs">Plano</Label>
              <p className="text-lg font-semibold capitalize">{company?.plano ?? "—"}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Status</Label>
              <p>
                <Badge variant="outline">{company?.status_cobranca}</Badge>
              </p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Ciclo</Label>
              <p>{company?.ciclo}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Valor mensal</Label>
              <p>R$ {Number(company?.valor_mensal ?? 0).toFixed(2)}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Trial até</Label>
              <p>{company?.trial_ate ? format(parseISO(company.trial_ate), "dd/MM/yyyy") : "—"}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Próximo vencimento</Label>
              <p>
                {company?.proximo_vencimento
                  ? format(parseISO(company.proximo_vencimento), "dd/MM/yyyy")
                  : "—"}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground pt-3">
            Conta logada: {user?.email}{" "}
            {isSuperAdmin && <Badge className="ml-2 bg-red-100 text-red-700">super admin</Badge>}
          </p>
        </CardContent>
      </Card>
      {company?.id && <InvoicesList companyId={company.id} />}
    </div>
  );
}

function InvoicesList({ companyId }: { companyId: string }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["invoices", companyId],
    queryFn: async () =>
      (
        await supabase
          .from("invoice_simulated")
          .select("*")
          .eq("company_id", companyId)
          .order("reference_month", { ascending: false })
          .limit(12)
      ).data ?? [],
  });

  return (
    <Card>
      <CardContent className="p-6">
        <h3 className="font-semibold mb-3">Últimas 12 faturas</h3>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma fatura emitida ainda.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mês de referência</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Pago em</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data as any[]).map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="capitalize">
                    {format(parseISO(inv.reference_month), "MMMM 'de' yyyy", { locale: ptBR })}
                  </TableCell>
                  <TableCell>{format(parseISO(inv.due_date), "dd/MM/yyyy")}</TableCell>
                  <TableCell>{formatBRL(inv.amount)}</TableCell>
                  <TableCell>
                    <InvoiceStatus status={inv.status} />
                  </TableCell>
                  <TableCell>
                    {inv.paid_at ? format(parseISO(inv.paid_at), "dd/MM/yyyy") : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function InvoiceStatus({ status }: { status: string }) {
  const map: Record<string, string> = {
    pago: "bg-emerald-100 text-emerald-700",
    pendente: "bg-amber-100 text-amber-700",
    vencido: "bg-red-100 text-red-700",
    cancelado: "bg-muted text-muted-foreground",
  };
  return (
    <Badge className={`${map[status] ?? "bg-muted"} hover:${map[status] ?? "bg-muted"}`}>
      {status}
    </Badge>
  );
}

function FidelidadeTab() {
  const { data: company } = useCurrentCompany();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    fidelidade_ativa: false,
    fidelidade_meta: 10,
    fidelidade_premio: "",
  });

  useEffect(() => {
    if (company) {
      setForm({
        fidelidade_ativa: Boolean((company as any).fidelidade_ativa),
        fidelidade_meta: Number((company as any).fidelidade_meta ?? 10),
        fidelidade_premio: String((company as any).fidelidade_premio ?? ""),
      });
    }
  }, [company]);

  const save = useMutation({
    mutationFn: async () => {
      if (!company?.id) throw new Error("Sem empresa");
      const { error } = await supabase
        .from("company")
        .update({
          fidelidade_ativa: form.fidelidade_ativa,
          fidelidade_meta: Math.max(1, form.fidelidade_meta || 1),
          fidelidade_premio: form.fidelidade_premio || null,
        } as any)
        .eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["current-company"] });
      toast.success("Salvo");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardContent className="p-6 space-y-4 max-w-xl">
        <div>
          <h3 className="font-semibold">Programa de fidelidade</h3>
          <p className="text-sm text-muted-foreground">
            Premiamos o cliente a cada N atendimentos concluídos.
          </p>
        </div>
        <div className="flex items-center justify-between border rounded-md p-3">
          <div>
            <p className="font-medium text-sm">Ativar fidelidade</p>
            <p className="text-xs text-muted-foreground">
              O contador só sobe quando uma comanda é fechada.
            </p>
          </div>
          <input
            type="checkbox"
            className="w-5 h-5 accent-[var(--brand)]"
            checked={form.fidelidade_ativa}
            onChange={(e) => setForm({ ...form, fidelidade_ativa: e.target.checked })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Meta (atendimentos)</Label>
            <Input
              type="number"
              min={1}
              value={form.fidelidade_meta}
              onChange={(e) => setForm({ ...form, fidelidade_meta: parseInt(e.target.value) || 1 })}
            />
          </div>
          <div>
            <Label>Prêmio</Label>
            <Input
              value={form.fidelidade_premio}
              placeholder="Ex: 1 corte grátis"
              onChange={(e) => setForm({ ...form, fidelidade_premio: e.target.value })}
            />
          </div>
        </div>
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
        >
          Salvar
        </Button>
      </CardContent>
    </Card>
  );
}
