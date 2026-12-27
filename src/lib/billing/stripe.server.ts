import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";

export type StripeCurrency = "BRL" | "EUR";
export type StripeInterval = "month" | "year";

export type PlanStripeConfig = {
  stripe_brl_month?: string;
  stripe_brl_year?: string;
  stripe_eur_month?: string;
  stripe_eur_year?: string;
  preco_brl_year_cents?: number;
  preco_eur_month_cents?: number;
  preco_eur_year_cents?: number;
};

export function getStripeSecretKey(): string {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!key) {
    throw new Error(
      "STRIPE_SECRET_KEY não configurada no servidor. Adicione nas Environment Variables da Vercel.",
    );
  }
  return key;
}

export function resolveStripePriceId(
  providerPriceIds: unknown,
  currency: StripeCurrency,
  interval: StripeInterval,
): string | null {
  if (!providerPriceIds || typeof providerPriceIds !== "object") return null;
  const map = providerPriceIds as PlanStripeConfig;
  const key =
    `stripe_${currency.toLowerCase()}_${interval}` as keyof Pick<
      PlanStripeConfig,
      "stripe_brl_month" | "stripe_brl_year" | "stripe_eur_month" | "stripe_eur_year"
    >;
  const val = map[key];
  return typeof val === "string" && val.trim().startsWith("price_") ? val.trim() : null;
}

export async function stripeRequest<T = any>(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
  method: "POST" | "GET" = "POST",
): Promise<T> {
  const secretKey = getStripeSecretKey();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
  };

  let url = `${STRIPE_API}${path}`;
  let body: string | undefined;

  if (params) {
    const form = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") {
        form.append(k, String(v));
      }
    }
    if (method === "GET") {
      const qs = form.toString();
      if (qs) url += `?${qs}`;
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = form.toString();
    }
  }

  const res = await fetch(url, { method, headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as any)?.error?.message || `Erro na Stripe (HTTP ${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  toleranceSeconds = 300,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  let timestamp = "";
  const signatures: string[] = [];

  for (const part of signatureHeader.split(",")) {
    const [k, v] = part.trim().split("=");
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) signatures.push(v);
  }

  if (!timestamp || signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > toleranceSeconds) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  for (const sig of signatures) {
    const sigBuf = Buffer.from(sig, "utf8");
    if (sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}
