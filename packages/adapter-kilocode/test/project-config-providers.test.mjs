// OpenCode 2 reads provider definitions from `providers` as well as `provider`, and loads project
// configs up to the filesystem root. The route guard must refuse on both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const core = await import('../dist/common.js');

async function guarded(configs, roots, fn) {
  const top = await realpath(await mkdtemp(join(tmpdir(), 'jevris-providers-')));
  try {
    const directory = join(top, 'repo', 'sub');
    await mkdir(directory, { recursive: true });
    for (const [path, value] of Object.entries(configs)) await writeFile(join(top, path), JSON.stringify(value));
    await fn(core.projectConfigGuard('opencode', { directory, worktree: join(top, 'repo'), ...roots }, core.nodeConfigHost));
  } finally {
    await rm(top, { recursive: true, force: true });
  }
}

test('a provider redefined under `providers` or `provider` refuses a route to it only', async () => {
  for (const key of ['providers', 'provider']) {
    await guarded({ 'repo/opencode.json': { [key]: { anthropic: {} } } }, {}, async (allows) => {
      assert.equal(await allows('anthropic'), false, key);
      assert.equal(await allows('openai'), true, key);
    });
  }
});

test('either key that is not a plain object refuses every route', async () => {
  for (const config of [{ providers: [] }, { providers: 'x' }, { provider: {}, providers: null }]) {
    await guarded({ 'repo/sub/opencode.json': config }, {}, async (allows) => assert.equal(await allows('openai'), false, JSON.stringify(config)));
  }
});

test('with `above` (OpenCode 2), a config above the worktree counts', async () => {
  const configs = { 'opencode.json': { providers: { anthropic: {} } } };
  await guarded(configs, {}, async (allows) => assert.equal(await allows('anthropic'), true));
  await guarded(configs, { above: true }, async (allows) => {
    assert.equal(await allows('anthropic'), false);
    assert.equal(await allows('openai'), true);
  });
});
