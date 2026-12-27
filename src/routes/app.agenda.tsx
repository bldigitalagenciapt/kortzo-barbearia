import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { NewAppointmentDialog } from "@/components/new-appointment-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Plus,
  Filter,
  Receipt,
  Bell,
  UserX,
  CalendarClock,
} from "lucide-react";
import { format, startOfWeek, addDays, isSameDay, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { normalizeBusinessHours } from "@/lib/booking-hours";
import { sendAppointmentWhatsApp } from "@/lib/whatsapp.functions";
import { useCurrency } from "@/hooks/use-currency";

export const Route = createFileRoute("/app/agenda")({ head: () => ({ meta: [{ title: "Agenda | KORTZO" }, { name: "description", content: "Agenda da sua barbearia na KORTZO." }, { property: "og:title", content: "Agenda | KORTZO" }, { property: "og:description", content: "Agenda da sua barbearia na KORTZO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: AgendaPage });

const COLORS = [
  "bg-blue-100 border-l-blue-500 text-blue-900",
  "bg-emerald-100 border-l-emerald-500 text-emerald-900",
  "bg-purple-100 border-l-purple-500 text-purple-900",
  "bg-amber-100 border-l-amber-500 text-amber-900",
  "bg-rose-100 border-l-rose-500 text-rose-900",
  "bg-cyan-100 border-l-cyan-500 text-cyan-900",
];

function AgendaPage() {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const { data: company } = useCurrentCompany();
  const cid = company?.id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [anchor, setAnchor] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [profFilter, setProfFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<any | null>(null);
  const [newAppointmentOpen, setNewAppointmentOpen] = useState(false);
  const notifyWhatsApp = useServerFn(sendAppointmentWhatsApp);

  const days = Array.from({ length: 7 }).map((_, i) => addDays(anchor, i));
  const hours = useMemo(() => {
    const schedule = normalizeBusinessHours(company?.business_hours);
    const enabled = Object.values(schedule).filter((day) => day.enabled);
    if (enabled.length === 0) return Array.from({ length: 12 }, (_, index) => index + 8);
    const starts = enabled.map((day) => Number(day.from.slice(0, 2)));
    const ends = enabled.map((day) =>
      Math.ceil(Number(day.to.slice(0, 2)) + Number(day.to.slice(3)) / 60),
    );
    const first = Math.max(0, Math.min(...starts));
    const last = Math.min(24, Math.max(...ends));
    return Array.from({ length: Math.max(1, last - first) }, (_, index) => index + first);
  }, [company?.business_hours]);

  const { data: pros = [] } = useQuery({
    queryKey: ["pros-list", cid],
    enabled: !!cid,
    queryFn: async () => {
      const { data } = await supabase
        .from("professional")
        .select("id, name")
        .eq("company_id", cid!)
        .eq("active", true);
      return data ?? [];
    },
  });

  const { data: apts = [] } = useQuery({
    queryKey: ["week-apts", cid, anchor.toISOString()],
    enabled: !!cid,
    queryFn: async () => {
      const start = anchor.toISOString();
      const end = addDays(anchor, 7).toISOString();
      const { data } = await supabase
        .from("appointment")
        .select("*")
        .eq("company_id", cid!)
        .gte("scheduled_at", start)
        .lt("scheduled_at", end)
        .order("scheduled_at");
      return data ?? [];
    },
  });

  const profColor = useMemo(() => {
    const m = new Map<string, string>();
    pros.forEach((p: any, i: number) => m.set(p.id, COLORS[i % COLORS.length]));
    return m;
  }, [pros]);

  const filtered = (apts as any[]).filter((a) => {
    if (profFilter !== "all" && a.professional_id !== profFilter) return false;
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    return true;
  });

  const updateStatus = async (status: "confirmado" | "em_andamento" | "nao_compareceu") => {
    if (!selected) return;
    const { error } = await supabase.from("appointment").update({ status }).eq("id", selected.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["week-apts", cid] });
    await qc.invalidateQueries({ queryKey: ["dashboard-rich", cid] });
    const eventKey =
      status === "confirmado" ? "confirmed" : status === "em_andamento" ? "in_progress" : "no_show";
    try {
      await notifyWhatsApp({
        data: { company_id: cid!, appointment_id: selected.id, event_key: eventKey },
      });
    } catch {
      // O status operacional nunca deve ficar dependente do provedor de mensagens.
    }
    setSelected(null);
    toast.success(
      status === "confirmado"
        ? "Agendamento confirmado"
        : status === "em_andamento"
          ? "Atendimento iniciado"
          : "Marcado como falta",
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Agenda"
        description="Calendário semanal"
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate({ to: "/app/lista-espera" })}>
              <CalendarClock className="w-4 h-4 mr-1" /> Bloqueios e espera
            </Button>
            <Button variant="outline" onClick={() => navigate({ to: "/app/lembretes" })}>
              <Bell className="w-4 h-4 mr-1" /> Lembretes
            </Button>
            <Button
              onClick={() => setNewAppointmentOpen(true)}
              className="bg-[var(--brand)] hover:bg-[var(--brand)]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-1" /> Novo agendamento
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAnchor(addDays(anchor, -7))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-medium px-2">
            {format(anchor, "dd MMM", { locale: ptBR })} —{" "}
            {format(addDays(anchor, 6), "dd MMM yyyy", { locale: ptBR })}
          </span>
          <Button variant="outline" size="sm" onClick={() => setAnchor(addDays(anchor, 7))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAnchor(startOfWeek(new Date(), { weekStartsOn: 1 }))}
          >
            Hoje
          </Button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <Select value={profFilter} onValueChange={setProfFilter}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos profissionais</SelectItem>
              {pros.map((p: any) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos status</SelectItem>
              <SelectItem value="agendado">Agendado</SelectItem>
              <SelectItem value="confirmado">Confirmado</SelectItem>
              <SelectItem value="em_andamento">Em atendimento</SelectItem>
              <SelectItem value="concluido">Concluído</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="hidden lg:block bg-white border rounded-2xl overflow-auto shadow-sm">
        <div className="grid grid-cols-[60px_repeat(7,1fr)] text-xs">
          <div className="bg-muted/40 p-2 border-b border-r"></div>
          {days.map((d) => (
            <div
              key={d.toISOString()}
              className={`p-2 text-center border-b border-r last:border-r-0 bg-muted/40 ${isSameDay(d, new Date()) ? "bg-[var(--brand)]/10" : ""}`}
            >
              <div className="uppercase text-muted-foreground">
                {format(d, "EEE", { locale: ptBR })}
              </div>
              <div className="font-semibold">{format(d, "dd/MM")}</div>
            </div>
          ))}

          {hours.map((h) => (
            <div key={h} className="contents">
              <div className="p-2 text-right text-muted-foreground border-r border-b">
                {String(h).padStart(2, "0")}:00
              </div>
              {days.map((d) => {
                const slot = filtered.filter((a) => {
                  const ad = parseISO(a.scheduled_at);
                  return isSameDay(ad, d) && ad.getHours() === h;
                });
                return (
                  <div
                    key={d.toISOString() + h}
                    className="border-r last:border-r-0 border-b min-h-[60px] p-1 space-y-1 hover:bg-muted/20"
                  >
                    {slot.map((a) => (
                      <div
                        key={a.id}
                        className={`text-[10px] p-1.5 rounded border-l-2 cursor-pointer ${profColor.get(a.professional_id) ?? "bg-slate-100 border-l-slate-400"}`}
                        title={`${a.customer_name} • ${a.service_name}`}
                        onClick={() => setSelected(a)}
                      >
                        <div className="font-semibold truncate">
                          {format(parseISO(a.scheduled_at), "HH:mm")} {a.customer_name}
                        </div>
                        <div className="truncate opacity-80">{a.service_name}</div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="lg:hidden space-y-3">
        {days.map((day) => {
          const dayAppointments = filtered
            .filter((appointment) => isSameDay(parseISO(appointment.scheduled_at), day))
            .sort(
              (first, second) =>
                parseISO(first.scheduled_at).getTime() - parseISO(second.scheduled_at).getTime(),
            );
          return (
            <div
              key={day.toISOString()}
              className="rounded-2xl border bg-card overflow-hidden shadow-sm"
            >
              <div className="px-4 py-3 bg-muted/40 flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {format(day, "EEEE", { locale: ptBR })}
                  </p>
                  <p className="font-semibold">{format(day, "dd 'de' MMMM", { locale: ptBR })}</p>
                </div>
                <span className="text-xs rounded-full bg-background border px-2 py-1">
                  {dayAppointments.length} horário{dayAppointments.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="divide-y">
                {dayAppointments.length === 0 && (
                  <p className="px-4 py-6 text-sm text-muted-foreground text-center">
                    Agenda livre
                  </p>
                )}
                {dayAppointments.map((appointment) => (
                  <button
                    key={appointment.id}
                    type="button"
                    onClick={() => setSelected(appointment)}
                    className="w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-muted/30"
                  >
                    <div className="w-14 shrink-0 font-bold text-[var(--brand)]">
                      {format(parseISO(appointment.scheduled_at), "HH:mm")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{appointment.customer_name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {appointment.service_name} · {appointment.professional_name}
                      </p>
                    </div>
                    <span className="text-[10px] rounded-full border px-2 py-1 capitalize">
                      {String(appointment.status).replaceAll("_", " ")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {pros.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-muted-foreground">Profissional:</span>
          {pros.map((p: any) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <div
                className={`w-3 h-3 rounded ${(profColor.get(p.id) ?? "bg-slate-100").split(" ")[0]}`}
              ></div>
              {p.name}
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.customer_name ?? "Agendamento"}</DialogTitle>
            <DialogDescription>
              {selected &&
                format(parseISO(selected.scheduled_at), "EEEE, dd 'de' MMMM 'às' HH:mm", {
                  locale: ptBR,
                })}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-2 text-sm">
              <p>
                <b>Serviço:</b> {selected.service_name}
              </p>
              <p>
                <b>Profissional:</b> {selected.professional_name}
              </p>
              <p>
                <b>Status:</b> {selected.status}
              </p>
              {selected.duration_minutes && (
                <p>
                  <b>Duração:</b> {selected.duration_minutes} minutos
                </p>
              )}
              {selected.series_id && (
                <p className="text-muted-foreground">
                  Este atendimento faz parte de uma sequência recorrente.
                </p>
              )}
              {selected.price != null && (
                <p>
                  <b>Valor estimado:</b> {formatBRL(Number(selected.price))}
                </p>
              )}
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2 flex-col sm:flex-row">
            <Button variant="outline" onClick={() => setSelected(null)}>
              Fechar
            </Button>
            {selected?.status === "agendado" && (
              <Button variant="outline" onClick={() => updateStatus("confirmado")}>
                <CalendarCheck className="w-4 h-4 mr-1" /> Confirmar
              </Button>
            )}
            {selected && ["agendado", "confirmado"].includes(selected.status) && (
              <Button variant="outline" onClick={() => updateStatus("em_andamento")}>
                <CirclePlay className="w-4 h-4 mr-1" /> Iniciar
              </Button>
            )}
            {selected &&
              parseISO(selected.scheduled_at) < new Date() &&
              selected.status !== "concluido" &&
              selected.status !== "nao_compareceu" && (
                <Button
                  variant="outline"
                  className="border-rose-300 text-rose-700 hover:bg-rose-50"
                  onClick={() => updateStatus("nao_compareceu")}
                >
                  <UserX className="w-4 h-4 mr-1" /> Marcar falta
                </Button>
              )}
            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => {
                if (!selected) return;
                navigate({ to: "/app/comandas", search: { appointment_id: selected.id } });
              }}
            >
              <Receipt className="w-4 h-4 mr-1" /> Abrir comanda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NewAppointmentDialog
        open={newAppointmentOpen}
        onOpenChange={setNewAppointmentOpen}
        companyId={cid}
      />
    </div>
  );
}
