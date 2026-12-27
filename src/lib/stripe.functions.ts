import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getBillingRegion = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getRequest }, { resolveCurrencyFromRequest }] = await Promise.all([
    import("@tanstack/react-start/server"),
    import("@/lib/billing/region.server"),
  ]);
  const request = getRequest();
  return resolveCurrencyFromRequest(request);
});

export const createStripeCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        planId: z.string().uuid(),
        companyId: z.string().uuid(),
        interval: z.enum(["month", "year"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const [
      { getRequest },
      { supabaseAdmin },
      { getPublicAppUrl },
      { resolveStripePriceId, stripeRequest },
      { resolveCurrencyFromRequest },
    ] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/integrations/supabase/client.server"),
      import("@/lib/public-app-url.server"),
      import("@/lib/billing/stripe.server"),
      import("@/lib/billing/region.server"),
    ]);

    const { data: hasAccess } = await context.supabase.rpc("has_company_access", {
      _company_id: data.companyId,
    });
    if (!hasAccess) {
      throw new Error("Sem permissão para assinar por esta barbearia.");
    }

    const [{ data: plan, error: planErr }, { data: company }, { data: sub }, { data: authUser }] =
      await Promise.all([
        supabaseAdmin
          .from("plan")
          .select("id, slug, nome, trial_days, provider_price_ids, ativo")
          .eq("id", data.planId)
          .eq("ativo", true)
          .maybeSingle(),
        supabaseAdmin
          .from("company")
          .select("id, name, email_contato, currency")
          .eq("id", data.companyId)
          .maybeSingle(),
        supabaseAdmin
          .from("subscription")
          .select("external_customer_id, provider")
          .eq("company_id", data.companyId)
          .maybeSingle(),
        supabaseAdmin.auth.admin.getUserById(context.userId),
      ]);

    if (planErr || !plan) {
      throw new Error("Plano não encontrado ou inativo.");
    }

    const { currency } = resolveCurrencyFromRequest(getRequest(), company?.currency);
    const priceId = resolveStripePriceId(plan.provider_price_ids, currency, data.interval);
    if (!priceId) {
      throw new Error(
        `Preço Stripe não configurado para ${plan.nome} (${currency} / ${
          data.interval === "year" ? "anual" : "mensal"
        }).`,
      );
    }

    const appUrl = (await getPublicAppUrl()) || "https://kortzo-barbearia.vercel.app";
    const buyerEmail = authUser?.user?.email || company?.email_contato || undefined;
    const existingStripeCustomer =
      sub?.provider === "stripe" && sub?.external_customer_id?.startsWith("cus_")
        ? sub.external_customer_id
        : undefined;

    const params: Record<string, string | number | boolean | undefined> = {
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": 1,
      success_url: `${appUrl}/app/checkout?stripe=success`,
      cancel_url: `${appUrl}/app/checkout?stripe=cancel`,
      client_reference_id: data.companyId,
      allow_promotion_codes: true,
      "metadata[company_id]": data.companyId,
      "metadata[plan_id]": plan.id,
      "metadata[plan_slug]": plan.slug,
      "metadata[currency]": currency,
      "metadata[interval]": data.interval,
      "subscription_data[metadata][company_id]": data.companyId,
      "subscription_data[metadata][plan_id]": plan.id,
      "subscription_data[metadata][plan_slug]": plan.slug,
    };

    if (existingStripeCustomer) {
      params.customer = existingStripeCustomer;
    } else if (buyerEmail) {
      params.customer_email = buyerEmail;
    }

    const session = await stripeRequest<{ id: string; url: string }>("/checkout/sessions", params);
    if (!session?.url) {
      throw new Error("A Stripe não retornou a URL de checkout.");
    }

    return { url: session.url, sessionId: session.id };
  });

export const createStripePortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().uuid(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const [{ supabaseAdmin }, { getPublicAppUrl }, { stripeRequest }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/public-app-url.server"),
      import("@/lib/billing/stripe.server"),
    ]);

    const { data: hasAccess } = await context.supabase.rpc("has_company_access", {
      _company_id: data.companyId,
    });
    if (!hasAccess) {
      throw new Error("Sem permissão para gerenciar a assinatura desta barbearia.");
    }

    const { data: sub } = await supabaseAdmin
      .from("subscription")
      .select("external_customer_id, provider")
      .eq("company_id", data.companyId)
      .maybeSingle();

    if (sub?.provider !== "stripe" || !sub?.external_customer_id?.startsWith("cus_")) {
      throw new Error("Esta barbearia ainda não possui uma assinatura Stripe ativa.");
    }

    const appUrl = (await getPublicAppUrl()) || "https://kortzo-barbearia.vercel.app";
    const portal = await stripeRequest<{ url: string }>("/billing_portal/sessions", {
      customer: sub.external_customer_id,
      return_url: `${appUrl}/app/checkout`,
    });

    if (!portal?.url) {
      throw new Error("Não foi possível abrir o portal da Stripe.");
    }

    return { url: portal.url };
  });
