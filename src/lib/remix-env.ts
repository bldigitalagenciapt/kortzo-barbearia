const IMPORT_META_ENV = ["import", "meta", "env"].join(".");
const PROCESS_ENV = ["process", "env"].join(".");
const VITE_URL_DOT = `${IMPORT_META_ENV}.VITE_SUPABASE_URL`;
const VITE_KEY_DOT = `${IMPORT_META_ENV}.VITE_SUPABASE_PUBLISHABLE_KEY`;

const REMIXED_ENV_ACCESS = [
  [`${IMPORT_META_ENV}['VITE_SUPABASE_URL']`, VITE_URL_DOT],
  [`${IMPORT_META_ENV}["VITE_SUPABASE_URL"]`, VITE_URL_DOT],
  [`${IMPORT_META_ENV}['VITE_SUPABASE_PUBLISHABLE_KEY']`, VITE_KEY_DOT],
  [`${IMPORT_META_ENV}["VITE_SUPABASE_PUBLISHABLE_KEY"]`, VITE_KEY_DOT],
] as const;

export function normalizeRemixedSupabaseEnvAccess(code: string) {
  return REMIXED_ENV_ACCESS.reduce(
    (normalized, [generated, viteStatic]) => normalized.replaceAll(generated, viteStatic),
    code,
  );
}

export function injectLovableCloudRuntimeEnvAccess(code: string) {
  const normalized = normalizeRemixedSupabaseEnvAccess(code);
  if (normalized.includes("__BARBEIROPRO_LOVABLE_CLOUD__")) return normalized;

  return normalized
    .replaceAll(
      VITE_URL_DOT,
      `((globalThis as any).__BARBEIROPRO_LOVABLE_CLOUD__?.url || ${VITE_URL_DOT})`,
    )
    .replaceAll(
      VITE_KEY_DOT,
      `((globalThis as any).__BARBEIROPRO_LOVABLE_CLOUD__?.publishableKey || ${VITE_KEY_DOT})`,
    );
}

type CloudBuildEnv = Record<string, string | undefined>;

export type LovableCloudPublicConfig = {
  url?: string;
  publishableKey?: string;
};

export function lovableCloudPublicConfig(env: CloudBuildEnv): LovableCloudPublicConfig {
  return {
    url: env.SUPABASE_URL ?? env.VITE_SUPABASE_URL,
    publishableKey:
      env.SUPABASE_PUBLISHABLE_KEY ??
      env.VITE_SUPABASE_PUBLISHABLE_KEY ??
      env.SUPABASE_ANON_KEY ??
      env.VITE_SUPABASE_ANON_KEY,
  };
}

export function lovableCloudPublicConfigScript(env: CloudBuildEnv) {
  const serialized = JSON.stringify(lovableCloudPublicConfig(env)).replaceAll("<", "\\u003c");
  return `globalThis.__BARBEIROPRO_LOVABLE_CLOUD__=${serialized};`;
}

export function lovableCloudClientEnvDefines(env: CloudBuildEnv) {
  const { url: cloudUrl, publishableKey } = lovableCloudPublicConfig(env);

  return {
    ...(cloudUrl
      ? {
          [VITE_URL_DOT]: JSON.stringify(cloudUrl),
          [`${PROCESS_ENV}.SUPABASE_URL`]: JSON.stringify(cloudUrl),
        }
      : {}),
    ...(publishableKey
      ? {
          [VITE_KEY_DOT]: JSON.stringify(publishableKey),
          [`${PROCESS_ENV}.SUPABASE_PUBLISHABLE_KEY`]: JSON.stringify(publishableKey),
        }
      : {}),
  };
}
