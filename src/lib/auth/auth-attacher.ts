// Attach the session for the active panel; never fall back across realms.
import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { supabase as superadmin } from "@/lib/auth/superadmin-client";

// Must be registered as a global `functionMiddleware` in `src/start.ts`; otherwise
// the browser never attaches the bearer token to serverFn RPCs.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const client = /^\/(master|superadmin)(\/|$)/.test(window.location.pathname)
      ? superadmin
      : supabase;
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
);
