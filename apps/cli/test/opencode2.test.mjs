// OpenCode 2: the installer picks the plugin's export form from `opencode --version`, and the
// rendered 2.x plugin, run against a stand-in context and launcher, routes only where
// experimental.model.resolve can. No harness binary starts; temp homes only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { installGlobal } = await import('../dist/global-harness.js');
const { renderShimPlugin } = await import('../../../packages/adapter-kilocode/dist/index.js');

const root = fileURLToPath(new URL('../../..', import.meta.url));

async function withDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'jevris-oc2-'));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

for (const [version, exported] of [['1.18.32', 'export const JevrisPlugin = server;'], ['2.6.6', "export default { id: 'jevris', setup, server };"]]) {
  test(`install on OpenCode ${version} renders the matching export form`, async () => {
    await withDir(async (home) => {
      const cli = { available: (file) => file === 'opencode', run: async () => ({ spawned: true, code: 0, stdout: `opencode v${version}\n` }) };
      const report = await installGlobal({ home, root, harness: 'opencode', cli, env: { HOME: home } });
      assert.equal(report.ok, true, report.error);
      const plugin = await readFile(join(home, '.config', 'opencode', 'plugins', 'jevris.js'), 'utf8');
      assert.ok(plugin.trimEnd().endsWith(exported), plugin.slice(-200));
    });
  });
}

/** A launcher that records each native event and answers a routed turn with `model`. */
const launcher = (log, model) => `
import { appendFileSync } from 'node:fs';
let text = '';
process.stdin.on('data', (chunk) => { text += chunk; });
process.stdin.on('end', () => {
  appendFileSync(${JSON.stringify(log)}, text + '\\n');
  const native = JSON.parse(text);
  if (native.hookKey === 'tool.execute.before' && native.input?.tool === 'task') {
    process.stdout.write(JSON.stringify({ route: ${JSON.stringify(model)} }));
    return;
  }
  if (!text.includes('"routeTurn"')) return;
  const sessionId = native.sessionID ?? native.input?.sessionID;
  const messageId = native.messageID ?? native.input?.messageID ?? null;
  process.stdout.write(JSON.stringify({ turn: { sessionId, messageId, payload: { harness: 'opencode', mainSession: { mode: 'plugin-bounded-auto', switched: true }, outcome: 'switch', actuate: true, reasonCode: 'TEST_ROUTE', text: 'Jevris routed this turn.', model: ${JSON.stringify(model)} } } }));
});
`;

async function runPlugin(dir, routed) {
  const log = join(dir, 'events.jsonl');
  const script = join(dir, 'launcher.mjs');
  await writeFile(log, '');
  await writeFile(script, launcher(log, routed));
  const template = await readFile(join(root, 'plugins', 'shared', 'shim.js'), 'utf8');
  const text = renderShimPlugin(template, { harness: 'opencode', launcher: 'opencode', exportForm: 'definition' })
    // These tests check routing, not latency: a slow runner's node start must not miss the 300 ms deadline.
    .replace('const MESSAGE_TIMEOUT_MS = 300;', 'const MESSAGE_TIMEOUT_MS = 30000;')
    .replace('const JEVRIS_RUNTIME = null;', `const JEVRIS_RUNTIME = ${JSON.stringify({ node: process.execPath, launcher: script })};`);
  const file = join(dir, 'jevris.mjs');
  assert.ok(text.includes('const MESSAGE_TIMEOUT_MS = 30000;'), 'the shim deadline was not lengthened');
  await writeFile(file, text);
  const hooks = {};
  const register = (domain) => async (name, run) => { hooks[`${domain}.${name}`] = run; };
  const ctx = {
    location: { directory: dir, project: { directory: dir } },
    tool: { hook: register('tool') },
    session: {
      hook: register('session'),
      get: async ({ sessionID }) => ({ id: sessionID, ...(sessionID === 'ses_child' ? { parentID: 'ses_1' } : {}), location: { directory: dir } }),
    },
    event: {
      subscribe: async function* () {
        yield { type: 'session.created', data: { sessionID: 'ses_1', location: { directory: dir } } };
      },
    },
  };
  const plugin = (await import(pathToFileURL(file).href)).default;
  const stop = await plugin.setup(ctx);
  const turn = async (messageID) => {
    await hooks['session.prompt']({ sessionID: 'ses_1', messageID, prompt: { text: 'fix it' } });
    const event = { sessionID: 'ses_1', agent: 'build', kind: 'primary', model: { providerID: 'anthropic', id: 'claude-sonnet-4-5' } };
    await hooks['session.experimental.model.resolve'](event);
    return event.model;
  };
  return { plugin, hooks, turn, stop, events: async () => (await readFile(log, 'utf8')).split('\n').filter(Boolean) };
}

test('the 2.x plugin registers every hook and writes a same-provider route at model.resolve', async () => {
  await withDir(async (dir) => {
    const run = await runPlugin(dir, { providerID: 'anthropic', modelID: 'claude-haiku-4-5' });
    assert.equal(run.plugin.id, 'jevris');
    assert.deepEqual(Object.keys(run.hooks).sort(), ['session.compaction', 'session.context', 'session.experimental.model.resolve', 'session.prompt', 'session.retry', 'tool.execute.after', 'tool.execute.before']);
    // The first turn only teaches the session's model; a route is asked from the next one.
    assert.equal((await run.turn('msg_1')).id, 'claude-sonnet-4-5');
    const second = await run.turn('msg_2');
    assert.equal(second.id, 'claude-haiku-4-5', (await run.events()).join('\n'));
    const context = { sessionID: 'ses_1', system: [] };
    await run.hooks['session.context'](context);
    assert.ok((await run.events()).length >= 2, 'the turns reached the launcher');
    run.stop?.();
  });
});

test('the 2.x plugin never writes a route to another provider', async () => {
  await withDir(async (dir) => {
    const run = await runPlugin(dir, { providerID: 'openai', modelID: 'gpt-x' });
    await run.turn('msg_1');
    assert.deepEqual(await run.turn('msg_2'), { providerID: 'anthropic', id: 'claude-sonnet-4-5' });
    run.stop?.();
  });
});

test('the 2.x plugin routes a subagent from its parent task call, before the event stream names the child', async () => {
  await withDir(async (dir) => {
    const run = await runPlugin(dir, { providerID: 'anthropic', modelID: 'claude-haiku-4-5' });
    await run.turn('msg_1');
    const call = { tool: 'subagent', sessionID: 'ses_1', id: 'call_1', input: { agent: 'general', description: 'd', prompt: 'p' } };
    await run.hooks['tool.execute.before'](call);
    // 2.x returns from the subagent call at once, naming the child.
    await run.hooks['tool.execute.after']({ ...call, status: 'completed', result: { output: { sessionID: 'ses_child', status: 'running' }, content: [] } });
    await run.hooks['session.prompt']({ sessionID: 'ses_child', messageID: 'msg_c', prompt: { text: 'p' } });
    const child = { sessionID: 'ses_child', agent: 'general', kind: 'primary', model: { providerID: 'anthropic', id: 'claude-sonnet-4-5' } };
    await run.hooks['session.experimental.model.resolve'](child);
    assert.equal(child.model.id, 'claude-haiku-4-5', (await run.events()).join('\n'));
    run.stop?.();
  });
});

test('the 2.x plugin forwards only a final provider failure, as a session error', async () => {
  await withDir(async (dir) => {
    const run = await runPlugin(dir, { providerID: 'anthropic', modelID: 'claude-haiku-4-5' });
    const failure = (retry) => ({ sessionID: 'ses_1', attempt: 1, error: { type: 'provider.quota', status: 402, message: 'no credit' }, decision: retry ? { retry: true, delay: 1 } : { retry: false } });
    const errors = async () => (await run.events()).filter((line) => line.includes('"session.error"'));
    await run.hooks['session.retry'](failure(true));
    assert.deepEqual(await errors(), []);
    const final = failure(false);
    await run.hooks['session.retry'](final);
    assert.deepEqual(final.decision, { retry: false });
    for (const until = Date.now() + 60_000; Date.now() < until && (await errors()).length === 0; ) await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal((await errors()).length, 1);
    run.stop?.();
  });
});
