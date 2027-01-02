import { combineServices, professionalSupportsServices } from "@/lib/service-bundle";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { dynamicSupabase } from "@/integrations/supabase/dynamic-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  generateBookingSlots,
  getBookingDayKey,
  normalizeBusinessHours,
  readBookingSettings,
  resolveProfessionalBusinessHours,
} from "@/lib/booking-hours";

import { Scissors, Clock, CheckCircle2 } from "lucide-react";
import { format, addDays, startOfDay, addMinutes } from "date-fns";
import { ptBR } from "date-fns/locale";
import { companyRegion } from "@/lib/company-region";
import { formatMoney, resolveCurrency } from "@/lib/currency";

export const Route = createFileRoute("/agendar/$slug")({
  head: () => ({ meta: [
    { title: "Agendamento online | KORTZO" },
    { name: "description", content: "Escolha serviços e reserve seu atendimento na barbearia com a KORTZO." },
    { property: "og:title", content: "Agendamento online | KORTZO" },
    { property: "og:description", content: "Reserve seu próximo atendimento na barbearia." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AgendarPage,
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center bg-[var(--surface)] text-center px-4">
      <div>
        <h1 className="text-2xl font-semibold">Barbearia não encontrada</h1>
        <p className="text-muted-foreground mt-2">O link parece estar incorreto.</p>
      </div>
    </div>
  ),
});

type BusySlot = { starts_at: string; ends_at: string };

function AgendarPage() {
  const { slug } = Route.useParams();

  const companyQuery = useQuery({
    queryKey: ["public-company", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company")
        .select("id,name,nome_fantasia,logo_url,primary_color,whatsapp,endereco,business_hours,currency")
        .eq("slug", slug)
        .maybeSingle();
      if (error) {
        console.error("[agendar] company error", error);
        throw error;
      }
      return data;
    },
    retry: false,
  });

  const company = companyQuery.data;
  const region = companyRegion(company?.currency);
  const formatBRL = (value: number) => formatMoney(value, resolveCurrency(company?.currency));

  const servicesQuery = useQuery({
    queryKey: ["public-services", company?.id],
    enabled: !!company?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service")
        .select("id,name,price,duration_minutes,category_id")
        .eq("company_id", company!.id)
        .eq("active", true)
        .order("name");
      if (error) {
        console.error("[agendar] services error", error);
        throw error;
      }
      return data ?? [];
    },
    retry: false,
  });

  const proQuery = useQuery({
    queryKey: ["public-pros", company?.id],
    enabled: !!company?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("professional")
        .select("id,name,specialty,photo_url,work_schedule")
        .eq("company_id", company!.id)
        .eq("active", true)
        .order("name");
      if (error) {
        console.error("[agendar] pros error", error);
        throw error;
      }
      return data ?? [];
    },
    retry: false,
  });

  const professionalServiceQuery = useQuery({
    queryKey: ["public-professional-services", company?.id, proQuery.data?.map((p) => p.id)],
    enabled: !!company?.id && proQuery.isSuccess,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("professional_service")
        .select("professional_id,service_id")
        .in(
          "professional_id",
          (proQuery.data ?? []).map((p) => p.id),
        );
      if (error) {
        console.error("[agendar] professional services error", error);
        throw error;
      }
      return data ?? [];
    },
    retry: false,
  });

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [proId, setProId] = useState<string>("");
  const [date, setDate] = useState<Date>(startOfDay(new Date()));
  const [time, setTime] = useState<string>("");
  const [nome, setNome] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<string | null>(null);

  const service = useMemo(
    () => combineServices(servicesQuery.data ?? [], serviceIds),
    [servicesQuery.data, serviceIds],
  );
  const pro = useMemo(() => proQuery.data?.find((p) => p.id === proId), [proQuery.data, proId]);
  const eligibleProfessionals = useMemo(
    () =>
      professionalServiceQuery.isSuccess
        ? (proQuery.data ?? []).filter((p) =>
            professionalSupportsServices(p.id, serviceIds, professionalServiceQuery.data ?? []),
          )
        : [],
    [proQuery.data, professionalServiceQuery.data, professionalServiceQuery.isSuccess, serviceIds],
  );

  const bookingSettings = useMemo(
    () => readBookingSettings(company?.business_hours),
    [company?.business_hours],
  );
  const normalizedHours = useMemo(
    () =>
      normalizeBusinessHours(
        resolveProfessionalBusinessHours(company?.business_hours, pro?.work_schedule),
      ),
    [company?.business_hours, pro?.work_schedule],
  );

  const professionalBusinessHours = useMemo(
    () => resolveProfessionalBusinessHours(company?.business_hours, pro?.work_schedule),
    [company?.business_hours, pro?.work_schedule],
  );

  const slots = useMemo(() => {
    return generateBookingSlots({
      date,
      businessHours: professionalBusinessHours,
      serviceDurationMinutes: service?.duration_minutes ?? 30,
    });
  }, [date, professionalBusinessHours, service?.duration_minutes]);

  const days = useMemo(
    () =>
      Array.from({ length: bookingSettings.bookingWindowDays }, (_, i) =>
        addDays(startOfDay(new Date()), i),
      ).filter((day) => normalizedHours[getBookingDayKey(day)].enabled),
    [bookingSettings.bookingWindowDays, normalizedHours],
  );

  // Agendamentos existentes para profissional + dia => slots indisponíveis

  // Horários ocupados via RPC (sem PII)
  const busyQuery = useQuery({
    queryKey: ["busy", company?.id, proId, format(date, "yyyy-MM-dd")],
    enabled: !!company?.id && !!proId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_busy_slots", {
        _company_id: company!.id,
        _professional_id: proId,
        _date: format(date, "yyyy-MM-dd"),
      });
      if (error) throw error;
      return (data ?? []) as Array<{ starts_at: string; ends_at: string }>;
    },
    retry: false,
  });

  const unavailable = useMemo(() => {
    const set = new Set<string>();
    const list = busyQuery.data ?? [];
    const dur = service?.duration_minutes ?? 30;
    for (const t of slots) {
      const slotStart = new Date(`${format(date, "yyyy-MM-dd")}T${t}:00-03:00`).getTime();
      const slotEnd = slotStart + dur * 60_000;
      for (const b of list) {
        const bStart = new Date(b.starts_at).getTime();
        const bEnd = new Date(b.ends_at).getTime();
        if (slotStart < bEnd && bStart < slotEnd) {
          set.add(t);
          break;
        }
      }
    }
    return set;
  }, [busyQuery.data, slots, date, service?.duration_minutes]);

  // NÃO usar throw notFound() dentro de useEffect — derruba a árvore inteira.
  const companyMissing = companyQuery.isFetched && !company;

  const submit = async () => {
    if (!company || !service || !pro || !time) return;
    if (!nome.trim()) {
      toast.error("Informe seu nome");
      return;
    }
    if (!region.validPhone(phone)) {
      toast.error("Informe um telefone válido para o país da barbearia");
      return;
    }
    if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      toast.error("Informe um e-mail válido");
      return;
    }
    if (!acceptedPrivacy) {
      toast.error("Aceite a Política de Privacidade para concluir o agendamento.");
      return;
    }
    const currentSlots = generateBookingSlots({
      date,
      businessHours: resolveProfessionalBusinessHours(company.business_hours, pro.work_schedule),
      serviceDurationMinutes: service.duration_minutes,
    });
    if (!currentSlots.includes(time)) {
      setTime("");
      setStep(4);
      toast.error("Esse horário não está mais disponível. Escolha outro.");
      return;
    }
    setSubmitting(true);
    try {
      const scheduledAt = new Date(`${format(date, "yyyy-MM-dd")}T${time}:00-03:00`);
      const endAt = addMinutes(scheduledAt, service.duration_minutes);

      // Checagem prévia de conflito via RPC (sem PII) — UX rápida
      try {
        const { data: clash, error: clashErr } = await supabase.rpc("get_busy_slots", {
          _company_id: company.id,
          _professional_id: pro.id,
          _date: format(date, "yyyy-MM-dd"),
        });
        if (clashErr) {
          console.error("[agendar] conflict check error", clashErr);
        } else {
          const hasConflict = ((clash ?? []) as BusySlot[]).some((a) => {
            const bStart = new Date(a.starts_at).getTime();
            const bEnd = new Date(a.ends_at).getTime();
            return scheduledAt.getTime() < bEnd && bStart < endAt.getTime();
          });
          if (hasConflict) {
            setSubmitting(false);
            busyQuery.refetch();
            toast.error("Esse horário acabou de ser reservado, escolha outro");
            return;
          }
        }
      } catch (e) {
        console.error("[agendar] conflict check exception", e);
      }

      // Reserva atômica via RPC: cliente e horário são gravados juntos sem
      // liberar leitura anônima das tabelas protegidas.
      const { data: appointmentResult, error: aErr } = await dynamicSupabase.rpc(
        "create_public_booking_bundle",
        {
          _company_id: company.id,
          _professional_id: pro.id,
          _service_ids: serviceIds,
          _customer_name: nome.trim(),
          _customer_phone: phone,
          _customer_email: email.trim() || null,
          _scheduled_at: scheduledAt.toISOString(),
          _privacy_accepted: true,
          _consent_version: "2026-01",
        },
      );
      const appointmentId = typeof appointmentResult === "string" ? appointmentResult : null;

      if (aErr || !appointmentId) {
        setSubmitting(false);
        if (aErr?.message?.includes("reservado") || aErr?.code === "P0001") {
          busyQuery.refetch();
          toast.error(aErr.message || "Esse horário não está mais disponível");
          return;
        }
        console.error("[agendar] rpc error", aErr);
        toast.error("Não foi possível concluir o agendamento. Tente novamente em instantes.");
        return;
      }

      // Disparo seguro e idempotente: se o estabelecimento ainda não conectou o
      // WhatsApp, o agendamento segue normalmente e nenhum erro é mostrado ao cliente.
      try {
        await fetch("/api/public/whatsapp/appointment-created", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ appointment_id: appointmentId }),
        });
      } catch {
        // A confirmação na tela e no calendário não depende do provedor de mensagens.
      }

      setSubmitting(false);
      setConfirmed(String(appointmentId));
      toast.success("Agendamento confirmado!");
    } catch (e: unknown) {
      console.error("[agendar] submit exception", e);
      setSubmitting(false);
      toast.error("Erro inesperado ao agendar. Tente novamente.");
    }
  };

  const downloadICS = () => {
    if (!service || !pro || !time || !company) return;
    const start = new Date(`${format(date, "yyyy-MM-dd")}T${time}:00-03:00`);
    const end = addMinutes(start, service.duration_minutes);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Kortzo//EN",
      "BEGIN:VEVENT",
      `UID:${confirmed}@kortzo`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${service.name} — ${company.nome_fantasia || company.name}`,
      `DESCRIPTION:Profissional: ${pro.name}. Cliente: ${nome}.`,
      `LOCATION:${company.nome_fantasia || company.name}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agendamento-${service.name}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (companyQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Carregando...
      </div>
    );
  }
  if (companyQuery.isError || companyMissing || !company) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface)] text-center px-4">
        <div>
          <h1 className="text-2xl font-semibold">Barbearia não encontrada</h1>
          <p className="text-muted-foreground mt-2">
            O link parece estar incorreto ou indisponível no momento.
          </p>
        </div>
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface)] px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-8">
            <CheckCircle2 className="w-16 h-16 mx-auto text-green-600" />
            <h2 className="text-2xl font-bold mt-4">Agendamento confirmado!</h2>
            <p className="text-muted-foreground mt-2">
              {service?.name} com {pro?.name}
            </p>
            <p className="font-medium mt-1">
              {format(date, "EEEE, dd 'de' MMMM", { locale: ptBR })} às {time}
            </p>
            <p className="text-xs text-muted-foreground mt-4">Código: {confirmed.slice(0, 8)}</p>
            <Button onClick={downloadICS} variant="outline" size="sm" className="mt-4">
              Adicionar ao calendário (.ics)
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      {/* Header */}
      <header
        className="text-white py-8 px-4"
        style={{ backgroundColor: company.primary_color || "#1B3A4B" }}
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {company.logo_url ? (
            <img src={company.logo_url} alt="" className="w-12 h-12 rounded-md" />
          ) : (
            <div className="w-12 h-12 rounded-md bg-white/15 flex items-center justify-center">
              <Scissors className="w-6 h-6" />
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold">{company.nome_fantasia || company.name}</h1>
            <p className="text-sm opacity-80">Agendamento online</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-6 text-xs text-muted-foreground">
          {[1, 2, 3, 4, 5].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${step >= s ? "bg-[var(--brand)] text-white" : "bg-muted"}`}
              >
                {s}
              </div>
              {s < 5 && <div className="w-4 h-px bg-muted" />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Escolha seus serviços</CardTitle>
              <CardDescription>
                Selecione até seis serviços para o mesmo atendimento e profissional.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {servicesQuery.data?.length ? (
                servicesQuery.data.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setServiceIds((ids) =>
                        ids.includes(s.id)
                          ? ids.filter((id) => id !== s.id)
                          : ids.length < 6
                            ? [...ids, s.id]
                            : ids,
                      );
                      setProId("");
                      setTime("");
                    }}
                    className={`w-full text-left p-4 rounded-md border hover:border-[var(--brand)] ${serviceIds.includes(s.id) ? "border-[var(--brand)] bg-[var(--brand)]/5" : "border-border"}`}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3" />
                          {s.duration_minutes} min
                        </div>
                      </div>
                      <div className="font-semibold">{formatBRL(Number(s.price))}</div>
                    </div>
                  </button>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">
                  Esta barbearia ainda não cadastrou serviços.
                </p>
              )}
              {service && (
                <div className="border-t pt-4 space-y-3">
                  <p className="text-sm">
                    {service.name} · {service.duration_minutes} min ·{" "}
                    <strong>{formatBRL(service.price)}</strong>
                  </p>
                  <Button className="w-full" onClick={() => setStep(2)}>
                    Escolher profissional
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {(servicesQuery.isError || proQuery.isError || professionalServiceQuery.isError) && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            Não foi possível carregar os serviços ou profissionais.{" "}
            <button
              className="underline"
              onClick={() => {
                servicesQuery.refetch();
                proQuery.refetch();
                professionalServiceQuery.refetch();
              }}
            >
              Tentar novamente
            </button>
          </p>
        )}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Escolha o profissional</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {eligibleProfessionals.length ? (
                eligibleProfessionals.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setProId(p.id);
                      setTime("");
                      setStep(3);
                    }}
                    className={`w-full text-left p-4 rounded-md border hover:border-[var(--brand)] flex items-center gap-3 ${proId === p.id ? "border-[var(--brand)] bg-[var(--brand)]/5" : "border-border"}`}
                  >
                    {p.photo_url ? (
                      <img
                        src={p.photo_url}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-muted" />
                    )}
                    <div>
                      <div className="font-medium">{p.name}</div>
                      {p.specialty && (
                        <div className="text-xs text-muted-foreground">{p.specialty}</div>
                      )}
                    </div>
                  </button>
                ))
              ) : (
                <p className="text-muted-foreground text-sm">Nenhum profissional disponível.</p>
              )}
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                ← Voltar
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>Escolha o dia</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-80 overflow-y-auto pr-1">
                {days.map((d) => {
                  const same = d.toDateString() === date.toDateString();
                  return (
                    <button
                      key={d.toISOString()}
                      onClick={() => {
                        setDate(d);
                        setTime("");
                        setStep(4);
                      }}
                      className={`p-3 rounded-md border text-center ${same ? "border-[var(--brand)] bg-[var(--brand)]/5" : "border-border"}`}
                    >
                      <div className="text-xs text-muted-foreground">
                        {format(d, "EEE", { locale: ptBR })}
                      </div>
                      <div className="font-semibold">{format(d, "dd/MM")}</div>
                    </button>
                  );
                })}
              </div>
              {days.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Não há dias abertos para agendamento online neste período.
                </p>
              )}
              <Button variant="ghost" size="sm" className="mt-4" onClick={() => setStep(2)}>
                ← Voltar
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 4 && (
          <Card>
            <CardHeader>
              <CardTitle>Escolha o horário</CardTitle>
              <CardDescription>
                {format(date, "EEEE, dd 'de' MMMM", { locale: ptBR })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {slots.map((t) => {
                  const taken = busyQuery.isPending || busyQuery.isError || unavailable.has(t);
                  return (
                    <button
                      key={t}
                      disabled={taken}
                      onClick={() => {
                        setTime(t);
                        setStep(5);
                      }}
                      className={`p-2 rounded-md border transition ${
                        taken
                          ? "bg-muted text-muted-foreground border-border cursor-not-allowed line-through opacity-60"
                          : time === t
                            ? "border-[var(--brand)] bg-[var(--brand)]/5"
                            : "border-border hover:border-[var(--brand)]"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
              {busyQuery.isError && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  Não foi possível consultar a agenda.{" "}
                  <button className="underline" onClick={() => busyQuery.refetch()}>
                    Tentar novamente
                  </button>
                </p>
              )}
              {!busyQuery.isLoading && slots.length === 0 && (
                <div className="rounded-md border border-dashed p-4 text-center mt-2">
                  <p className="text-sm font-medium">Sem horários disponíveis neste dia</p>
                  <p className="text-xs text-muted-foreground mt-1">Volte e escolha outra data.</p>
                </div>
              )}
              {busyQuery.isLoading && (
                <p className="text-xs text-muted-foreground mt-2">Verificando horários…</p>
              )}
              <Button variant="ghost" size="sm" className="mt-4" onClick={() => setStep(3)}>
                ← Voltar
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 5 && (
          <Card>
            <CardHeader>
              <CardTitle>Seus dados</CardTitle>
              <CardDescription>Pra confirmarmos seu agendamento</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 rounded-md bg-muted/50 text-sm space-y-1">
                <div>
                  <Badge variant="secondary">Serviço</Badge> {service?.name} •{" "}
                  {service ? formatBRL(Number(service.price)) : ""}
                </div>
                <div>
                  <Badge variant="secondary">Profissional</Badge> {pro?.name}
                </div>
                <div>
                  <Badge variant="secondary">Quando</Badge>{" "}
                  {format(date, "dd/MM", { locale: ptBR })} às {time}
                </div>
              </div>
              <div>
                <Label htmlFor="booking-name">Seu nome</Label>
                <Input
                  id="booking-name"
                  autoComplete="name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="booking-phone">Telefone (WhatsApp)</Label>
                <Input
                  id="booking-phone"
                  value={phone}
                  onChange={(e) => setPhone(region.formatPhone(e.target.value))}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={region.phonePlaceholder}
                  required
                />
              </div>
              <div>
                <Label htmlFor="booking-email">Email (opcional)</Label>
                <Input
                  id="booking-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-[var(--brand)]"
                  required
                />
                <span>
                  Concordo com o uso dos meus dados para confirmação deste agendamento, conforme a{" "}
                  <Link to="/privacidade" target="_blank" className="underline text-foreground font-medium">
                    Política de Privacidade (LGPD/RGPD)
                  </Link>{" "}
                  e os{" "}
                  <Link to="/termos" target="_blank" className="underline text-foreground font-medium">
                    Termos de Uso
                  </Link>
                  .
                </span>
              </label>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(4)} disabled={submitting}>
                  ← Voltar
                </Button>
                <Button
                  onClick={submit}
                  disabled={submitting || !nome.trim() || !region.validPhone(phone) || !acceptedPrivacy}
                  className="flex-1 bg-[var(--brand)] hover:bg-[var(--brand)]/90 text-white"
                >
                  {submitting ? "Confirmando..." : "Confirmar agendamento"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
