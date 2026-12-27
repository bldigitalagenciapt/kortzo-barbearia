import { combineServices, professionalSupportsServices } from "@/lib/service-bundle";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { toast } from "sonner";
import { companyRegion } from "@/lib/company-region";
import { useCurrency } from "@/hooks/use-currency";
import { dynamicSupabase } from "@/integrations/supabase/dynamic-client";

const NEW_CUSTOMER = "__new_customer__";

type AppointmentForm = {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  serviceId: string;
  extraServiceIds: string[];
  occurrences: number;
  intervalWeeks: number;
  professionalId: string;
  date: string;
  time: string;
  notes: string;
};

function initialForm(): AppointmentForm {
  const now = new Date();
  const rounded = new Date(now);
  rounded.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);
  if (rounded.getHours() >= 20) {
    rounded.setDate(rounded.getDate() + 1);
    rounded.setHours(9, 0, 0, 0);
  }
  return {
    customerId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    serviceId: "",
    extraServiceIds: [],
    occurrences: 1,
    intervalWeeks: 1,
    professionalId: "",
    date: format(rounded, "yyyy-MM-dd"),
    time: format(rounded, "HH:mm"),
    notes: "",
  };
}

export function NewAppointmentDialog({
  open,
  onOpenChange,
  companyId,
  initialValues,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId?: string;
  initialValues?: Partial<AppointmentForm>;
  onCreated?: (appointmentId: string) => void | Promise<void>;
}) {
  const { currency } = useCurrency();
  const region = companyRegion(currency);
  const qc = useQueryClient();
  const [form, setForm] = useState<AppointmentForm>(() => initialForm());

  useEffect(() => {
    if (!open) return;
    const next = { ...initialForm(), ...initialValues };
    if (!next.customerId && next.customerName && next.customerPhone) {
      next.customerId = NEW_CUSTOMER;
    }
    setForm(next);
  }, [open, initialValues]);

  const { data: customers = [] } = useQuery({
    queryKey: ["appointment-customers", companyId],
    enabled: open && !!companyId,
    queryFn: async () =>
      (
        await supabase
          .from("customer")
          .select("id,name,phone,email")
          .eq("company_id", companyId!)
          .order("name")
      ).data ?? [],
  });

  const { data: services = [] } = useQuery({
    queryKey: ["appointment-services", companyId],
    enabled: open && !!companyId,
    queryFn: async () =>
      (
        await supabase
          .from("service")
          .select("id,name,price,duration_minutes")
          .eq("company_id", companyId!)
          .eq("active", true)
          .order("name")
      ).data ?? [],
  });

  const { data: professionals = [] } = useQuery({
    queryKey: ["appointment-professionals", companyId],
    enabled: open && !!companyId,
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

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === form.customerId),
    [customers, form.customerId],
  );
  const chosenIds = [form.serviceId, ...form.extraServiceIds].filter(Boolean);
  const selectedService = combineServices(services, chosenIds);
  const { data: links = [] } = useQuery({
    queryKey: ["appointment-service-links", companyId, professionals.map((p) => p.id)],
    enabled: !!companyId && !!professionals.length,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("professional_service")
        .select("service_id,professional_id")
        .in(
          "professional_id",
          professionals.map((p) => p.id),
        );
      if (error) throw error;
      return data;
    },
  });
  const eligibleProfessionals = professionals.filter((p) =>
    professionalSupportsServices(p.id, chosenIds, links),
  );
  const selectedProfessional = useMemo(
    () => professionals.find((professional) => professional.id === form.professionalId),
    [professionals, form.professionalId],
  );
  const creatingCustomer = form.customerId === NEW_CUSTOMER;

  const create = useMutation({
    mutationFn: async () => {
      if (!companyId) throw new Error("Barbearia não encontrada");
      if (!selectedService || !selectedProfessional) {
        throw new Error("Escolha o serviço e o profissional");
      }

      if (creatingCustomer) {
        const name = form.customerName.trim();
        const phone = form.customerPhone.trim();
        if (!name || !region.validPhone(phone)) {
          throw new Error("Informe nome e WhatsApp válido do cliente");
        }
        if (
          form.customerEmail.trim() &&
          !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.customerEmail.trim())
        ) {
          throw new Error("Informe um e-mail válido");
        }
      }

      if (!selectedCustomer && !creatingCustomer) throw new Error("Escolha ou cadastre um cliente");
      const scheduledAt = new Date(`${form.date}T${form.time}:00-03:00`);
      if (Number.isNaN(scheduledAt.getTime())) throw new Error("Data ou horário inválido");

      const { data: appointmentId, error } = await dynamicSupabase.rpc(
        "create_internal_booking_series",
        {
          _company_id: companyId,
          _customer_id: selectedCustomer?.id ?? null,
          _professional_id: selectedProfessional.id,
          _service_ids: chosenIds,
          _occurrences: form.occurrences,
          _interval_weeks: form.intervalWeeks,
          _customer_name: creatingCustomer ? form.customerName.trim() : selectedCustomer?.name,
          _customer_phone: creatingCustomer ? form.customerPhone.trim() : selectedCustomer?.phone,
          _customer_email: creatingCustomer
            ? form.customerEmail.trim() || null
            : selectedCustomer?.email,
          _scheduled_at: scheduledAt.toISOString(),
          _notes: form.notes.trim() || null,
        },
      );
      if (error) throw error;
      if (!appointmentId) throw new Error("O agendamento não retornou confirmação");
      return String((appointmentId as string[])[0]);
    },
    onSuccess: async (appointmentId) => {
      qc.invalidateQueries({ queryKey: ["week-apts", companyId] });
      qc.invalidateQueries({ queryKey: ["dashboard-rich", companyId] });
      qc.invalidateQueries({ queryKey: ["lembretes", companyId] });
      qc.invalidateQueries({ queryKey: ["appointment-customers", companyId] });
      toast.success(
        form.occurrences > 1 ? `${form.occurrences} horários reservados` : "Agendamento criado",
      );
      try {
        await fetch("/api/public/whatsapp/appointment-created", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ appointment_id: appointmentId }),
        });
      } catch {
        // O agendamento não depende do provedor de mensagens.
      }
      await onCreated?.(appointmentId);
      onOpenChange(false);
    },
    onError: (error: Error & { code?: string }) => {
      if (error.code === "P0001") {
        toast.error(error.message || "Esse horário não está disponível");
        return;
      }
      toast.error(error.message || "Não foi possível criar o agendamento");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo agendamento</DialogTitle>
          <DialogDescription>
            Cadastre um horário recebido no balcão, telefone ou WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div>
            <Label>Cliente</Label>
            <Select
              value={form.customerId}
              onValueChange={(customerId) => setForm((form) => ({ ...form, customerId }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Escolha um cliente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEW_CUSTOMER}>+ Cadastrar novo cliente</SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name} · {customer.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {creatingCustomer && (
            <div className="rounded-xl border bg-muted/30 p-4 grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Nome *</Label>
                <Input
                  value={form.customerName}
                  onChange={(event) =>
                    setForm((form) => ({ ...form, customerName: event.target.value }))
                  }
                  placeholder="Nome do cliente"
                />
              </div>
              <div>
                <Label>WhatsApp *</Label>
                <Input
                  inputMode="tel"
                  value={form.customerPhone}
                  onChange={(event) =>
                    setForm((form) => ({
                      ...form,
                      customerPhone: region.formatPhone(event.target.value),
                    }))
                  }
                  placeholder={region.phonePlaceholder}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.customerEmail}
                  onChange={(event) =>
                    setForm((form) => ({ ...form, customerEmail: event.target.value }))
                  }
                  placeholder="cliente@email.com"
                />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Serviço *</Label>
              <Select
                value={form.serviceId}
                onValueChange={(serviceId) =>
                  setForm((form) => ({
                    ...form,
                    serviceId,
                    extraServiceIds: form.extraServiceIds.filter((id) => id !== serviceId),
                    professionalId: "",
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Escolha o serviço" />
                </SelectTrigger>
                <SelectContent>
                  {services.map((service) => (
                    <SelectItem key={service.id} value={service.id}>
                      {service.name} · {service.duration_minutes} min
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Profissional *</Label>
              <Select
                value={form.professionalId}
                onValueChange={(professionalId) => setForm((form) => ({ ...form, professionalId }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Escolha o profissional" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleProfessionals.map((professional) => (
                    <SelectItem key={professional.id} value={professional.id}>
                      {professional.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.serviceId && (
            <fieldset className="space-y-2 rounded-xl border p-3">
              <legend className="text-sm">Acrescentar serviços ao atendimento</legend>
              {services
                .filter((s) => s.id !== form.serviceId)
                .map((s) => (
                  <label className="flex gap-2 text-sm" key={s.id}>
                    <input
                      type="checkbox"
                      checked={form.extraServiceIds.includes(s.id)}
                      disabled={
                        !form.extraServiceIds.includes(s.id) && form.extraServiceIds.length >= 5
                      }
                      onChange={(e) =>
                        setForm((form) => ({
                          ...form,
                          extraServiceIds: e.target.checked
                            ? [...form.extraServiceIds, s.id]
                            : form.extraServiceIds.filter((id) => id !== s.id),
                          professionalId: "",
                        }))
                      }
                    />
                    {s.name} · {s.duration_minutes} min
                  </label>
                ))}
              <p className="text-xs text-muted-foreground">
                Duração total: {selectedService?.duration_minutes ?? 0} minutos
              </p>
            </fieldset>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Quantidade de visitas</Label>
              <Input
                type="number"
                min="1"
                max="12"
                value={form.occurrences}
                onChange={(e) =>
                  setForm((form) => ({ ...form, occurrences: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <Label>Repetir a cada</Label>
              <select
                className="w-full rounded border p-2"
                value={form.intervalWeeks}
                onChange={(e) =>
                  setForm((form) => ({ ...form, intervalWeeks: Number(e.target.value) }))
                }
              >
                <option value="1">1 semana</option>
                <option value="2">2 semanas</option>
                <option value="4">4 semanas</option>
              </select>
            </div>
          </div>
          {form.occurrences > 1 && (
            <p className="text-xs text-muted-foreground">
              Todas as {form.occurrences} visitas usam os mesmos serviços, profissional e horário.
              Se alguma data estiver ocupada, nenhuma será criada; ajuste a sequência. Depois, cada
              visita pode ser alterada individualmente.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data *</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(event) => setForm((form) => ({ ...form, date: event.target.value }))}
              />
            </div>
            <div>
              <Label>Horário *</Label>
              <Input
                type="time"
                value={form.time}
                onChange={(event) => setForm((form) => ({ ...form, time: event.target.value }))}
              />
            </div>
          </div>

          <div>
            <Label>Observação</Label>
            <Input
              value={form.notes}
              onChange={(event) => setForm((form) => ({ ...form, notes: event.target.value }))}
              placeholder="Preferências ou observações do atendimento"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => create.mutate()}
            disabled={
              create.isPending ||
              !form.customerId ||
              !form.serviceId ||
              !form.professionalId ||
              !form.date ||
              !form.time
            }
            className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          >
            {create.isPending ? "Agendando..." : "Criar agendamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
