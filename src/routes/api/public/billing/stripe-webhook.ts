import { createFileRoute } from "@tanstack/react-router";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, stripe-signature",
} as const;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function mapStripeSubStatus(
  stripeStatus: string | undefined,
): {
  sub: "active" | "canceled" | "past_due" | "trialing" | "paused";
  company: "ativo" | "inadimplente" | "suspenso" | "cancelado" | "trial";
} {
  switch (stripeStatus) {
    case "active":
      return { sub: "active", company: "ativo" };
    case "trialing":
      return { sub: "trialing", company: "trial" };
    case "past_due":
    case "unpaid":
    case "incomplete":
      return { sub: "past_due", company: "inadimplente" };
    case "paused":
      return { sub: "paused", company: "suspenso" };
    case "canceled":
    case "incomplete_expired":
    default:
      return { sub: "canceled", company: "cancelado" };
  }
}

function toIsoFromUnix(ts: unknown): string | null {
  const n = typeof ts === "number" ? ts : Number(ts);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

export const Route = createFileRoute("/api/public/billing/stripe-webhook")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        const [{ supabaseAdmin }, { verifyStripeWebhookSignature }] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/billing/stripe.server"),
        ]);

        const webhookSecret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim();
        if (!webhookSecret) {
          return json(500, { ok: false, error: "STRIPE_WEBHOOK_SECRET não configurada" });
        }

        const rawBody = await request.text();
        const sigHeader = request.headers.get("stripe-signature");

        if (!verifyStripeWebhookSignature(rawBody, sigHeader, webhookSecret)) {
          return json(401, { ok: false, error: "Assinatura Stripe inválida" });
        }

        let event: any;
        try {
          event = JSON.parse(rawBody);
        } catch {
          return json(400, { ok: false, error: "Payload JSON inválido" });
        }

        const eventType = String(event?.type ?? "unknown");
        const obj = event?.data?.object ?? {};

        const metadata = obj?.metadata ?? obj?.subscription_details?.metadata ?? {};
        let companyId: string | null =
          metadata?.company_id || obj?.client_reference_id || null;
        const planIdFromMeta: string | null = metadata?.plan_id || null;
        const planSlugFromMeta: string | null = metadata?.plan_slug || null;

        const externalCustomerId: string | null =
          typeof obj?.customer === "string" ? obj.customer : obj?.customer?.id ?? null;
        const externalSubscriptionId: string | null =
          eventType.startsWith("customer.subscription.")
            ? obj?.id ?? null
            : typeof obj?.subscription === "string"
              ? obj.subscription
              : obj?.subscription?.id ?? null;

        const buyerEmail: string | null = (
          obj?.customer_details?.email ||
          obj?.customer_email ||
          null
        )?.toLowerCase() ?? null;

        // Resolve companyId by existing subscription if not in metadata
        if (!companyId && (externalSubscriptionId || externalCustomerId)) {
          const query = supabaseAdmin.from("subscription").select("company_id");
          const { data: foundSub } = externalSubscriptionId
            ? await query.eq("external_subscription_id", externalSubscriptionId).maybeSingle()
            : await query.eq("external_customer_id", externalCustomerId!).maybeSingle();
          if (foundSub?.company_id) companyId = foundSub.company_id;
        }

        // Fallback: resolve companyId by buyerEmail
        if (!companyId && buyerEmail) {
          const { data: cu } = await supabaseAdmin
            .from("company_user")
            .select("company_id")
            .ilike("email", buyerEmail)
            .eq("ativo", true)
            .limit(1)
            .maybeSingle();
          if (cu?.company_id) companyId = cu.company_id;
        }

        if (!companyId) {
          await supabaseAdmin.from("billing_event_log").insert({
            provider: "stripe",
            event_type: eventType,
            external_id: externalSubscriptionId ?? event?.id ?? null,
            buyer_email: buyerEmail,
            processed: false,
            error: "company_id não encontrado para este evento Stripe",
            payload: event,
          });
          return json(200, { ok: true, ignored: true, reason: "company_not_found" });
        }

        let mapped: ReturnType<typeof mapStripeSubStatus> | null = null;
        let periodEnd: string | null = null;
        let cancelAtPeriodEnd: boolean | undefined;

        if (eventType === "checkout.session.completed") {
          if (obj?.payment_status === "paid" || obj?.status === "complete") {
            mapped = { sub: "active", company: "ativo" };
          }
        } else if (eventType === "invoice.paid" || eventType === "invoice.payment_succeeded") {
          mapped = { sub: "active", company: "ativo" };
          const linePeriodEnd = obj?.lines?.data?.[0]?.period?.end;
          periodEnd = toIsoFromUnix(linePeriodEnd ?? obj?.period_end);
        } else if (eventType === "invoice.payment_failed") {
          mapped = { sub: "past_due", company: "inadimplente" };
        } else if (eventType === "customer.subscription.updated") {
          mapped = mapStripeSubStatus(obj?.status);
          periodEnd = toIsoFromUnix(obj?.current_period_end);
          if (typeof obj?.cancel_at_period_end === "boolean") {
            cancelAtPeriodEnd = obj.cancel_at_period_end;
          }
        } else if (eventType === "customer.subscription.deleted") {
          mapped = { sub: "canceled", company: "cancelado" };
          periodEnd = toIsoFromUnix(obj?.current_period_end);
        }

        if (!mapped) {
          await supabaseAdmin.from("billing_event_log").insert({
            provider: "stripe",
            event_type: eventType,
            external_id: externalSubscriptionId ?? event?.id ?? null,
            buyer_email: buyerEmail,
            matched_company_id: companyId,
            processed: true,
            payload: event,
          });
          return json(200, { ok: true, ignored: true });
        }

        const rawCurrency = String(
          metadata?.currency || obj?.currency || obj?.items?.data?.[0]?.price?.currency || "",
        ).toUpperCase();
        const billingCurrency = rawCurrency === "EUR" || rawCurrency === "BRL" ? rawCurrency : undefined;
        const rawInterval =
          metadata?.interval || obj?.items?.data?.[0]?.price?.recurring?.interval || undefined;
        const billingInterval =
          rawInterval === "year" || rawInterval === "month" ? rawInterval : undefined;
        const rawAmount =
          obj?.amount_total ??
          obj?.amount_paid ??
          obj?.items?.data?.[0]?.price?.unit_amount ??
          undefined;
        const amountCents =
          typeof rawAmount === "number" && Number.isFinite(rawAmount) ? rawAmount : undefined;

        const subMetadata: Record<string, unknown> = {
          stripe_event_type: eventType,
          stripe_event_id: event?.id,
        };
        if (billingCurrency) subMetadata.currency = billingCurrency;
        if (billingInterval) subMetadata.interval = billingInterval;
        if (amountCents !== undefined) subMetadata.amount_cents = amountCents;

        const subPayload: Record<string, unknown> = {
          company_id: companyId,
          status: mapped.sub,
          provider: "stripe",
          metadata: subMetadata,
        };
        if (externalSubscriptionId) subPayload.external_subscription_id = externalSubscriptionId;
        if (externalCustomerId) subPayload.external_customer_id = externalCustomerId;
        if (buyerEmail) subPayload.buyer_email = buyerEmail;
        if (planIdFromMeta) subPayload.plan_id = planIdFromMeta;
        if (periodEnd) subPayload.current_period_end = periodEnd;
        if (cancelAtPeriodEnd !== undefined) subPayload.cancel_at_period_end = cancelAtPeriodEnd;
        if (mapped.sub === "canceled") subPayload.canceled_at = new Date().toISOString();

        const { error: subErr } = await supabaseAdmin
          .from("subscription")
          .upsert(subPayload as any, { onConflict: "company_id" });

        const companyUpdate: {
          status_cobranca: "ativo" | "inadimplente" | "suspenso" | "cancelado" | "trial";
          selected_plan_slug?: string;
          proximo_vencimento?: string;
        } = { status_cobranca: mapped.company };
        if (planSlugFromMeta) companyUpdate.selected_plan_slug = planSlugFromMeta;
        if (periodEnd) companyUpdate.proximo_vencimento = periodEnd.slice(0, 10);

        const { error: compErr } = await supabaseAdmin
          .from("company")
          .update(companyUpdate)
          .eq("id", companyId);

        const errMsg = subErr?.message || compErr?.message || null;

        await supabaseAdmin.from("billing_event_log").insert({
          provider: "stripe",
          event_type: eventType,
          external_id: externalSubscriptionId ?? event?.id ?? null,
          buyer_email: buyerEmail,
          matched_company_id: companyId,
          processed: !errMsg,
          error: errMsg,
          payload: event,
        });

        if (errMsg) {
          return json(500, { ok: false, error: errMsg });
        }

        return json(200, { ok: true, companyId, status: mapped.company });
      },
    },
  },
});
