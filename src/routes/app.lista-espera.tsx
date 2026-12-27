import { companyRegion } from "@/lib/company-region";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Clock3, MessageCircle, Plus, Trash2, UserRoundSearch } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { NewAppointmentDialog } from "@/components/new-appointment-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { supabase } from "@/integrations/supabase/client";
import { dynamicSupabase } from "@/integrations/supabase/dynamic-client";

export const Route = createFileRoute("/app/lista-espera")({ component: WaitingRoomPage });

const ALL_PROFESSIONALS = "__all__";

type NamedRelation = { name: string } | null;

type ScheduleBlockRow = Record<string, unknown> & {
  id: string;
  professional_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string;
};

type WaitlistRow = Record<string, unknown> & {
  id: string;
  customer_name: string;
  customer_phone: string;
  service_id: string | null;
  professional_id: string | null;
  desired_date: string | null;
  period: string | null;
  notes: string | null;
  status: string;
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Não foi possível concluir a operação";
}

function WaitingRoomPage() {
  const { data: company } = useCurrentCompany();
  const region = companyRegion(company?.currency);
  const companyId = company?.id;
  const queryClient = useQueryClient();
  const [blockOpen, setBlockOpen] = useState(false);
  const [waitOpen, setWaitOpen] = useState(false);
  const [bookingWait, setBookingWait] = useState<WaitlistRow | null>(null);
  const [block, setBlock] = useState({
    professional_id: ALL_PROFESSIONALS,
    date: new Date().toISOString().slice(0, 10),
    start: "12:00",
    end: "13:00",
    reason: "Intervalo",
  });
  const [wait, setWait] = useState({
    customer_name: "",
    customer_phone: "",
    service_id: "",
    professional_id: ALL_PROFESSIONALS,
    desired_date: new Date().toISOString().slice(0, 10),
    period: "qualquer",
    notes: "",
  });

  const { data: professionals = [] } = useQuery({
    queryKey: ["waiting-professionals", companyId],
    enabled: !!companyId,
    queryFn: async () =>
      (
        await supabase
          .from("professional")
          .select("id,name")
          .eq("company_id", companyId!)
          .eq("active", true)
          .order("name")
      ).data ?? [],
  });
  const { data: services = [] } = useQuery({
    queryKey: ["waiting-services", companyId],
    enabled: !!companyId,
    queryFn: async () =>
      (
        await supabase
          .from("service")
          .select("id,name")
          .eq("company_id", companyId!)
          .eq("active", true)
          .order("name")
      ).data ?? [],
  });
  const { data: blocks = [] } = useQuery({
    queryKey: ["schedule-blocks", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await dynamicSupabase
        .from("schedule_block")
        .select("*")
        .eq("company_id", companyId!)
        .gte("ends_at", new Date().toISOString())
        .order("starts_at");
      if (error) throw error;
      return (data ?? []) as unknown as ScheduleBlockRow[];
    },
  });
  const { data: waiting = [] } = useQuery({
    queryKey: ["waitlist", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await dynamicSupabase
        .from("waitlist_entry")
        .select("*")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as WaitlistRow[];
    },
  });

  const createBlock = useMutation({
    mutationFn: async () => {
      if (!companyId) throw new Error("Barbearia não encontrada");
      const startsAt = new Date(`${block.date}T${block.start}:00`);
      const endsAt = new Date(`${block.date}T${block.end}:00`);
      if (endsAt <= startsAt) throw new Error("O fim precisa ser depois do início");
      const { error } = await dynamicSupabase.from("schedule_block").insert({
        company_id: companyId,
        professional_id: block.professional_id === ALL_PROFESSIONALS ? null : block.professional_id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        reason: block.reason.trim() || "Horário bloqueado",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedule-blocks", companyId] });
      setBlockOpen(false);
      toast.success("Horário bloqueado na agenda e no agendamento online");
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });

  const removeBlock = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await dynamicSupabase.from("schedule_block").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedule-blocks", companyId] });
      toast.success("Bloqueio removido");
    },
  });

  const createWait = useMutation({
    mutationFn: async () => {
      if (
        !companyId ||
        !wait.customer_name.trim() ||
        !region.validPhone(wait.customer_phone)
      )
        throw new Error("Informe nome e WhatsApp válido");
      const { error } = await dynamicSupabase.from("waitlist_entry").insert({
        company_id: companyId,
        customer_name: wait.customer_name.trim(),
        customer_phone: wait.customer_phone.trim(),
        service_id: wait.service_id || null,
        professional_id: wait.professional_id === ALL_PROFESSIONALS ? null : wait.professional_id,
        desired_date: wait.desired_date || null,
        period: wait.period,
        notes: wait.notes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["waitlist", companyId] });
      setWaitOpen(false);
      toast.success("Cliente adicionado à lista de espera");
    },
    onError: (error: unknown) => toast.error(errorMessage(error)),
  });

  const updateWait = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await dynamicSupabase
        .from("waitlist_entry")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["waitlist", companyId] }),
  });

  const waitingCount = waiting.filter((row) => row.status === "waiting").length;
  const bookingInitial = useMemo(
    () =>
      bookingWait
        ? {
            customerName: bookingWait.customer_name ?? "",
            customerPhone: bookingWait.customer_phone ?? "",
            serviceId: bookingWait.service_id ?? "",
            professionalId: bookingWait.professional_id ?? "",
            date: bookingWait.desired_date ?? new Date().toISOString().slice(0, 10),
            notes: bookingWait.notes
              ? `Lista de espera: ${bookingWait.notes}`
              : "Origem: lista de espera",
          }
        : undefined,
    [bookingWait],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bloqueios e lista de espera"
        description="Proteja horários indisponíveis e aproveite cada cancelamento."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
              <Clock3 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Bloqueios futuros</p>
              <p className="text-xl font-bold">{blocks.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm ring-1 ring-black/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <UserRoundSearch className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Clientes aguardando</p>
              <p className="text-xl font-bold">{waitingCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="espera">
        <TabsList>
          <TabsTrigger value="espera">Lista de espera</TabsTrigger>
          <TabsTrigger value="bloqueios">Bloqueios da agenda</TabsTrigger>
        </TabsList>
        <TabsContent value="espera" className="pt-4 space-y-3">
          <div className="flex justify-end">
            <Button
              onClick={() => setWaitOpen(true)}
              className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar cliente
            </Button>
          </div>
          <DataTable
            data={waiting}
            searchableKeys={["customer_name", "customer_phone"]}
            columns={[
              {
                key: "customer_name",
                header: "Cliente",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.customer_name}</p>
                    <p className="text-xs text-muted-foreground">{row.customer_phone}</p>
                  </div>
                ),
              },
              {
                key: "desired_date",
                header: "Preferência",
                render: (row) =>
                  `${row.desired_date ? new Date(`${row.desired_date}T12:00:00`).toLocaleDateString("pt-BR") : "Qualquer dia"} · ${row.period ?? "qualquer"}`,
              },
              {
                key: "service",
                header: "Serviço / profissional",
                render: (row) => (
                  <div>
                    <p>
                      {services.find((service) => service.id === row.service_id)?.name ??
                        "Qualquer serviço"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {professionals.find((professional) => professional.id === row.professional_id)
                        ?.name ?? "Qualquer profissional"}
                    </p>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <Badge variant="outline">
                    {{
                      waiting: "Aguardando",
                      contacted: "Contatado",
                      scheduled: "Agendado",
                      cancelled: "Cancelado",
                    }[row.status as string] ?? row.status}
                  </Badge>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (row) => (
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="outline" asChild>
                      <a
                        href={`https://wa.me/${region.normalizePhone(String(row.customer_phone))}?text=${encodeURIComponent("Oi! Abriu um horário na agenda da barbearia. Você ainda tem interesse?")}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => updateWait.mutate({ id: row.id, status: "contacted" })}
                      >
                        <MessageCircle className="w-4 h-4 mr-1" /> Chamar
                      </a>
                    </Button>
                    {row.status !== "scheduled" && row.status !== "cancelled" && (
                      <Button
                        size="sm"
                        className="bg-[var(--brand)] text-white"
                        onClick={() => setBookingWait(row)}
                      >
                        <CalendarClock className="w-4 h-4 mr-1" /> Agendar
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </TabsContent>
        <TabsContent value="bloqueios" className="pt-4 space-y-3">
          <div className="flex justify-end">
            <Button
              onClick={() => setBlockOpen(true)}
              className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
            >
              <Plus className="w-4 h-4 mr-2" /> Novo bloqueio
            </Button>
          </div>
          <DataTable
            data={blocks}
            columns={[
              {
                key: "starts_at",
                header: "Data e período",
                render: (row) =>
                  `${new Date(row.starts_at).toLocaleDateString("pt-BR")} · ${new Date(row.starts_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}–${new Date(row.ends_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`,
              },
              {
                key: "professional",
                header: "Agenda",
                render: (row) =>
                  professionals.find((professional) => professional.id === row.professional_id)
                    ?.name ?? "Todos os profissionais",
              },
              { key: "reason", header: "Motivo" },
              {
                key: "actions",
                header: "",
                className: "text-right",
                render: (row) => (
                  <Button size="icon" variant="ghost" onClick={() => removeBlock.mutate(row.id)}>
                    <Trash2 className="w-4 h-4 text-rose-600" />
                  </Button>
                ),
              },
            ]}
          />
        </TabsContent>
      </Tabs>

      <FormDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        title="Bloquear horário"
        saving={createBlock.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          createBlock.mutate();
        }}
      >
        <div>
          <Label>Profissional</Label>
          <Select
            value={block.professional_id}
            onValueChange={(professional_id) => setBlock({ ...block, professional_id })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PROFESSIONALS}>Todos os profissionais</SelectItem>
              {professionals.map((professional) => (
                <SelectItem key={professional.id} value={professional.id}>
                  {professional.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Data</Label>
          <Input
            type="date"
            value={block.date}
            onChange={(event) => setBlock({ ...block, date: event.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Início</Label>
            <Input
              type="time"
              value={block.start}
              onChange={(event) => setBlock({ ...block, start: event.target.value })}
            />
          </div>
          <div>
            <Label>Fim</Label>
            <Input
              type="time"
              value={block.end}
              onChange={(event) => setBlock({ ...block, end: event.target.value })}
            />
          </div>
        </div>
        <div>
          <Label>Motivo</Label>
          <Input
            value={block.reason}
            onChange={(event) => setBlock({ ...block, reason: event.target.value })}
            placeholder="Almoço, reunião, folga..."
          />
        </div>
      </FormDialog>

      <FormDialog
        open={waitOpen}
        onOpenChange={setWaitOpen}
        title="Adicionar à lista de espera"
        saving={createWait.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          createWait.mutate();
        }}
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label>Nome *</Label>
            <Input
              value={wait.customer_name}
              onChange={(event) => setWait({ ...wait, customer_name: event.target.value })}
            />
          </div>
          <div>
            <Label>WhatsApp *</Label>
            <Input
              inputMode="tel"
              value={wait.customer_phone}
              onChange={(event) =>
                setWait({ ...wait, customer_phone: region.formatPhone(event.target.value) })
              }
              placeholder={region.phonePlaceholder}
            />
          </div>
        </div>
        <div>
          <Label>Serviço desejado</Label>
          <Select
            value={wait.service_id}
            onValueChange={(service_id) => setWait({ ...wait, service_id })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Qualquer serviço" />
            </SelectTrigger>
            <SelectContent>
              {services.map((service) => (
                <SelectItem key={service.id} value={service.id}>
                  {service.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Profissional</Label>
          <Select
            value={wait.professional_id}
            onValueChange={(professional_id) => setWait({ ...wait, professional_id })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PROFESSIONALS}>Qualquer profissional</SelectItem>
              {professionals.map((professional) => (
                <SelectItem key={professional.id} value={professional.id}>
                  {professional.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Data desejada</Label>
            <Input
              type="date"
              value={wait.desired_date}
              onChange={(event) => setWait({ ...wait, desired_date: event.target.value })}
            />
          </div>
          <div>
            <Label>Período</Label>
            <Select value={wait.period} onValueChange={(period) => setWait({ ...wait, period })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="qualquer">Qualquer</SelectItem>
                <SelectItem value="manha">Manhã</SelectItem>
                <SelectItem value="tarde">Tarde</SelectItem>
                <SelectItem value="noite">Noite</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>Observações</Label>
          <Textarea
            value={wait.notes}
            onChange={(event) => setWait({ ...wait, notes: event.target.value })}
            placeholder="Flexibilidade, preferência..."
          />
        </div>
      </FormDialog>

      <NewAppointmentDialog
        open={!!bookingWait}
        onOpenChange={(open) => !open && setBookingWait(null)}
        companyId={companyId}
        initialValues={bookingInitial}
        onCreated={async () => {
          if (!bookingWait) return;
          await updateWait.mutateAsync({ id: bookingWait.id, status: "scheduled" });
          setBookingWait(null);
          toast.success("Cliente agendado e retirado da espera");
        }}
      />
    </div>
  );
}
