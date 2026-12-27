import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Exercise the real worker with a fake provider: these tests never send messages.
const dir = mkdtempSync(join(tmpdir(), "barber-reminder-test-"));
let state;
const reset = () => {
  const scheduled_at = new Date(Date.now() + 2 * 3600000).toISOString();
  state = {
    scheduled_at,
    jobs: [{ id: "job", company_id: "shop", appointment_id: "appt", event_key: "reminder_2h", scheduled_at }],
    claims: 0, sends: 0, updates: [], connected: true, enabled: true, status: "agendado",
    rpcError: false, providerError: false, saveError: false, appUrl: "https://example.invalid",
  };
};
globalThis.__reminderTest = {
  db: {
    async rpc() {
      state.claims++;
      return { data: state.jobs, error: state.rpcError ? new Error("queue down") : null };
    },
    from(table) {
      let payload;
      const builder = {
        select() { return builder; },
        update(value) { payload = value; return builder; },
        eq() { return builder; },
        single() { return builder; },
        maybeSingle() { return builder; },
        then(resolve) {
          if (payload) {
            state.updates.push(payload);
            return Promise.resolve({ error: state.saveError && payload.status === "sent" ? new Error("write interrupted") : null }).then(resolve);
          }
          const rows = {
            appointment: { scheduled_at: state.scheduled_at, status: state.status },
            company: { automatic_reminders: state.enabled, status_cobranca: "ativo" },
            whatsapp_instance: { status: state.connected ? "connected" : "disconnected" },
          };
          return Promise.resolve({ data: rows[table], error: null }).then(resolve);
        },
      };
      return builder;
    },
  },
  readIntegrationSecret: async () => "fixture-token",
  readWhatsAppSettings: async () => ({ config: { enabled: true, api_key: "fixture-only" } }),
  getPublicAppUrl: async () => state.appUrl,
  dispatchAppointmentWhatsApp: async () => {
    state.sends++;
    if (state.providerError) throw new Error("timeout after dispatch");
    return { log_id: "log" };
  },
};
try {
  await build({
    entryPoints: ["src/lib/reminders.server.ts"], bundle: true, platform: "node", format: "esm",
    outfile: join(dir, "worker.mjs"),
    plugins: [{ name: "isolated-fixtures", setup(build) {
      build.onResolve({ filter: /^@\// }, args => ({ path: args.path, namespace: "fixture" }));
      build.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        export const supabaseAdmin = globalThis.__reminderTest.db;
        export const asDynamicClient = value => value;
        export const { readIntegrationSecret, readWhatsAppSettings, getPublicAppUrl, dispatchAppointmentWhatsApp } = globalThis.__reminderTest;
      ` }));
    } }],
  });
  const { runReminderQueue } = await import(pathToFileURL(join(dir, "worker.mjs")));
  const run = (token = "fixture-token") => runReminderQueue(new Request("https://example.invalid", { method: "POST", headers: { "x-cron-token": token } }));
  reset();
  assert.equal((await run("wrong")).status, 401);
  assert.equal(state.claims, 0);
  reset(); state.rpcError = true;
  assert.equal((await run()).status, 503);
  assert.equal(state.sends, 0);
  for (const change of [s => s.status = "cancelado", s => s.enabled = false, s => s.scheduled_at = new Date(Date.now() + 4 * 3600000).toISOString()]) {
    reset(); change(state);
    assert.deepEqual((await (await run()).json()).results, ["skipped"]);
    assert.equal(state.sends, 0);
  }
  for (const change of [s => s.connected = false, s => s.appUrl = ""]) {
    reset(); change(state);
    assert.deepEqual((await (await run()).json()).results, ["failed"]);
    assert.equal(state.sends, 0);
  }
  reset();
  assert.deepEqual((await (await run()).json()).results, ["sent"]);
  assert.equal(state.sends, 1);
  assert.equal(state.updates.at(-1).log_id, "log");
  for (const change of [s => s.providerError = true, s => s.saveError = true]) {
    reset(); change(state);
    assert.deepEqual((await (await run()).json()).results, ["uncertain"]);
    assert.equal(state.sends, 1);
    assert.equal(state.updates.at(-1).status, "uncertain");
  }
  console.log("PASS: worker authorization, queue failure, cancellation/reschedule/opt-out, connection and domain guards, dispatch success, uncertain provider and persistence outcomes");
} finally {
  rmSync(dir, { recursive: true, force: true });
  delete globalThis.__reminderTest;
}
