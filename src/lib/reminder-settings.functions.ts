import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertCompanyManager, readWhatsAppSettings } from "./whatsapp.functions";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { asDynamicClient } from "@/integrations/supabase/dynamic-client";
import { getPublicAppUrl } from "./public-app-url.server";
export const setAutomaticReminders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ company_id: z.string().uuid(), enabled: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertCompanyManager(context, data.company_id);
    const db = asDynamicClient(supabaseAdmin);
    if (data.enabled) {
      const { config } = await readWhatsAppSettings();
      const { data: instance, error } = await db
        .from("whatsapp_instance")
        .select("status")
        .eq("company_id", data.company_id)
        .maybeSingle();
      if (error) throw error;
      if (
        !config.enabled ||
        !config.api_key ||
        instance?.status !== "connected" ||
        !(await getPublicAppUrl())
      )
        throw new Error(
          "Conecte o WhatsApp da barbearia e configure o domínio público no superadmin antes de ativar.",
        );
    }
    const { error } = await db
      .from("company")
      .update({ automatic_reminders: data.enabled })
      .eq("id", data.company_id);
    if (error) throw error;
    return { ok: true };
  });
