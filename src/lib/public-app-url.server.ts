import { supabaseAdmin } from "@/integrations/supabase/client.server";

export function normalizePublicAppUrl(value: string) {
  if (!value.trim()) return "";
  const url = new URL(value.trim());
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1"
  ) {
    throw new Error(
      "Use o endereço público HTTPS do seu software, como https://seusistema.lovable.app.",
    );
  }
  return url.origin;
}

export async function getPublicAppUrl() {
  const { data, error } = await supabaseAdmin
    .from("app_config")
    .select("system_settings")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Não foi possível consultar o endereço público do software.");
  const settings = data?.system_settings as Record<string, unknown> | null;
  return normalizePublicAppUrl(
    String(settings?.public_app_url || process.env.PUBLIC_APP_URL || ""),
  );
}
