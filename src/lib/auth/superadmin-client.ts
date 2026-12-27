import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { brokeredPreviewStorage } from "@/integrations/supabase/previewAuthStorage";

// Owned by the app: Lovable may regenerate integration/client.ts during Remix.
function createCloudClient() {
  const runtime = (
    globalThis as typeof globalThis & {
      __BARBEIROPRO_LOVABLE_CLOUD__?: { url?: string; publishableKey?: string };
    }
  ).__BARBEIROPRO_LOVABLE_CLOUD__;
  const url = runtime?.url || import.meta.env.VITE_SUPABASE_URL;
  const key = runtime?.publishableKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("A conexão com o Lovable Cloud ainda não foi configurada.");
  return createClient<Database>(url, key, {
    auth: {
      storage: brokeredPreviewStorage(),
      storageKey: "barbeiropro-superadmin-auth",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl:
        typeof window !== "undefined" &&
        /^\/(superadmin|master)(\/|$)/.test(window.location.pathname),
    },
  });
}

let client: ReturnType<typeof createCloudClient> | undefined;
// Independent session: signing out here never signs the barbershop out.
export const supabase = new Proxy({} as ReturnType<typeof createCloudClient>, {
  get(_, prop) {
    client ??= createCloudClient();
    return Reflect.get(client, prop, client);
  },
});

export async function signOutSuperadmin() {
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw error;
  window.location.assign("/superadmin");
}
