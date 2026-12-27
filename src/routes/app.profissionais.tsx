import { useCurrency } from "@/hooks/use-currency";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useCurrentCompany } from "@/hooks/use-current-company";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Plus, Pencil, Trash2, Percent, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import {
  BOOKING_DAY_KEYS,
  type BookingDayHours,
  type BookingDayKey,
  professionalScheduleInheritsCompany,
  readProfessionalHours,
  serializeProfessionalWorkSchedule,
} from "@/lib/booking-hours";

export const Route = createFileRoute("/app/profissionais")({ head: () => ({ meta: [{ title: "Profissionais | KORTZO" }, { name: "description", content: "Profissionais da sua barbearia na KORTZO." }, { property: "og:title", content: "Profissionais | KORTZO" }, { property: "og:description", content: "Profissionais da sua barbearia na KORTZO." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: ProfPage });

type ProfessionalRow = Database["public"]["Tables"]["professional"]["Row"];
type ServiceRow = Database["public"]["Tables"]["service"]["Row"];
type ProfessionalServiceRow = Database["public"]["Tables"]["professional_service"]["Row"];

function ProfPage() {
  const { data: company } = useCurrentCompany();
  const cid = company?.id;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProfessionalRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    specialty: "",
    comissao_percentual: 50,
    active: true,
  });
  const [commProf, setCommProf] = useState<ProfessionalRow | null>(null);
  const [scheduleProf, setScheduleProf] = useState<ProfessionalRow | null>(null);

  const { data = [] } = useQuery<ProfessionalRow[]>({
    queryKey: ["professionals", cid],
    enabled: !!cid,
    queryFn: async () =>
      (await supabase.from("professional").select("*").eq("company_id", cid!).order("name")).data ??
      [],
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!cid) throw new Error("Sem empresa");
      const payload = {
        name: form.name,
        specialty: form.specialty,
        active: form.active,
        comissao_percentual: form.comissao_percentual,
        commission_type: "percent",
        commission_value: form.comissao_percentual,
      };
      if (editing) {
        const { error } = await supabase.from("professional").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("professional")
          .insert({ ...payload, company_id: cid });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professionals", cid] });
      setOpen(false);
      setEditing(null);
      toast.success("Salvo");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("professional").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professionals", cid] });
      toast.success("Removido");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader
        title="Profissionais"
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setForm({ name: "", specialty: "", comissao_percentual: 50, active: true });
              setOpen(true);
            }}
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            <Plus className="w-4 h-4 mr-1" /> Novo profissional
          </Button>
        }
      />
      <DataTable
        data={data}
        searchableKeys={["name", "specialty"]}
        columns={[
          { key: "name", header: "Nome" },
          { key: "specialty", header: "Especialidade" },
          {
            key: "comissao_percentual",
            header: "Comissão",
            render: (r) => `${r.comissao_percentual ?? r.commission_value ?? 0}%`,
          },
          { key: "active", header: "Status", render: (r) => (r.active ? "Ativo" : "Inativo") },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (r) => (
              <div className="flex gap-1 justify-end">
                <Button size="sm" variant="outline" onClick={() => setCommProf(r)}>
                  <Percent className="w-3.5 h-3.5 mr-1" /> Por serviço
                </Button>
                <Button size="sm" variant="outline" onClick={() => setScheduleProf(r)}>
                  <CalendarClock className="w-3.5 h-3.5 mr-1" /> Horários
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      name: r.name,
                      specialty: r.specialty ?? "",
                      comissao_percentual: Number(
                        r.comissao_percentual ?? r.commission_value ?? 50,
                      ),
                      active: r.active,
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
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Editar profissional" : "Novo profissional"}
        saving={save.isPending}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <Label>Nome *</Label>
          <Input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div>
          <Label>Especialidade</Label>
          <Input
            value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
          />
        </div>
        <div>
          <Label>Comissão padrão (%)</Label>
          <Input
            type="number"
            min={0}
            max={100}
            value={form.comissao_percentual}
            onChange={(e) =>
              setForm({ ...form, comissao_percentual: parseFloat(e.target.value) || 0 })
            }
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>Ativo</Label>
          <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
        </div>
      </FormDialog>

      <Sheet open={!!commProf} onOpenChange={(o) => !o && setCommProf(null)}>
        <SheetContent className="sm:max-w-xl overflow-y-auto">
          {commProf && cid && <CommissionsPanel cid={cid} professional={commProf} />}
        </SheetContent>
      </Sheet>

      <Sheet open={!!scheduleProf} onOpenChange={(o) => !o && setScheduleProf(null)}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          {scheduleProf && cid && (
            <ProfessionalSchedulePanel
              cid={cid}
              professional={scheduleProf}
              companyBusinessHours={company?.business_hours}
              onSaved={() => setScheduleProf(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

const DAY_LABELS: Record<BookingDayKey, string> = {
  dom: "Domingo",
  seg: "Segunda-feira",
  ter: "Terça-feira",
  qua: "Quarta-feira",
  qui: "Quinta-feira",
  sex: "Sexta-feira",
  sab: "Sábado",
};

function ProfessionalSchedulePanel({
  cid,
  professional,
  companyBusinessHours,
  onSaved,
}: {
  cid: string;
  professional: ProfessionalRow;
  companyBusinessHours: unknown;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const [inheritCompany, setInheritCompany] = useState(() =>
    professionalScheduleInheritsCompany(professional.work_schedule),
  );
  const [hours, setHours] = useState<Record<BookingDayKey, BookingDayHours>>(() =>
    readProfessionalHours(companyBusinessHours, professional.work_schedule),
  );

  useEffect(() => {
    setInheritCompany(professionalScheduleInheritsCompany(professional.work_schedule));
    setHours(readProfessionalHours(companyBusinessHours, professional.work_schedule));
  }, [companyBusinessHours, professional.id, professional.work_schedule]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("professional")
        .update({ work_schedule: serializeProfessionalWorkSchedule(hours, inheritCompany) })
        .eq("id", professional.id)
        .eq("company_id", cid);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professionals", cid] });
      qc.invalidateQueries({ queryKey: ["public-pros", cid] });
      toast.success("Horários atualizados e sincronizados com a agenda e o WhatsApp");
      onSaved();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const patchDay = (key: BookingDayKey, patch: Partial<BookingDayHours>) => {
    setHours((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle>Horários — {professional.name}</SheetTitle>
        <SheetDescription>
          A agenda online e a IA do WhatsApp consultam estes horários em tempo real.
        </SheetDescription>
      </SheetHeader>

      <div className="mt-6 space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Disponibilidade individual</CardTitle>
            <CardDescription>
              O horário individual nunca ultrapassa o expediente geral da barbearia.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Usar horário geral da barbearia</p>
                <p className="text-xs text-muted-foreground">
                  Alterações no expediente geral passam a valer automaticamente.
                </p>
              </div>
              <Switch checked={inheritCompany} onCheckedChange={setInheritCompany} />
            </div>

            {!inheritCompany &&
              BOOKING_DAY_KEYS.map((key) => {
                const day = hours[key];
                return (
                  <div
                    key={key}
                    className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[140px_105px_1fr_1fr] sm:items-end"
                  >
                    <span className="text-sm font-medium sm:self-center">{DAY_LABELS[key]}</span>
                    <div className="flex items-center gap-2 sm:self-center">
                      <Switch
                        checked={day.enabled}
                        onCheckedChange={(enabled) => patchDay(key, { enabled })}
                      />
                      <span className="text-xs text-muted-foreground">
                        {day.enabled ? "Atende" : "Folga"}
                      </span>
                    </div>
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Início</Label>
                      <Input
                        type="time"
                        value={day.from}
                        disabled={!day.enabled}
                        onChange={(event) => patchDay(key, { from: event.target.value })}
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Fim</Label>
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

        <div className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          Ao salvar, não existe cache para atualizar: o site e a atendente consultam o cadastro, os
          bloqueios e os agendamentos atuais antes de oferecer qualquer horário.
        </div>

        <Button
          className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Salvando..." : "Salvar e sincronizar horários"}
        </Button>
      </div>
    </>
  );
}

function CommissionsPanel({ cid, professional }: { cid: string; professional: ProfessionalRow }) {
  const qc = useQueryClient();
  const { data: services = [] } = useQuery<ServiceRow[]>({
    queryKey: ["services", cid],
    queryFn: async () =>
      (await supabase.from("service").select("*").eq("company_id", cid).order("name")).data ?? [],
  });
  const { data: links = [] } = useQuery<ProfessionalServiceRow[]>({
    queryKey: ["professional_service", professional.id],
    queryFn: async () =>
      (
        await supabase
          .from("professional_service")
          .select("*")
          .eq("professional_id", professional.id)
      ).data ?? [],
  });

  const upsert = useMutation({
    mutationFn: async ({
      service_id,
      commission_type,
      commission_value,
    }: {
      service_id: string;
      commission_type: string;
      commission_value: number;
    }) => {
      const existing = links.find((link) => link.service_id === service_id);
      if (existing) {
        const { error } = await supabase
          .from("professional_service")
          .update({ commission_type, commission_value })
          .eq("professional_id", professional.id)
          .eq("service_id", service_id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("professional_service").insert({
          professional_id: professional.id,
          service_id,
          commission_type,
          commission_value,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional_service", professional.id] });
      toast.success("Atualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const detach = useMutation({
    mutationFn: async (service_id: string) => {
      const { error } = await supabase
        .from("professional_service")
        .delete()
        .eq("professional_id", professional.id)
        .eq("service_id", service_id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional_service", professional.id] });
      toast.success("Removida");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const linkMap: Record<string, ProfessionalServiceRow> = {};
  links.forEach((link) => {
    linkMap[link.service_id] = link;
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>Comissões — {professional.name}</SheetTitle>
        <SheetDescription>
          Defina percentual ou valor fixo por serviço. Sem regra: usa comissão padrão de{" "}
          {professional.commission_value ?? 0}%.
        </SheetDescription>
      </SheetHeader>
      <div className="mt-6 space-y-2">
        {services.length === 0 && (
          <p className="text-sm text-muted-foreground">Cadastre serviços primeiro.</p>
        )}
        {services.map((s) => {
          const link = linkMap[s.id];
          return (
            <CommissionRow
              key={s.id}
              service={s}
              link={link}
              onSave={(t, v) =>
                upsert.mutate({ service_id: s.id, commission_type: t, commission_value: v })
              }
              onClear={() => detach.mutate(s.id)}
            />
          );
        })}
      </div>
    </>
  );
}

function CommissionRow({
  service,
  link,
  onSave,
  onClear,
}: {
  service: ServiceRow;
  link?: ProfessionalServiceRow;
  onSave: (t: string, v: number) => void;
  onClear: () => void;
}) {
  const { formatMoney: formatBRL, symbol } = useCurrency();
  const [type, setType] = useState<string>(link?.commission_type ?? "percent");
  const [value, setValue] = useState<number>(Number(link?.commission_value ?? 0));
  const changed =
    !link || type !== link.commission_type || Number(value) !== Number(link.commission_value);

  return (
    <div className="flex items-center gap-2 p-3 border rounded-md">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{service.name}</p>
        <p className="text-xs text-muted-foreground">{formatBRL(Number(service.price))}</p>
      </div>
      <Select value={type} onValueChange={setType}>
        <SelectTrigger className="w-28 h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="percent">%</SelectItem>
          <SelectItem value="fixed">{symbol} fixo</SelectItem>
        </SelectContent>
      </Select>
      <Input
        type="number"
        className="w-24 h-9"
        value={value}
        onChange={(e) => setValue(parseFloat(e.target.value) || 0)}
      />
      <Button
        size="sm"
        disabled={!changed}
        onClick={() => onSave(type, value)}
        className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
      >
        Salvar
      </Button>
      {link && (
        <Button size="icon" variant="ghost" onClick={onClear}>
          <Trash2 className="w-4 h-4 text-destructive" />
        </Button>
      )}
    </div>
  );
}
