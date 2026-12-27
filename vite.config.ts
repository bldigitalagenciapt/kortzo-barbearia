// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import {
  injectLovableCloudRuntimeEnvAccess,
  lovableCloudClientEnvDefines,
  normalizeRemixedSupabaseEnvAccess,
} from "./src/lib/remix-env.ts";

function normalizeRemixedCloudEnvAccess() {
  return {
    name: "barbeiropro-normalize-remixed-cloud-env",
    enforce: "pre" as const,
    transform(code: string, id: string) {
      if (!id.includes("/src/integrations/supabase/")) return null;

      const normalized = id.split("?")[0].endsWith("/client.ts")
        ? injectLovableCloudRuntimeEnvAccess(code)
        : normalizeRemixedSupabaseEnvAccess(code);

      return normalized === code ? null : { code: normalized, map: null };
    },
  };
}

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
export default defineConfig({
  vite: {
    plugins: [normalizeRemixedCloudEnvAccess()],
    define: lovableCloudClientEnvDefines(process.env),
  },
  tanstackStart: {
    server: { entry: "server" },
  },
});
