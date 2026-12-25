// SESSION_REPORTED (owner decision 2026-12-25): the model a hook observed a session running is proof for that session's tier
// baseline only, on all five harnesses. Every other rung needs its own proof, and every refusal still wins. Temporary homes;
// no engine, no live call, no harness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const core = await import('@jevris/core');
const tier = await import('../dist/session-tier.js');

const NOW = Date.parse('2026-12-25T12:00:00Z');
const REGISTRY = core.BUNDLED_MODEL_REGISTRY;
const SESSIONS = [
  ['claude', 'claude-opus-5-5', 'anthropic'],
  ['codex', 'gpt-6.2-sol', 'openai'],
  ['kilocode', 'gpt-6.2-sol', 'openai'],
  ['opencode', 'gpt-6.2-sol', 'openai'],
  ['antigravity', 'gemini-4-neon', 'google'],
];

function input(t, harness, over = {}) {
  const home = mkdtempSync(join(tmpdir(), 'jevris-reported-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return { ctx: { home, killSwitchStopped: false }, event: { harness, kind: 'tool.proposed', model: null, ...over } };
}
const use = (provider, runningModel) => ({ nowMs: NOW, authMode: null, consentedProviders: [provider], aliasCertified: false, harnessVersion: null, runningModel });
const ids = (session) => session.eligible.map((m) => m.modelId);

for (const [harness, model, provider] of SESSIONS) {
  test(`${harness}: the running model proves the baseline and nothing else; without the report it is not eligible`, async (t) => {
    assert.ok(REGISTRY.entries.some((e) => e.modelId === model), `${model} is in the registry`);
    const at = input(t, harness);
    const proven = await tier.sessionEligible(at, REGISTRY, model, use(provider, model));
    assert.equal(proven.baselineModelId, model);
    assert.deepEqual(ids(proven), [model], 'no other rung gains a proof');
    assert.deepEqual(ids(await tier.sessionEligible(at, REGISTRY, model, use(provider, null))), []);
  });

  test(`${harness}: provider consent still wins over the report`, async (t) => {
    const session = await tier.sessionEligible(input(t, harness), REGISTRY, model, { ...use(provider, model), consentedProviders: [] });
    assert.deepEqual(ids(session), []);
  });
}

test('a report proves only the baseline it names: not another model, not a family alias, not an unknown id', () => {
  const proven = (running, baseline) => tier.provenBaseline(REGISTRY, 'claude', running, baseline, NOW);
  assert.equal(proven('claude-opus-5-5', 'claude-opus-5-5'), 'claude-opus-5-5');
  assert.equal(proven('claude-opus-5-5', 'claude-sonnet-5-6'), undefined);
  assert.equal(proven('opus', 'claude-opus-5-6'), undefined);
  assert.equal(proven('not-a-model', 'claude-sonnet-5-6'), undefined);
  assert.equal(proven(null, 'claude-sonnet-5-6'), undefined);
});

test("a model that was only asked for is not one the session runs; the sidecar's record is", () => {
  const of = (harness, kind, model, body = {}) => tier.runningModelOf({ event: { harness, kind, model } }, body);
  assert.equal(of('claude', 'tool.proposed', 'claude-opus-5-5'), 'claude-opus-5-5');
  assert.equal(of('claude', 'model.change.requested', 'claude-opus-5-5'), null);
  assert.equal(of('kilocode', 'task.requested', 'gpt-6.2-sol'), null);
  assert.equal(of('opencode', 'task.requested', 'gpt-6.2-sol'), null);
  assert.equal(of('opencode', 'task.requested', 'gpt-6.2-sol', { runningModel: 'gpt-6-luna' }), 'gpt-6-luna');
  assert.equal(of('claude', 'task.requested', null, { sessionModel: 'claude-opus-5-5' }), null);
});

test('eligibility: a model found gone, an account check and a harness that does not serve the provider all win over the report', () => {
  const basis = (over) => core.modelEligibility({ registry: REGISTRY, accountId: null, offer: null, scope: { harness: 'claude', authMode: null }, sessionModelId: 'claude-opus-5-5', ...over }).find((e) => e.modelId === (over.sessionModelId ?? 'claude-opus-5-5'));
  assert.deepEqual([basis({}).basis, basis({}).reasonCode], ['session-reported', 'SESSION_REPORTED']);
  assert.equal(basis({ unavailable: { 'claude-opus-5-5': 'MODEL_NOT_FOUND' } }).eligible, false);
  assert.equal(basis({ accountId: 'acct' }).eligible, false);
  assert.equal(basis({ sessionModelId: 'gpt-6.2-sol' }).eligible, false);
  assert.equal(basis({ scope: { harness: null, authMode: null } }).eligible, false);
});

test('Claude Code: with the alias proof, a session on an older model gets a ladder, on an older Claude Code too', async (t) => {
  for (const harnessVersion of ['2.1.354', '2.1.353']) {
    const session = await tier.sessionEligible(input(t, 'claude'), REGISTRY, 'claude-opus-5-5', { ...use('anthropic', 'claude-opus-5-5'), aliasCertified: true, harnessVersion });
    const ladder = core.buildTierLadder({ eligible: session.eligible, baselineModelId: session.baselineModelId, volume: session.volume });
    assert.ok(!('none' in ladder), harnessVersion);
    assert.ok(ids(session).includes('claude-haiku-5-5'), 'a rung with its own proof');
    assert.ok(!ids(session).includes('claude-sonnet-5-5'), 'a rung with no proof');
  }
});
