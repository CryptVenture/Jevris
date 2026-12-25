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
  if (native.routeTurn !== true && !text.includes('"routeTurn"')) return;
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
    .replace('const JEVRIS_RUNTIME = null;', `const JEVRIS_RUNTIME = ${JSON.stringify({ node: process.execPath, launcher: script })};`);
  const file = join(dir, 'jevris.mjs');
  await writeFile(file, text);
  const hooks = {};
  const register = (domain) => async (name, run) => { hooks[`${domain}.${name}`] = run; };
  const ctx = {
    location: { get: async () => ({ directory: dir, project: { directory: dir } }) },
    tool: { hook: register('tool') },
    session: { hook: register('session') },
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
    assert.deepEqual(Object.keys(run.hooks).sort(), ['session.compaction', 'session.context', 'session.experimental.model.resolve', 'session.prompt', 'tool.execute.after', 'tool.execute.before']);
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
