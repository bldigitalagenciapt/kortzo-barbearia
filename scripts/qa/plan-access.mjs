import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'barber-plan-qa-'));
try {
  const output = join(dir, 'plans.mjs');
  buildSync({ entryPoints: ['src/lib/plan-features.ts'], bundle: true, platform: 'node', format: 'esm', outfile: output });
  const { effectivePlanSlug, featureEnabled } = await import(pathToFileURL(output));
  const now = Date.parse('2026-10-28T17:00:00Z');
  const trial = { selected_plan_slug: 'starter', status_cobranca: 'trial', trial_ate: '2026-11-11' };
  for (const feature of ['lembretesWhatsapp', 'clubeAssinatura', 'relatoriosAvancados']) {
    assert.equal(featureEnabled(effectivePlanSlug(trial, now), feature), true);
    assert.equal(featureEnabled(effectivePlanSlug({ ...trial, status_cobranca: 'ativo' }, now), feature), false);
  }
  assert.equal(trial.selected_plan_slug, 'starter');
  for (const trial_ate of [null, '', 'invalid', '2026-10-27', new Date(now).toISOString()]) {
    assert.equal(effectivePlanSlug({ ...trial, trial_ate }, now), 'starter');
  }
  for (const status_cobranca of ['ativo', 'suspenso', 'cancelado', 'inadimplente']) {
    assert.equal(effectivePlanSlug({ ...trial, status_cobranca }, now), 'starter');
  }
  assert.equal(effectivePlanSlug({ status_cobranca: 'ativo', plano: 'premium' }, now), 'business');
  assert.equal(effectivePlanSlug({ ...trial, selected_plan_slug: 'pro', status_cobranca: 'ativo' }, now), 'pro');
  assert.equal(effectivePlanSlug(undefined, now), 'starter');
  console.log('PASS: active trial access, paid plan preservation, expiry and legacy Premium');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
