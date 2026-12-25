/**
 * The one Kilo and OpenCode plugin template (plugins/shared/shim.js) and the renderer that
 * turns it into either harness's plugin file (DRY: one tracked copy, rendered at install).
 *
 * The template differs from a rendered plugin only in three placeholder lines: the harness
 * id, the launcher name and the export form, all read from the harness's own manifest
 * (plugins/kilocode/harness.json, plugins/opencode/harness.json). Each is replaced exactly
 * once, or rendering refuses. The install-time runtime line (`const JEVRIS_RUNTIME = null;`)
 * is left alone; the installer substitutes it afterwards.
 */

export type ShimHarness = 'kilocode' | 'opencode';

export const SHIM_PLACEHOLDERS = {
  harness: "const HARNESS_ID = '@JEVRIS_HARNESS_ID@';",
  launcher: "const LAUNCHER_NAME = '@JEVRIS_LAUNCHER_NAME@';",
  exports: '// @JEVRIS_EXPORTS@',
} as const;

/**
 * OpenCode 2's plugin (`setup`), as a translation onto the hooks `server` returns, so both majors
 * share one implementation. Checked against OpenCode 2.6.6's `@opencode/plugin` types. Tool names
 * and arguments are renamed to the ones the adapter reads (shell, subagent, path).
 */
function DEFINITION_EXPORT(): string {
  return `const V2_TOOLS = { shell: 'bash', subagent: 'task', patch: 'apply_patch' };
const V2_EVENTS = {
  'session.created': 'session.created', 'session.idle': 'session.idle', 'session.deleted': 'session.deleted',
  'permission.asked': 'permission.asked', 'permission.replied': 'permission.replied', 'file.edited': 'file.edited',
};

function v2Tool(event) {
  const tool = Object.hasOwn(V2_TOOLS, event.tool) ? V2_TOOLS[event.tool] : event.tool;
  const args = event.input !== null && typeof event.input === 'object' ? { ...event.input } : {};
  if (typeof args.path === 'string' && args.filePath === undefined) args.filePath = args.path;
  if (tool === 'task' && typeof args.agent === 'string') args.subagent_type = args.agent;
  return { tool, args, sessionID: event.sessionID, callID: event.id };
}

function v2Text(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map((part) => (part !== null && typeof part === 'object' && typeof part.text === 'string' ? part.text : '')).join('\\n');
  return '';
}

const setup = async (ctx) => {
  // The location is a value on the 2.x context, not a call.
  const location = ctx.location;
  const hooks = await server({ directory: location?.directory, worktree: location?.project?.directory, above: true });
  if (hooks.event === undefined) return undefined;
  // A session's session.created can reach the event stream after its first model call (a child's
  // task call even returns before it), and a route needs the session known first. So it is also
  // read from the session itself; each session is announced to the hooks once.
  const announced = new Set();
  const started = async (sessionID, parentID, directory) => {
    if (announced.has(sessionID)) return;
    if (announced.size >= 512) announced.delete(announced.values().next().value);
    announced.add(sessionID);
    await hooks.event({ event: { type: 'session.created', properties: { info: { id: sessionID, ...(typeof parentID === 'string' ? { parentID } : {}), directory } } } });
  };
  const learn = async (sessionID) => {
    if (typeof sessionID !== 'string' || announced.has(sessionID)) return;
    let info;
    try {
      info = await ctx.session.get({ sessionID });
    } catch {
      return;
    }
    const session = info?.data ?? info;
    if (session !== null && typeof session === 'object') await started(sessionID, session.parentID, session.location?.directory);
  };
  await ctx.tool.hook('execute.before', async (event) => {
    const call = v2Tool(event);
    await hooks['tool.execute.before']({ tool: call.tool, sessionID: call.sessionID, callID: call.callID }, { args: call.args });
  });
  await ctx.tool.hook('execute.after', async (event) => {
    const call = v2Tool(event);
    const input = { tool: call.tool, sessionID: call.sessionID, callID: call.callID, args: call.args };
    if (event.status === 'error') {
      const part = { type: 'tool', id: event.id, sessionID: event.sessionID, callID: event.id, tool: call.tool, state: { status: 'error', error: event.error?.message ?? String(event.error), input: call.args } };
      await hooks.event({ event: { type: 'message.part.updated', properties: { part } } });
      return;
    }
    const output = event.result?.output;
    // Bind the child to its parent's held route before the call's end releases it.
    if (call.tool === 'task') await learn(output?.sessionID);
    const metadata = output !== null && typeof output === 'object' && typeof output.exit === 'number' ? { exit: output.exit } : {};
    await hooks['tool.execute.after'](input, { title: '', output: v2Text(event.result?.content ?? output?.output), metadata });
  });
  // A 2.x prompt names no model; the model is first known at experimental.model.resolve. So the
  // turn is delivered there, and a route is applied there, to the same provider only.
  const turns = new Map();
  await ctx.session.hook('prompt', async (event) => {
    turns.delete(event.sessionID);
    if (turns.size >= 512) turns.delete(turns.keys().next().value);
    turns.set(event.sessionID, { messageID: event.messageID, text: event.prompt?.text ?? '', sent: false, route: null });
  });
  await ctx.session.hook('experimental.model.resolve', async (event) => {
    if (event.kind !== 'primary') return;
    const turn = turns.get(event.sessionID);
    if (turn === undefined) return;
    if (!turn.sent) {
      turn.sent = true;
      await learn(event.sessionID);
      const from = { providerID: event.model.providerID, modelID: event.model.id, ...(event.model.variant === undefined ? {} : { variant: event.model.variant }) };
      const message = { id: turn.messageID, sessionID: event.sessionID, role: 'user', model: { ...from } };
      await hooks['chat.message']({ sessionID: event.sessionID, messageID: turn.messageID, agent: event.agent }, { message, parts: [{ type: 'text', text: turn.text }] });
      const to = message.model;
      if (to.providerID === from.providerID && (to.modelID !== from.modelID || to.variant !== from.variant)) turn.route = to;
    }
    const route = turn.route;
    if (route === null || route.providerID !== event.model.providerID) return;
    event.model = { ...event.model, id: route.modelID, ...(route.variant === undefined ? {} : { variant: route.variant }) };
  });
  await ctx.session.hook('context', async (event) => {
    const lines = [];
    await hooks['experimental.chat.system.transform']({ sessionID: event.sessionID }, { system: lines });
    for (const text of lines) event.system.push({ type: 'text', text });
  });
  await ctx.session.hook('compaction', async (event) => {
    const output = { context: [] };
    await hooks['experimental.session.compacting']({ sessionID: event.sessionID }, output);
    for (const text of output.context) event.system.push({ type: 'text', text });
  });
  // A failed provider call, in the shape the adapter reads. The retry hook is awaited by the turn,
  // so this is sent before a one-shot run exits (the event stream's copy can come too late). Only
  // the final failure is sent, and the harness's decision is left as it is.
  await ctx.session.hook('retry', async (event) => {
    if (event.decision?.retry !== false) return;
    const error = event.error ?? {};
    const details = { ...(typeof error.status === 'number' ? { statusCode: error.status } : {}), ...(typeof error.message === 'string' ? { message: error.message } : {}), ...(typeof error.response?.body === 'string' ? { responseBody: error.response.body } : {}), ...(error.response?.headers === undefined ? {} : { responseHeaders: error.response.headers }) };
    await hooks.event({ event: { type: 'session.error', properties: { sessionID: event.sessionID, error: { name: typeof error.status === 'number' ? 'APIError' : 'UnknownError', data: details } } } });
    // The forwarder starts its launcher after this returns; give it time before a one-shot run exits.
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
  const stop = new AbortController();
  void (async () => {
    try {
      for await (const event of ctx.event.subscribe({ signal: stop.signal })) {
        const data = event.data ?? {};
        const type = Object.hasOwn(V2_EVENTS, event.type) ? V2_EVENTS[event.type] : undefined;
        if (type === undefined) continue;
        if (type === 'session.created') {
          await started(data.sessionID, data.parentID, data.location?.directory);
          continue;
        }
        const properties = type === 'session.deleted' ? { info: { id: data.sessionID } } : data;
        await hooks.event({ event: { type, properties } });
      }
    } catch {
      // Observation never interrupts the harness.
    }
  })();
  return () => stop.abort();
};

export default { id: 'jevris', setup, server };`;
}

/** The export line each loader reads, by the manifest's `plugin.export` form. */
export const SHIM_EXPORTS = {
  // Kilo loads a PluginModule default export: { id, server }.
  default: "export default { id: 'jevris', server };",
  // OpenCode calls every exported function of a plugin file, so this file exports one.
  named: 'export const JevrisPlugin = server;',
  // OpenCode 2 loads only a default { id, setup }; `server` is kept for OpenCode 1.18.29+.
  definition: DEFINITION_EXPORT(),
} as const;

/** The harness values a rendered plugin needs; they come from plugins/<harness>/harness.json. */
export interface ShimTarget {
  readonly harness: ShimHarness;
  readonly launcher: string;
  readonly exportForm: keyof typeof SHIM_EXPORTS;
}

function replaceOnce(lines: string[], from: string, to: string): boolean {
  const at = lines.flatMap((line, index) => (line === from ? [index] : []));
  if (at.length !== 1) return false;
  lines[at[0] ?? 0] = to;
  return true;
}

/** Renders one harness's plugin file, or null when the template or the target is not the expected one. */
export function renderShimPlugin(template: string, target: ShimTarget): string | null {
  if (target.harness !== 'kilocode' && target.harness !== 'opencode') return null;
  if (!/^[a-z]+$/.test(target.launcher) || !Object.hasOwn(SHIM_EXPORTS, target.exportForm)) return null;
  const lines = template.split('\n');
  const ok =
    replaceOnce(lines, SHIM_PLACEHOLDERS.harness, `const HARNESS_ID = '${target.harness}';`) &&
    replaceOnce(lines, SHIM_PLACEHOLDERS.launcher, `const LAUNCHER_NAME = '${target.launcher}';`) &&
    replaceOnce(lines, SHIM_PLACEHOLDERS.exports, SHIM_EXPORTS[target.exportForm]);
  if (!ok) return null;
  const text = lines.join('\n');
  return text.includes('@JEVRIS_') ? null : text;
}
