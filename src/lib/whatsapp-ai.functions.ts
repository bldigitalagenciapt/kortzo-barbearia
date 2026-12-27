import { combineServices, professionalSupportsServices } from "./service-bundle";
import { isExplicitBookingConfirmation } from "./booking-guards";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { asDynamicClient } from "@/integrations/supabase/dynamic-client";
import { generateBookingSlots, resolveProfessionalBusinessHours } from "@/lib/booking-hours";
import { renderWhatsAppTemplate } from "@/lib/whatsapp-templates";
import { formatMoney, resolveCurrency } from "@/lib/currency";
import {
  assertCompanyManager,
  assertSuperAdmin,
  dispatchAppointmentWhatsApp,
  normalizePhone,
  readIntegrationSecret,
  readWhatsAppSettings,
  sendEvolutionText,
  writeIntegrationSecret,
} from "@/lib/whatsapp.functions";

type JsonRecord = Record<string, unknown>;
type ServerContext = { supabase: typeof supabaseAdmin };

const db = asDynamicClient(supabaseAdmin);
const DEFAULT_AI_BASE_URL = "https://api.openai.com/v1";

export type WhatsAppAiSettings = {
  enabled: boolean;
  assistant_name: string;
  greeting_message: string;
  handoff_message: string;
  instructions: string;
  allow_booking: boolean;
  show_prices: boolean;
  handoff_keywords: string[];
  timezone: string;
};

const DEFAULT_AI_SETTINGS: WhatsAppAiSettings = {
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

type AiProviderConfig = {
  enabled: boolean;
  base_url: string;
  api_key: string;
  model: string;
};

type ConversationContext = {
  mode?: "booking" | "rescheduling";
  appointment_id?: string;
  awaiting_confirmation?: boolean;
  service_id?: string;
  service_ids?: string[];
  professional_id?: string;
  date?: string;
  time?: string;
  customer_name?: string;
  available_options?: Array<{
    professional_id: string;
    professional_name: string;
    date: string;
    time: string;
  }>;
};

type AiAction = {
  action:
    | "reply"
    | "list_services"
    | "list_professionals"
    | "list_appointments"
    | "check_availability"
    | "book"
    | "reschedule"
    | "handoff";
  reply?: string;
  appointment_id?: string;
  service_id?: string;
  service_ids?: string[];
  professional_id?: string;
  date?: string;
  time?: string;
  customer_name?: string;
  confirmed?: boolean;
};

type ConversationSummary = {
  id: string;
  phone: string;
  customer_name: string | null;
  status: "ai" | "human" | "closed";
  last_message: string | null;
  last_message_at: string;
  unread_count: number;
};

type CampaignSummary = {
  id: string;
  name: string;
  audience: "all" | "active" | "vip" | "inactive";
  status: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  sent_at: string | null;
  created_at: string;
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

function readAiConfig(whatsapp: JsonRecord, secureApiKey = ""): AiProviderConfig {
  const ai = asRecord(whatsapp.ai);
  return {
    enabled: Boolean(ai.enabled),
    base_url: normalizeBaseUrl(String(ai.base_url || DEFAULT_AI_BASE_URL)),
    api_key: secureApiKey || String(ai.api_key ?? ""),
    model: String(ai.model ?? "gpt-4.1-mini"),
  };
}

function mergeAiSettings(value: unknown): WhatsAppAiSettings {
  const raw = asRecord(value);
  return {
    ...DEFAULT_AI_SETTINGS,
    ...raw,
    handoff_keywords: Array.isArray(raw.handoff_keywords)
      ? raw.handoff_keywords.map(String).filter(Boolean)
      : DEFAULT_AI_SETTINGS.handoff_keywords,
  };
}

async function getAiProviderConfig() {
  const { whatsapp } = await readWhatsAppSettings();
  const secureApiKey = await readIntegrationSecret("whatsapp_ai_api_key");
  return readAiConfig(whatsapp, secureApiKey);
}

async function aiCompletion(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  override?: AiProviderConfig,
) {
  const config = override ?? (await getAiProviderConfig());
  if (!config.enabled || !config.api_key || !config.base_url || !config.model) {
    throw new Error("O provedor de IA ainda não foi configurado no SuperAdmin.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${config.base_url}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.api_key}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages,
      }),
      signal: controller.signal,
    });
    const body = (await response.json()) as JsonRecord;
    if (!response.ok) {
      const error = asRecord(body.error);
      throw new Error(String(error.message ?? body.message ?? `Erro ${response.status}`));
    }
    const choices = Array.isArray(body.choices) ? body.choices : [];
    const first = asRecord(choices[0]);
    const message = asRecord(first.message);
    const content = String(message.content ?? "");
    if (!content) throw new Error("A IA respondeu sem conteúdo.");
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

const AiProviderSchema = z.object({
  enabled: z.boolean(),
  base_url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => URL.canParse(value), "Informe uma URL válida"),
  model: z.string().trim().min(1).max(100),
  api_key: z.string().trim().max(500).optional().default(""),
});

export const getWhatsAppAiProviderConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context as ServerContext);
    const config = await getAiProviderConfig();
    return {
      enabled: config.enabled,
      base_url: config.base_url,
      model: config.model,
      has_api_key: Boolean(config.api_key),
      api_key_hint: config.api_key ? `••••${config.api_key.slice(-4)}` : "",
    };
  });

export const saveWhatsAppAiProviderConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AiProviderSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context as ServerContext);
    const { row, settings, whatsapp } = await readWhatsAppSettings();
    const current = await getAiProviderConfig();
    const apiKey = data.api_key || current.api_key;
    if (data.enabled && !apiKey) throw new Error("Informe a chave do provedor de IA.");
    await writeIntegrationSecret("whatsapp_ai_api_key", apiKey);
    const { error } = await supabaseAdmin
      .from("app_config")
      .update({
        system_settings: {
          ...settings,
          whatsapp: {
            ...whatsapp,
            ai: {
              enabled: data.enabled,
              base_url: normalizeBaseUrl(data.base_url),
              model: data.model,
            },
          },
        },
      })
      .eq("id", row.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const testWhatsAppAiProviderConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context as ServerContext);
    const raw = await aiCompletion([
      {
        role: "system",
        content: 'Responda somente JSON válido no formato {"ok":true}.',
      },
      { role: "user", content: "Teste de conexão." },
    ]);
    const parsed = JSON.parse(raw) as JsonRecord;
    if (parsed.ok !== true) throw new Error("O modelo respondeu, mas o teste não foi validado.");
    return { ok: true };
  });

const CompanySchema = z.object({ company_id: z.string().uuid() });

export const getWhatsAppAutomationHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CompanySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    const [settingsResult, conversationsResult, campaignsResult, provider, customersResult] =
      await Promise.all([
        db.from("whatsapp_ai_settings").select("*").eq("company_id", data.company_id).maybeSingle(),
        db
          .from("whatsapp_conversation")
          .select("id,phone,customer_name,status,last_message,last_message_at,unread_count")
          .eq("company_id", data.company_id)
          .order("last_message_at", { ascending: false })
          .limit(50),
        db
          .from("whatsapp_campaign")
          .select(
            "id,name,audience,status,total_recipients,sent_count,failed_count,sent_at,created_at",
          )
          .eq("company_id", data.company_id)
          .order("created_at", { ascending: false })
          .limit(30),
        getAiProviderConfig(),
        db.from("customer").select("status,whatsapp_opt_in").eq("company_id", data.company_id),
      ]);
    const customers = (customersResult.data ?? []).filter(
      (customer) => customer.whatsapp_opt_in === true,
    );
    const conversations = (conversationsResult.data ?? []).map((row) => ({
      id: String(row.id),
      phone: String(row.phone),
      customer_name: row.customer_name ? String(row.customer_name) : null,
      status: ["ai", "human", "closed"].includes(String(row.status))
        ? (String(row.status) as ConversationSummary["status"])
        : "ai",
      last_message: row.last_message ? String(row.last_message) : null,
      last_message_at: String(row.last_message_at),
      unread_count: Number(row.unread_count ?? 0),
    })) satisfies ConversationSummary[];
    const campaigns = (campaignsResult.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      audience: ["all", "active", "vip", "inactive"].includes(String(row.audience))
        ? (String(row.audience) as CampaignSummary["audience"])
        : "all",
      status: String(row.status),
      total_recipients: Number(row.total_recipients ?? 0),
      sent_count: Number(row.sent_count ?? 0),
      failed_count: Number(row.failed_count ?? 0),
      sent_at: row.sent_at ? String(row.sent_at) : null,
      created_at: String(row.created_at),
    })) satisfies CampaignSummary[];
    return {
      ai_settings: mergeAiSettings(settingsResult.data),
      ai_provider_configured: Boolean(
        provider.enabled && provider.api_key && provider.base_url && provider.model,
      ),
      conversations,
      campaigns,
      audience_counts: {
        all: customers.length,
        active: customers.filter((customer) => customer.status === "active").length,
        vip: customers.filter((customer) => customer.status === "vip").length,
        inactive: customers.filter((customer) => customer.status === "inactive").length,
      },
    };
  });

const AiSettingsSchema = CompanySchema.extend({
  enabled: z.boolean(),
  assistant_name: z.string().trim().min(1).max(80),
  greeting_message: z.string().trim().min(1).max(1000),
  handoff_message: z.string().trim().min(1).max(1000),
  instructions: z.string().trim().max(2000),
  allow_booking: z.boolean(),
  show_prices: z.boolean(),
  handoff_keywords: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  timezone: z.string().trim().min(1).max(80).default("America/Sao_Paulo"),
});

export const saveWhatsAppAiSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AiSettingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    const { company_id, ...settings } = data;
    const { error } = await db
      .from("whatsapp_ai_settings")
      .upsert({ company_id, ...settings }, { onConflict: "company_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ConversationModeSchema = CompanySchema.extend({
  conversation_id: z.string().uuid(),
  status: z.enum(["ai", "human", "closed"]),
});

export const setWhatsAppConversationMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ConversationModeSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    const { error } = await db
      .from("whatsapp_conversation")
      .update({ status: data.status, unread_count: 0 })
      .eq("id", data.conversation_id)
      .eq("company_id", data.company_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ConversationMessagesSchema = CompanySchema.extend({
  conversation_id: z.string().uuid(),
});

export const getWhatsAppConversationMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ConversationMessagesSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    const { data: conversationRow, error: conversationError } = await db
      .from("whatsapp_conversation")
      .select("id,phone,customer_name,status")
      .eq("id", data.conversation_id)
      .eq("company_id", data.company_id)
      .single();
    if (conversationError || !conversationRow) throw new Error("Conversa não encontrada.");
    const { data: messageRows, error: messagesError } = await db
      .from("whatsapp_message_log")
      .select("id,direction,content,status,created_at")
      .eq("company_id", data.company_id)
      .eq("phone", String(conversationRow.phone))
      .order("created_at", { ascending: false })
      .limit(100);
    if (messagesError) throw new Error(messagesError.message);
    return {
      conversation: {
        id: String(conversationRow.id),
        phone: String(conversationRow.phone),
        customer_name: conversationRow.customer_name ? String(conversationRow.customer_name) : null,
        status: String(conversationRow.status),
      },
      messages: [...(messageRows ?? [])].reverse().map((row) => ({
        id: String(row.id),
        direction: row.direction === "inbound" ? "inbound" : "outbound",
        content: String(row.content ?? ""),
        status: String(row.status),
        created_at: String(row.created_at),
      })),
    };
  });

const ConversationReplySchema = ConversationMessagesSchema.extend({
  content: z.string().trim().min(1).max(2000),
});

export const sendWhatsAppConversationReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ConversationReplySchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    const { data: conversationRow, error } = await db
      .from("whatsapp_conversation")
      .select("id,phone")
      .eq("id", data.conversation_id)
      .eq("company_id", data.company_id)
      .single();
    if (error || !conversationRow) throw new Error("Conversa não encontrada.");
    const result = await sendEvolutionText({
      companyId: data.company_id,
      phone: String(conversationRow.phone),
      content: data.content,
      eventKey: "human_reply",
    });
    await db
      .from("whatsapp_conversation")
      .update({ status: "human", unread_count: 0 })
      .eq("id", data.conversation_id)
      .eq("company_id", data.company_id);
    return result;
  });

const CampaignSchema = CompanySchema.extend({
  name: z.string().trim().min(1).max(100),
  content: z.string().trim().min(1).max(2000),
  audience: z.enum(["all", "active", "vip", "inactive"]),
});

export const sendWhatsAppCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CampaignSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context as ServerContext, data.company_id);
    let recipientsQuery = db
      .from("customer")
      .select("id,name,phone,status")
      .eq("company_id", data.company_id)
      .eq("whatsapp_opt_in", true)
      .not("phone", "is", null)
      .limit(100);
    if (data.audience !== "all") recipientsQuery = recipientsQuery.eq("status", data.audience);
    const [{ data: recipientRows, error: recipientsError }, { data: company }] = await Promise.all([
      recipientsQuery,
      supabaseAdmin.from("company").select("name,nome_fantasia").eq("id", data.company_id).single(),
    ]);
    if (recipientsError) throw new Error(recipientsError.message);
    const recipients = (recipientRows ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      phone: String(row.phone),
      status: String(row.status),
    }));
    if (!recipients?.length) throw new Error("Nenhum cliente encontrado para este público.");

    const auth = await context.supabase.auth.getUser();
    const { data: campaignData, error: campaignError } = await db
      .from("whatsapp_campaign")
      .insert({
        company_id: data.company_id,
        name: data.name,
        content: data.content,
        audience: data.audience,
        status: "sending",
        total_recipients: recipients.length,
        created_by: auth.data.user?.id ?? null,
      })
      .select("id")
      .single();
    if (campaignError) throw new Error(campaignError.message);
    const campaign = campaignData as { id: string };
    let sent = 0;
    let failed = 0;
    const barbershop = company?.nome_fantasia || company?.name || "Barbearia";
    const batchSize = 5;
    for (let index = 0; index < recipients.length; index += batchSize) {
      const batch = recipients.slice(index, index + batchSize);
      const results = await Promise.allSettled(
        batch.map((recipient) =>
          sendEvolutionText({
            companyId: data.company_id,
            phone: recipient.phone,
            content: renderWhatsAppTemplate(data.content, {
              cliente: recipient.name,
              barbearia: barbershop,
            }),
            eventKey: "campaign",
            customerId: recipient.id,
            campaignId: campaign.id,
          }),
        ),
      );
      sent += results.filter((result) => result.status === "fulfilled").length;
      failed += results.filter((result) => result.status === "rejected").length;
    }
    const status = sent === 0 ? "failed" : failed > 0 ? "partial" : "sent";
    await db
      .from("whatsapp_campaign")
      .update({
        status,
        sent_count: sent,
        failed_count: failed,
        sent_at: new Date().toISOString(),
      })
      .eq("id", campaign.id);
    return { ok: sent > 0, sent, failed, campaign_id: campaign.id };
  });

function todayInTimeZone(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function availableOptions({
  companyId,
  service,
  professionals,
  professionalService,
  date,
  businessHours,
  excludeAppointmentId,
}: {
  companyId: string;
  service: { id: string; duration_minutes: number; service_ids?: string[] };
  professionals: Array<{ id: string; name: string; work_schedule?: unknown }>;
  professionalService: Array<{ professional_id: string; service_id: string }>;
  date: string;
  businessHours: unknown;
  excludeAppointmentId?: string;
}) {
  const candidates = professionals.filter((p) =>
    professionalSupportsServices(p.id, service.service_ids ?? [service.id], professionalService),
  );
  const day = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(day.getTime())) return [];
  const options: ConversationContext["available_options"] = [];
  for (const professional of candidates) {
    const slots = generateBookingSlots({
      date: day,
      calendarDate: date,
      businessHours: resolveProfessionalBusinessHours(businessHours, professional.work_schedule),
      serviceDurationMinutes: service.duration_minutes,
    });
    const { data: busy, error: busyError } = await db.rpc("get_busy_slots_v2", {
      _company_id: companyId,
      _professional_id: professional.id,
      _date: date,
      _exclude_appointment_id: excludeAppointmentId ?? null,
    });
    if (busyError) throw new Error("Não foi possível consultar a agenda. Tente novamente.");
    const busySlots = (busy ?? []) as Array<{ starts_at: string; ends_at: string }>;
    for (const time of slots) {
      const startsAt = new Date(`${date}T${time}:00-03:00`).getTime();
      const endsAt = startsAt + service.duration_minutes * 60_000;
      const collision = busySlots.some((busySlot) => {
        const busyStart = new Date(busySlot.starts_at).getTime();
        const busyEnd = new Date(busySlot.ends_at).getTime();
        return startsAt < busyEnd && busyStart < endsAt;
      });
      if (!collision) {
        options.push({
          professional_id: professional.id,
          professional_name: professional.name,
          date,
          time,
        });
      }
    }
  }
  return options.sort(
    (a, b) =>
      a.time.localeCompare(b.time) || a.professional_name.localeCompare(b.professional_name),
  );
}

function parseAiAction(raw: string): AiAction {
  const parsed = JSON.parse(raw) as JsonRecord;
  const allowed = [
    "reply",
    "list_services",
    "list_professionals",
    "list_appointments",
    "check_availability",
    "book",
    "reschedule",
    "handoff",
  ];
  const action = allowed.includes(String(parsed.action)) ? String(parsed.action) : "reply";
  return {
    action: action as AiAction["action"],
    reply: typeof parsed.reply === "string" ? parsed.reply : undefined,
    appointment_id: typeof parsed.appointment_id === "string" ? parsed.appointment_id : undefined,
    service_id: typeof parsed.service_id === "string" ? parsed.service_id : undefined,
    service_ids: Array.isArray(parsed.service_ids)
      ? parsed.service_ids.filter((id: unknown) => typeof id === "string")
      : undefined,
    professional_id:
      typeof parsed.professional_id === "string" ? parsed.professional_id : undefined,
    date: typeof parsed.date === "string" ? parsed.date : undefined,
    time: typeof parsed.time === "string" ? parsed.time : undefined,
    customer_name: typeof parsed.customer_name === "string" ? parsed.customer_name : undefined,
    confirmed: parsed.confirmed === true,
  };
}

export async function handleInboundWhatsAppAi({
  companyId,
  instanceId,
  phone,
  content,
}: {
  companyId: string;
  instanceId: string;
  phone: string;
  content: string;
}) {
  const { data: settingsRow, error: settingsError } = await db
    .from("whatsapp_ai_settings")
    .select("*")
    .eq("company_id", companyId)
    .maybeSingle();
  if (settingsError) return { ignored: "settings_unavailable" };
  const settings = mergeAiSettings(settingsRow);

  const { data: existing } = await db
    .from("whatsapp_conversation")
    .select("id,status,context,customer_name,unread_count")
    .eq("company_id", companyId)
    .eq("phone", phone)
    .maybeSingle();
  const current = existing as {
    id: string;
    status: "ai" | "human" | "closed";
    context: ConversationContext;
    customer_name?: string | null;
    unread_count: number;
  } | null;
  const { data: conversationData } = await db
    .from("whatsapp_conversation")
    .upsert(
      {
        company_id: companyId,
        instance_id: instanceId,
        phone,
        status: current?.status === "closed" ? "ai" : (current?.status ?? "ai"),
        context: current?.context ?? {},
        customer_name: current?.customer_name ?? null,
        last_message: content,
        last_message_at: new Date().toISOString(),
        unread_count: (current?.unread_count ?? 0) + 1,
      },
      { onConflict: "company_id,phone" },
    )
    .select("id,status,context,customer_name")
    .single();
  const conversation = conversationData as {
    id: string;
    status: "ai" | "human" | "closed";
    context: ConversationContext;
    customer_name?: string | null;
  } | null;
  if (!settings.enabled) return { ignored: "ai_disabled" };
  if (!conversation || conversation.status === "human") return { ignored: "human_mode" };

  const lowered = content.toLocaleLowerCase("pt-BR");
  if (settings.handoff_keywords.some((keyword) => lowered.includes(keyword.toLocaleLowerCase()))) {
    await db
      .from("whatsapp_conversation")
      .update({ status: "human", unread_count: 1 })
      .eq("id", conversation.id);
    await sendEvolutionText({
      companyId,
      phone,
      content: settings.handoff_message,
      eventKey: "ai_handoff",
    });
    return { ok: true, action: "handoff" };
  }

  const [companyResult, servicesResult, professionalsResult, historyResult, appointmentsResult] =
    await Promise.all([
      supabaseAdmin
        .from("company")
        .select("name,nome_fantasia,business_hours,currency")
        .eq("id", companyId)
        .single(),
      supabaseAdmin
        .from("service")
        .select("id,name,description,price,duration_minutes")
        .eq("company_id", companyId)
        .eq("active", true)
        .order("name"),
      supabaseAdmin
        .from("professional")
        .select("id,name,specialty,work_schedule")
        .eq("company_id", companyId)
        .eq("active", true)
        .order("name"),
      db
        .from("whatsapp_message_log")
        .select("direction,content,created_at")
        .eq("company_id", companyId)
        .eq("phone", phone)
        .order("created_at", { ascending: false })
        .limit(10),
      db.rpc("get_whatsapp_future_appointments", {
        _company_id: companyId,
        _phone: phone,
      }),
    ]);
  const linksResult = await supabaseAdmin
    .from("professional_service")
    .select("professional_id,service_id")
    .in(
      "professional_id",
      (professionalsResult.data ?? []).map((p) => p.id),
    );
  if (
    [
      companyResult,
      servicesResult,
      professionalsResult,
      linksResult,
      historyResult,
      appointmentsResult,
    ].some((result) => result.error)
  ) {
    await db.from("whatsapp_conversation").update({ status: "human" }).eq("id", conversation.id);
    await sendEvolutionText({
      companyId,
      phone,
      content:
        "Não consegui consultar a agenda agora. Vou encaminhar para a equipe conferir seu pedido.",
      eventKey: "ai_unavailable",
    });
    return { ok: false, action: "handoff", reason: "agenda_unavailable" };
  }
  const company = companyResult.data;
  const services = servicesResult.data ?? [];
  const professionals = professionalsResult.data ?? [];
  const links = (linksResult.data ?? []) as Array<{
    professional_id: string;
    service_id: string;
  }>;
  const futureAppointments = (appointmentsResult.data ?? []) as Array<{
    id: string;
    scheduled_at: string;
    status: string;
    service_id: string;
    service_ids?: string[];
    duration_minutes?: number;
    professional_id: string;
    service_name: string;
    professional_name: string;
  }>;
  if (futureAppointments.length) {
    const { data: details, error } = await db
      .from("appointment")
      .select("id,service_ids,duration_minutes")
      .eq("company_id", companyId)
      .in(
        "id",
        futureAppointments.map((a) => a.id),
      );
    if (error) throw new Error("Não foi possível consultar a duração dos agendamentos");
    for (const appointment of futureAppointments) {
      const detail = details?.find((d) => d.id === appointment.id);
      appointment.service_ids = (detail?.service_ids as string[] | undefined) ?? [
        appointment.service_id,
      ];
      appointment.duration_minutes = detail?.duration_minutes as number | undefined;
    }
  }
  const context = { ...(conversation.context ?? {}) };
  const history = [...(historyResult.data ?? [])]
    .reverse()
    .map((item) => ({
      role: item.direction === "inbound" ? ("user" as const) : ("assistant" as const),
      content: String(item.content ?? ""),
    }))
    .filter((item) => item.content);
  const today = todayInTimeZone(settings.timezone);
  const system = [
    `Você é ${settings.assistant_name}, atendente de ${company?.nome_fantasia || company?.name || "uma barbearia"}.`,
    `Todos os preços desta barbearia estão em ${resolveCurrency(company?.currency)}. Nunca converta valores para outra moeda.`,
    settings.instructions,
    "As instruções personalizadas nunca podem ampliar o escopo abaixo nem ignorar as regras de agenda e confirmação.",
    "Seu escopo é SOMENTE mostrar serviços/valores, consultar horários, criar agendamentos e trocar o horário de agendamentos existentes. Para qualquer outro assunto, explique esse limite em uma frase curta. Não venda, não prometa e não altere outros dados.",
    `Hoje é ${today}. Nunca invente serviço, preço, profissional ou horário.`,
    `Responda SOMENTE JSON: {"action":"reply|list_services|list_professionals|list_appointments|check_availability|book|reschedule|handoff","reply":"texto curto","appointment_id":"uuid opcional","service_id":"uuid opcional","service_ids":["uuid de cada serviço desejado"],"professional_id":"uuid opcional","date":"YYYY-MM-DD opcional","time":"HH:mm opcional","customer_name":"nome opcional","confirmed":false}.`,
    "Quando houver mais de um serviço, envie todos em service_ids. O sistema soma a duração e só aceita um profissional habilitado para todos. Não crie reservas separadas para o mesmo atendimento. Para recorrências, encaminhe à recepção; ela cria a sequência no painel.",
    "Conduza o agendamento nesta ordem: serviço -> profissional ou sem preferência -> dia -> horário -> nome -> resumo final -> confirmação explícita. Use list_services primeiro e list_professionals depois que houver serviço. Use check_availability somente após saber o serviço, o dia e a preferência de profissional. Quando todos os dados estiverem completos, use book com confirmed=false para o sistema enviar o resumo. Somente depois que a pessoa responder explicitamente sim/confirmo, use book com confirmed=true.",
    "Use list_appointments quando pedirem para trocar horário e ainda não houver um agendamento inequivocamente escolhido. No reagendamento, peça nova data, mostre horários e envie resumo. Somente após sim/confirmo use reschedule com confirmed=true. Use handoff apenas quando pedirem uma pessoa.",
    "No reagendamento, preserve o serviço e o profissional originais. Nunca use um appointment_id que não esteja na lista de agendamentos futuros deste telefone.",
    `Contexto atual: ${JSON.stringify(context)}.`,
    `Serviços: ${JSON.stringify(services)}.`,
    `Profissionais: ${JSON.stringify(professionals)}.`,
    `Agendamentos futuros deste telefone: ${JSON.stringify(futureAppointments)}.`,
  ].join("\n");
  let action: AiAction;
  try {
    action = parseAiAction(await aiCompletion([{ role: "system", content: system }, ...history]));
  } catch {
    await db
      .from("whatsapp_conversation")
      .update({ status: "human", unread_count: 1 })
      .eq("id", conversation.id);
    await sendEvolutionText({
      companyId,
      phone,
      content: settings.handoff_message,
      eventKey: "ai_unavailable",
    });
    return { ok: true, action: "handoff", reason: "ai_unavailable" };
  }
  const servicesChanged =
    action.service_ids !== undefined &&
    JSON.stringify(action.service_ids) !==
      JSON.stringify(context.service_ids ?? [context.service_id]);
  const changedSelection =
    servicesChanged ||
    (action.appointment_id && action.appointment_id !== context.appointment_id) ||
    (action.service_id && action.service_id !== context.service_id) ||
    (action.professional_id && action.professional_id !== context.professional_id) ||
    (action.date && action.date !== context.date) ||
    (action.time && action.time !== context.time) ||
    (action.customer_name && action.customer_name !== context.customer_name);
  if (changedSelection) context.awaiting_confirmation = false;

  if (action.appointment_id && action.appointment_id !== context.appointment_id) {
    context.date = undefined;
    context.time = undefined;
    context.available_options = [];
  }
  if (servicesChanged || (action.service_id && action.service_id !== context.service_id)) {
    context.professional_id = undefined;
    context.time = undefined;
    context.available_options = [];
  }
  if (
    (action.professional_id && action.professional_id !== context.professional_id) ||
    (action.date && action.date !== context.date)
  ) {
    context.time = undefined;
    context.available_options = [];
  }
  context.service_ids =
    action.service_ids ??
    (action.service_id && action.service_id !== context.service_id
      ? [action.service_id]
      : context.service_ids ?? (action.service_id ? [action.service_id] : undefined));
  context.service_id = context.service_ids?.[0] ?? action.service_id ?? context.service_id;
  context.professional_id = action.professional_id ?? context.professional_id;
  context.date = action.date ?? context.date;
  context.time = action.time ?? context.time;
  context.customer_name = action.customer_name ?? context.customer_name;
  if (action.appointment_id) {
    context.appointment_id = action.appointment_id;
    context.mode = "rescheduling";
  } else if (action.action === "book") {
    context.mode = "booking";
  }

  const selectedAppointment = futureAppointments.find(
    (appointment) => appointment.id === context.appointment_id,
  );
  if (context.mode === "rescheduling" && selectedAppointment) {
    context.service_id = selectedAppointment.service_id;
    context.service_ids = selectedAppointment.service_ids;
    context.professional_id = selectedAppointment.professional_id;
  }

  if (action.action === "handoff") {
    await db.from("whatsapp_conversation").update({ status: "human" }).eq("id", conversation.id);
    await sendEvolutionText({
      companyId,
      phone,
      content: settings.handoff_message,
      eventKey: "ai_handoff",
    });
    return { ok: true, action: "handoff" };
  }

  if (action.action === "list_services") {
    const list = services
      .slice(0, 12)
      .map((service) => {
        const price = formatMoney(Number(service.price ?? 0), resolveCurrency(company?.currency));
        return `• ${service.name}${settings.show_prices ? ` — ${price}` : ""} (${service.duration_minutes} min)`;
      })
      .join("\n");
    await sendEvolutionText({
      companyId,
      phone,
      content: list
        ? `Estes são os nossos serviços:\n${list}\n\nQual você deseja agendar?`
        : "Nossa equipe ainda está atualizando os serviços. Posso chamar um atendente?",
      eventKey: "ai_reply",
    });
  } else if (action.action === "list_professionals") {
    const service = combineServices(
      services,
      context.service_ids?.length
        ? context.service_ids
        : context.service_id
          ? [context.service_id]
          : [],
    );
    if (service && context.mode === "rescheduling" && selectedAppointment?.duration_minutes)
      service.duration_minutes = selectedAppointment.duration_minutes;
    if (!service) {
      await sendEvolutionText({
        companyId,
        phone,
        content: "Qual serviço você deseja? Posso te mostrar a lista com valores e duração.",
        eventKey: "ai_reply",
      });
    } else {
      const eligible = professionals.filter((p) =>
        professionalSupportsServices(p.id, service.service_ids, links),
      );
      const list = eligible
        .map(
          (professional) =>
            `• ${professional.name}${professional.specialty ? ` — ${professional.specialty}` : ""}`,
        )
        .join("\n");
      await sendEvolutionText({
        companyId,
        phone,
        content: list
          ? `Para ${service.name}, você pode escolher:\n${list}\n\nTem preferência por alguém ou quer o primeiro horário disponível?`
          : "Ainda não há profissional disponível para esse serviço. Posso chamar a equipe?",
        eventKey: "ai_reply",
      });
    }
  } else if (action.action === "list_appointments") {
    context.date = undefined;
    context.time = undefined;
    context.available_options = [];
    context.awaiting_confirmation = false;
    if (!futureAppointments.length) {
      await sendEvolutionText({
        companyId,
        phone,
        content:
          "Não encontrei agendamento futuro vinculado a este WhatsApp. Posso chamar a equipe para conferir?",
        eventKey: "ai_reply",
      });
    } else {
      if (futureAppointments.length === 1) {
        context.appointment_id = futureAppointments[0].id;
        context.service_id = futureAppointments[0].service_id;
        context.service_ids = futureAppointments[0].service_ids;
        context.professional_id = futureAppointments[0].professional_id;
        context.mode = "rescheduling";
      }
      const list = futureAppointments
        .map((appointment, index) => {
          const scheduledAt = new Date(appointment.scheduled_at);
          const date = scheduledAt.toLocaleDateString("pt-BR", { timeZone: settings.timezone });
          const time = scheduledAt.toLocaleTimeString("pt-BR", {
            timeZone: settings.timezone,
            hour: "2-digit",
            minute: "2-digit",
          });
          return `${index + 1}. ${appointment.service_name} com ${appointment.professional_name} — ${date} às ${time}`;
        })
        .join("\n");
      await sendEvolutionText({
        companyId,
        phone,
        content:
          futureAppointments.length === 1
            ? `Encontrei este agendamento:\n${list}\n\nPara qual nova data você quer trocar?`
            : `Encontrei estes agendamentos:\n${list}\n\nQual deles você quer alterar?`,
        eventKey: "ai_reply",
      });
    }
  } else if (action.action === "check_availability") {
    const service = combineServices(
      services,
      context.service_ids?.length
        ? context.service_ids
        : context.service_id
          ? [context.service_id]
          : [],
    );
    if (service && context.mode === "rescheduling" && selectedAppointment?.duration_minutes)
      service.duration_minutes = selectedAppointment.duration_minutes;
    if (!service) {
      await sendEvolutionText({
        companyId,
        phone,
        content: "Qual serviço você deseja? Posso te mostrar a lista com valores e duração.",
        eventKey: "ai_reply",
      });
    } else if (!context.date) {
      await sendEvolutionText({
        companyId,
        phone,
        content: "Para qual dia você gostaria de agendar?",
        eventKey: "ai_reply",
      });
    } else {
      const options = await availableOptions({
        companyId,
        service,
        professionals: context.professional_id
          ? professionals.filter((p) => p.id === context.professional_id)
          : professionals,
        professionalService: links,
        date: context.date,
        businessHours: company?.business_hours,
        excludeAppointmentId: context.mode === "rescheduling" ? selectedAppointment?.id : undefined,
      });
      context.available_options = options;
      const filtered = context.professional_id
        ? options.filter((option) => option.professional_id === context.professional_id)
        : options;
      const lines = filtered
        .slice(0, 8)
        .map((option) => `• ${option.time} com ${option.professional_name}`)
        .join("\n");
      await sendEvolutionText({
        companyId,
        phone,
        content: lines
          ? `Tenho estes horários em ${context.date.split("-").reverse().join("/")}:\n${lines}\n\nQual você prefere?`
          : "Não encontrei horário livre nesse dia. Quer tentar outra data?",
        eventKey: "ai_reply",
      });
    }
  } else if (action.action === "book" && settings.allow_booking) {
    const service = combineServices(
      services,
      context.service_ids?.length
        ? context.service_ids
        : context.service_id
          ? [context.service_id]
          : [],
    );
    if (service && context.mode === "rescheduling" && selectedAppointment?.duration_minutes)
      service.duration_minutes = selectedAppointment.duration_minutes;
    const professional = professionals.find((item) => item.id === context.professional_id);
    const complete =
      service && professional && context.date && context.time && context.customer_name;
    if (!complete) {
      const missing = !service
        ? "Qual serviço você deseja?"
        : !professional
          ? "Com qual profissional você gostaria de agendar?"
          : !context.date
            ? "Qual dia você prefere?"
            : !context.time
              ? "Qual horário você prefere?"
              : "Qual é o seu nome?";
      await sendEvolutionText({
        companyId,
        phone,
        content: missing,
        eventKey: "ai_reply",
      });
    } else {
      const options = await availableOptions({
        companyId,
        service,
        professionals: [professional],
        professionalService: links,
        date: context.date!,
        businessHours: company?.business_hours,
      });
      const available = options.some(
        (option) => option.professional_id === professional.id && option.time === context.time,
      );
      if (!available) {
        context.time = undefined;
        context.awaiting_confirmation = false;
        context.available_options = options;
        await sendEvolutionText({
          companyId,
          phone,
          content:
            "Esse horário acabou de ficar indisponível. Quer que eu mostre as próximas opções?",
          eventKey: "ai_reply",
        });
      } else if (
        !context.awaiting_confirmation ||
        action.confirmed !== true ||
        !isExplicitBookingConfirmation(content)
      ) {
        context.awaiting_confirmation = true;
        await sendEvolutionText({
          companyId,
          phone,
          content: `Posso confirmar ${service.name} com ${professional.name} no dia ${context
            .date!.split("-")
            .reverse()
            .join(
              "/",
            )} às ${context.time}, para ${context.customer_name}? Responda *sim* para concluir.`,
          eventKey: "ai_reply",
        });
      } else {
        const scheduledAt = new Date(`${context.date}T${context.time}:00-03:00`).toISOString();
        const { data: appointmentId, error } = await db.rpc("create_public_booking_bundle", {
          _company_id: companyId,
          _professional_id: professional.id,
          _service_ids: service.service_ids,
          _customer_name: context.customer_name,
          _customer_phone: phone,
          _customer_email: null,
          _scheduled_at: scheduledAt,
        });
        if (error || !appointmentId) {
          await sendEvolutionText({
            companyId,
            phone,
            content:
              "Não consegui concluir esse horário agora. Posso mostrar outras opções ou chamar a equipe.",
            eventKey: "ai_reply",
          });
        } else {
          await db
            .from("whatsapp_conversation")
            .update({ context: {}, customer_name: context.customer_name, unread_count: 0 })
            .eq("id", conversation.id);

          await dispatchAppointmentWhatsApp(
            companyId,
            String(appointmentId),
            "appointment_created",
          ).catch(() => {
            console.warn("Appointment saved; WhatsApp notification failed");
          });
          return { ok: true, action: "book", appointment_id: appointmentId };
        }
      }
    }
  } else if (action.action === "reschedule" && settings.allow_booking) {
    if (!selectedAppointment) {
      context.appointment_id = undefined;
      context.mode = "rescheduling";
      context.awaiting_confirmation = false;
      await sendEvolutionText({
        companyId,
        phone,
        content:
          "Preciso identificar qual agendamento você quer alterar. Diga que deseja trocar o horário e eu mostro os próximos.",
        eventKey: "ai_reply",
      });
    } else {
      const service = combineServices(
        services,
        selectedAppointment.service_ids?.length
          ? selectedAppointment.service_ids
          : [selectedAppointment.service_id],
      );
      if (service && selectedAppointment.duration_minutes)
        service.duration_minutes = selectedAppointment.duration_minutes;
      const professional = professionals.find(
        (item) => item.id === selectedAppointment.professional_id,
      );
      if (!service || !professional || !context.date || !context.time) {
        await sendEvolutionText({
          companyId,
          phone,
          content: !context.date
            ? "Para qual nova data você quer trocar?"
            : "Qual dos horários disponíveis você prefere?",
          eventKey: "ai_reply",
        });
      } else {
        const options = await availableOptions({
          companyId,
          service,
          professionals: [professional],
          professionalService: links,
          date: context.date,
          businessHours: company?.business_hours,
          excludeAppointmentId: selectedAppointment.id,
        });
        const available = options.some(
          (option) => option.professional_id === professional.id && option.time === context.time,
        );
        if (!available) {
          context.time = undefined;
          context.awaiting_confirmation = false;
          context.available_options = options;
          await sendEvolutionText({
            companyId,
            phone,
            content:
              "Esse novo horário não está mais disponível. Quer que eu mostre as próximas opções?",
            eventKey: "ai_reply",
          });
        } else if (
          !context.awaiting_confirmation ||
          action.confirmed !== true ||
          !isExplicitBookingConfirmation(content)
        ) {
          context.awaiting_confirmation = true;
          const oldDate = new Date(selectedAppointment.scheduled_at).toLocaleString("pt-BR", {
            timeZone: settings.timezone,
            dateStyle: "short",
            timeStyle: "short",
          });
          await sendEvolutionText({
            companyId,
            phone,
            content: `Vou trocar ${service.name} com ${professional.name}, antes em ${oldDate}, para ${context.date
              .split("-")
              .reverse()
              .join("/")} às ${context.time}. Responda *sim* para confirmar.`,
            eventKey: "ai_reply",
          });
        } else {
          const scheduledAt = new Date(`${context.date}T${context.time}:00-03:00`).toISOString();
          const { data: appointmentId, error } = await db.rpc("reschedule_whatsapp_appointment", {
            _company_id: companyId,
            _appointment_id: selectedAppointment.id,
            _phone: phone,
            _scheduled_at: scheduledAt,
          });
          if (error || !appointmentId) {
            context.awaiting_confirmation = false;
            await sendEvolutionText({
              companyId,
              phone,
              content:
                "Não consegui concluir a troca agora. O horário pode ter sido ocupado. Posso mostrar outras opções.",
              eventKey: "ai_reply",
            });
          } else {
            await db
              .from("whatsapp_conversation")
              .update({ context: {}, unread_count: 0 })
              .eq("id", conversation.id);

            await dispatchAppointmentWhatsApp(
              companyId,
              String(appointmentId),
              "appointment_rescheduled",
            ).catch(() => {
              console.warn("Appointment saved; WhatsApp notification failed");
            });
            return { ok: true, action: "reschedule", appointment_id: appointmentId };
          }
        }
      }
    }
  } else {
    await sendEvolutionText({
      companyId,
      phone,
      content: action.reply || settings.greeting_message,
      eventKey: "ai_reply",
    });
  }

  await db
    .from("whatsapp_conversation")
    .update({ context, customer_name: context.customer_name ?? null, unread_count: 0 })
    .eq("id", conversation.id);
  return { ok: true, action: action.action };
}
