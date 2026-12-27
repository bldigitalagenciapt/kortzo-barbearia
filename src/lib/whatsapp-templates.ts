export const WHATSAPP_EVENT_KEYS = [
  "appointment_created",
  "appointment_rescheduled",
  "reminder_24h",
  "reminder_2h",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type WhatsAppEventKey = (typeof WHATSAPP_EVENT_KEYS)[number];

export type WhatsAppTemplate = {
  event_key: WhatsAppEventKey;
  name: string;
  content: string;
  active: boolean;
  delay_minutes: number;
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    event_key: "appointment_created",
    name: "Agendamento criado",
    content:
      "Oi, {{cliente}}! Seu horário na {{barbearia}} foi reservado para {{data}} às {{hora}}, com {{profissional}}. Serviço: {{servico}}. Confirme ou cancele aqui: {{link_confirmacao}}",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "appointment_rescheduled",
    name: "Horário alterado",
    content:
      "Pronto, {{cliente}}! Seu horário na {{barbearia}} foi alterado para {{data}} às {{hora}}, com {{profissional}}. Serviço: {{servico}}. Confirme ou cancele aqui: {{link_confirmacao}}",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "reminder_24h",
    name: "Lembrete de 24 horas",
    content:
      "Oi, {{cliente}}! Passando para lembrar que seu horário na {{barbearia}} é amanhã, {{data}}, às {{hora}}. Confirme ou cancele: {{link_confirmacao}}",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "reminder_2h",
    name: "Lembrete de 2 horas",
    content:
      "Oi, {{cliente}}! Seu atendimento na {{barbearia}} começa às {{hora}}. Estamos te esperando!",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "confirmed",
    name: "Confirmação recebida",
    content:
      "Perfeito, {{cliente}}! Seu horário de {{servico}} está confirmado para {{data}} às {{hora}}. Até lá!",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "in_progress",
    name: "Atendimento iniciado",
    content: "{{cliente}}, seu atendimento na {{barbearia}} foi iniciado. Seja bem-vindo!",
    active: false,
    delay_minutes: 0,
  },
  {
    event_key: "completed",
    name: "Atendimento concluído",
    content:
      "Obrigado pela visita, {{cliente}}! Foi um prazer te receber na {{barbearia}}. Quando quiser voltar, agende pelo nosso link.",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "cancelled",
    name: "Agendamento cancelado",
    content:
      "Oi, {{cliente}}. Seu horário de {{servico}} em {{data}} às {{hora}} foi cancelado. Fale conosco se quiser reagendar.",
    active: true,
    delay_minutes: 0,
  },
  {
    event_key: "no_show",
    name: "Cliente não compareceu",
    content:
      "Oi, {{cliente}}! Sentimos sua falta hoje na {{barbearia}}. Quando quiser, fale conosco para escolher um novo horário.",
    active: false,
    delay_minutes: 0,
  },
];

export const WHATSAPP_TEMPLATE_VARIABLES = [
  "{{cliente}}",
  "{{barbearia}}",
  "{{data}}",
  "{{hora}}",
  "{{servico}}",
  "{{profissional}}",
  "{{link_confirmacao}}",
] as const;

export function mergeWhatsAppTemplates(saved: Partial<WhatsAppTemplate>[] | null | undefined) {
  const byKey = new Map((saved ?? []).map((template) => [template.event_key, template]));
  return DEFAULT_WHATSAPP_TEMPLATES.map((template) => ({
    ...template,
    ...(byKey.get(template.event_key) ?? {}),
  }));
}

export function renderWhatsAppTemplate(
  content: string,
  variables: Record<string, string | number | null | undefined>,
) {
  return Object.entries(variables).reduce(
    (message, [key, value]) => message.replaceAll(`{{${key}}}`, String(value ?? "")),
    content,
  );
}
