# Model routing, route learning and owned workers

Jevris advises which model, and which effort level, suits a piece of work. For your main session it only advises: you, or your harness, decide. For owned workers, the harness runs that Jevris starts itself to do a leased task, it may choose the model and effort when the run starts, within the limits on this page.

- [Route advice](#route-advice)
- [Harness sign-in: subscription or API key](#harness-sign-in-subscription-or-api-key)
- [Access limits: when an account runs out](#access-limits-when-an-account-runs-out)
- [Models served by several hosts](#models-served-by-several-hosts)
- [Owned workers](#owned-workers)
- [Route learning](#route-learning)

## Route advice

```sh
jevris route --model claude-sonnet-5-5
jevris route --task fix-parser --slice bounded-edit
```

The same advice is the `jevris_plan_route` MCP tool and the `route` skill. It never switches a model and never overrides a model you pinned: `applied` is always `false`, and `--pin` (or `modelPin`) is always kept. A switch of the main session is priced with the cost of moving its cached prompt prefix to the new model; without `--warm-prefix` that cost is unknown, and the advice keeps the current model. Every option is in [cli.md](cli.md#jevris-route).

`mode` is the ceiling on everything below ([settings.md](settings.md#modes)). In `off`, `jevris route` is refused with `MODE_OFF`. Advice needs `advise` or above. A model switch or an owned worker needs `bounded-auto`, the default; `routing.mainSession`, `routing.managedWorkers` and `orchestration.enabled` can only narrow it.

The baseline model on Claude Code is Sonnet 5.6 (`claude-sonnet-5-6`): 1M tokens of context, 128K tokens of output, default effort `medium`. It was Sonnet 5.5 until 24 December 2026 and Opus 5.5 until 8 October 2026 (owner decisions). Opus 5.6 (`claude-opus-5-6`, $4 / $20 per million tokens) is the step up for very hard work and Haiku 5.5 the step down for easy work. Opus 5.6 needs 30-day data retention, so a zero-data-retention workspace steps up to Opus 5.5 instead. Each harness's baseline is its vendor's default on 24 December 2026: Codex's is GPT-6.3 Astra (`gpt-6.3-astra`, $8 / $40; Codex starts it at effort `low`) and Antigravity's is Gemini Neon (`gemini-4-neon`, $3 / $15; Antigravity's free and trial plans default to Gemini Helium instead). None has quality evidence here (the registry's `harnessDefaults`). The product ships a model registry snapshot (`multi-2026-12-24`) with seven providers: Anthropic (Opus 5.6, Sonnet 5.6, Fable 5.2, Haiku 5.5, Opus 5.5, and the legacy Fable 5.1, Sonnet 5.5, Opus 5, Sonnet 5 and Haiku 4.5), OpenAI (GPT-6.3 Astra; GPT-6.2 Astra and Sol; GPT-6.1 Sol and Terra; GPT-6 Astra, Sol and Luna; GPT-5.6 Sol, Terra and Luna), Google (Gemini 4 Neon, Carbon and Hydrogen; Gemini Helium; Gemini 3.8 Flash; Gemini 3.7 Flash (deprecated); Gemini 3.1 Pro preview), xAI (Grok 4.7, Grok 4.6), Z.ai (GLM-5.4, GLM-5.3, GLM-5.3 Flash), Moonshot (Kimi K3.1 Pro, Kimi K3) and DeepSeek (DeepSeek V4 Pro, DeepSeek V4.1 Flash). Every entry carries its sources, its list price in integer micro-USD beside the float form, any long-context tier or announced price change, and its provider's data terms per sign-in. Claude Sonnet 5.6 and Opus 5.6 (both released 21 December 2026) cost the same as the 5.5 models: $2 / $10 with $0.10 cache reads, and $4 / $20 with $0.20. Claude Fable 5.2 (9 November 2026) costs $8 / $40 with $0.20 cache reads, and needs 30-day retention. All three have 1M tokens of context, 128K of output, effort `low` to `max` and per-message effort that keeps the cache. Claude Code means them by `sonnet` and `opus` from 2.1.354 and by `fable` from 2.1.321. Claude Haiku 5.5 (`claude-haiku-5-5`, released 7 October 2026) costs $0.10 input and $0.50 output per million tokens for a prompt of up to 100,000 tokens ($0.01 cache reads, $0.125 and $0.20 for 5-minute and 1-hour cache writes) and five times every price above that, so the registry records a long-context tier. It has 1M tokens of context, 128K of output and effort `low` to `max` (default `medium`), with per-message effort that keeps the cache. The same text counts as about 30% more tokens than on Haiku 4.5. Haiku 4.5 stays at $1 and $5 as a legacy model; it is not deprecated, and the vendor's earliest retirement date for it was 15 October 2026. Contributors refresh it with the procedure in [CONTRIBUTING.md](../CONTRIBUTING.md#model-knowledge-refresh).

**Other providers pass the same gates, and two more.** The non-Anthropic entries are unevaluated: no signed prior covers them, so learning explores them only with the evidence described under [Board priors](#board-priors-for-a-model-with-no-calibration), and a model becomes eligible on a harness only from local evidence. Two gates are new. A model marked `requiresProviderConsent` (Kimi K3 and both DeepSeek models, whose providers train on content by default) is eliminated with gate `provider-consent` until you grant that provider consent (`jevris consent provider`). For an owned worker, a provider you are signed in to on an installed harness (an API key or a subscription) needs no grant unless you revoked it or the consent text changed, and any other provider needs one. Route advice, subagent routes and per-turn switches use the same rule for the session: its harness's own provider and its current model's provider count as signed in, and `jevris route` lists the providers its advice considered. Consent that cannot be read, for example with no store open, allows no provider. A model no installed harness reaches is eliminated with gate `no-harness` (`NO_HARNESS_FOR_PROVIDER`). A `preview` model (Gemini 3.1 Pro preview) may be named in advice, but an automated route, such as an owned worker's, eliminates it with gate `preview`. The default residency policy allows only `global` regions, so Grok, GLM, Kimi and DeepSeek also need an allowed region. An administrator can still replace the registry with an unsigned `model-registry.json` in the Jevris config folder, validated against the registry schema. Some rules are fixed in the code, so a replacement registry cannot loosen them. Moonshot, DeepSeek and any provider without a consent text always need a grant, whatever the file marks. A harness spelling must name its own provider (for example `moonshotai/` only for Moonshot) and never another registered model. A file that breaks this is refused as `MODEL_REGISTRY_INVALID`. See the [parity matrix](harnesses/parity-matrix.md).

### When the route has no slice

Routing is keyed by the task's slice (`bounded-edit`, `issue-fix`, `test-fix`, `refactor`, `feature`, `docs`, `review`, `research`, `debug`, `migration`, `terminal`). A route request with no slice cannot be priced, so it keeps the model (`UNKNOWN_SLICE`). The advice then says what to pass, and the answer's `needs` lists it: a `sliceId` or a `task`, and `session.warmPrefixTokens` (`--warm-prefix`) to price a switch (without it a switch keeps the model with `TRANSITION_COST_UNKNOWN`). Describe the task and Jevris classifies the slice for you:

```sh
jevris route --model claude-sonnet-5-5 --path src/parser.ts --path test/parser.test.ts --check test --title "fix the parser crash"
```

`--title`, `--path` (repeat it) and `--check` (repeat it) are the CLI form of the `task` object (`{ title, paths, checkIds }`) that `jevris_plan_route` takes. All are optional, and a `--slice` you give is used as it is.

- **Rules first.** Paths that are all documentation are `docs`; all tests are `test-fix`; a command with no files is `terminal`. These are facts, so Jev is not asked.
- **Jev when the rules are unsure.** With `jev.assist` at `classify` (the default, [settings.md](settings.md#jev-assist)), Jev is asked one bounded question: which listed slice fits, and how risky the task is (0 to 4). It sees only structured features: file counts per role (source, test, docs, config, CI), the extensions over a fixed list, protected-path class codes, check kinds, a verb class and size buckets. It never sees a path name or file content. The title goes only when source egress is approved ([privacy.md](privacy.md#what-can-leave-this-machine)), as one screened span.
- **A gate on the answer.** Jev's slice is used only when it is not `unknown`, its confidence is at least 0.6 with a margin of 0.15 over the next choice, and its risk score is 2 or lower. A Jev answer then overrides a weak rules guess, and the record keeps the rules alternative. Anything else falls back to the rules guess, or to no slice (the approved baseline stays). Paths in a protected class (CI, deploy, migrations, lockfiles, secrets, auth, git internals) are high risk by the locked rules and get no slice.
- **Milliseconds, honestly.** The decision cache answers a repeat of the same features in about 13 ms. A new question is a network call. Measured live on 2026-10-04 (jev-1.13.0, a real sidecar, one machine and one network location, 30 distinct task descriptions asked one at a time): a cold `route` took a median of 270 ms and a 95th percentile of 310 ms from the client's side, none was abandoned, and the same 30 asked again took 13 ms (95th percentile 14 ms), 28 of them answered from the cache. The first request of a fresh sidecar took 301 to 334 ms in four starts, with the connection opened when the sidecar started. Asked together, four `route` requests at once, three times (12 requests), took 232 to 429 ms and none was abandoned. Earlier on 2026-10-03, before the sidecar sent its requests over the keep-alive pool, opened the connection at start and wrote its journal only where a crash must be able to settle a decision, the same measurements were a median of 302 ms (95th percentile 344 ms), 39 ms for a repeat, 440 ms for the first request, and 3 of 12 concurrent requests passed the 700 ms wait and were answered by the rules. The sidecar's own work around a call is now four durable writes for a cold decision and one for a repeat (it was ten and three); `npm run bench:engine` measures it with the network taken out (28 ms cold and 10 ms for a repeat on the developer's disk, it was 66 ms and 36 ms). A task on a protected path asks nothing and answers in about 20 ms. Over a sequence of 100 requests drawn from 12 task shapes, 88 were cache hits. The call is abandoned at 700 ms (the 900 ms hot budget less 200 ms, and never more than the time the client has left less 100 ms) and the rules answer is used, with the reason `SLICE_DEADLINE`; with under 150 ms to wait Jev is not asked (`SLICE_NO_TIME`). That wait is the same whoever asks. A hook has the 900 ms hot budget. `jevris route` and `jevris_plan_route` ask the sidecar for the 5 s background budget, so that a loaded host does not fail the work around the call (the registry, the store, the record), but their Jev wait is still the hot budget's 700 ms, not 4.8 s: the sidecar tells the op the hot budget it runs with, and the wait is the smaller of the two budgets less 200 ms. A Jev that answers in 1.2 s or in 3 s is abandoned at 700 ms, and the route answers with the rules slice. An abandoned call is not cancelled at once: it may run on for one more second (the late grace), so an answer that comes inside it is still recorded and fills the decision cache, and the next identical route is a cache hit; an answer that comes after the grace (a Jev that holds for 3 s) is dropped and never recorded. A gate comes before the clock: `jev.assist off`, a mode below `observe` and the kill switch answer `SLICE_ASSIST_OFF`, `SLICE_MODE_OFF` and `SLICE_KILL_SWITCH` however slow the machine or its disk is, and never `SLICE_DEADLINE`. These are one developer's measurements, not a benchmark.
- **Advice only.** A classified slice is labelled as Jev's or the rules', shown as `task slice` and `slice risk` in the output, recorded as a `slice-classify` decision (`jevris explain <decision-id>` shows what was asked, what answered, the confidence, whether the cache answered, the rules alternative and the evidence names), and never becomes a learned arm, a signed prior or a model switch. `jev.assist off` makes it rules-only.

### Slice hints for the tasks of a plan

`jevris plan` and `jevris plan --submit` give every task of a sound plan the same hint, so a person reading the plan sees each task's slice and risk beside it:

```text
task T2: slice bounded-edit (suggested by Jev, advice only); risk low
task T3: slice refactor (declared in the plan; Jev agrees); risk low
task T4: no slice suggested (a protected path or a high risk, so the approved baseline stays); risk high
```

The evidence is the task's own write scopes, acceptance check ids and title, reduced to features exactly as for a route request, and the rules, the gates and the privacy rules are the same: rules answer first when they are sure, Jev is asked from counts and categories otherwise, no path name is sent, and the title goes only when source egress is approved. What is new is the bound on a plan, which can hold many tasks:

- **At most 8 tasks asked per plan, together.** The tasks that need Jev go in as few requests as the 12-question cap allows, six tasks to a request (two questions a task), so a plan of up to six is one request and a plan of eight is two, sent at the same time. Each task keeps its own answer, its own gates and floors and its own recorded decision; the request names a task's facts by its index and carries counts and codes only, and with source egress approved each title is one screened span led by its task. Tasks with identical features share one question, a task whose features were answered before (by an earlier plan or by `jevris route`, in this workspace, by this sidecar, within ten minutes, like the decision cache) is not asked again, so a plan that adds one task to an earlier one asks only about the new task, and the decision cache answers a repeat. A task past the cap gets the rules answer with the reason `PLAN_JEV_CAP`. Tasks that declare no slice are served before those that do. A plan labels at most 256 tasks (the first 256 in the plan's order); the rest are left unlabelled, and the plan itself is checked in full.
- **One shared wait.** The requests run at the same time inside one wait of at most 700 ms, within the time the plan request has left. Measured live on 2026-10-04 through a real sidecar, a plan of a docs task and two tasks for Jev took a median of 276 ms (95th percentile 353 ms) and none of 15 passed the wait, and a plan of six tasks for Jev took a median of 305 ms (360 ms) and none of 10 passed it; with one request per task, as before, the same plans took a median of 538 ms (612 ms) with 3 of 30 past the wait on 2026-10-03, and, measured the same way on the same day as the batched ones, six tasks took 589 ms (one of six past 700 ms) and eight took 797 ms (all six past it), where batched they took 366 and 360 ms. Batching is also cheaper (six tasks: 202 micro-USD against 282; eight: 248 against 376) and labelled the same 24 of 24 tasks as expected both ways. The same plan asked again took 38 ms. A request still out when the wait ends is dropped and its tasks keep the rules answer (`PLAN_JEV_DEADLINE`, or `PLAN_JEV_NO_TIME` when too little time was left to ask). A plan says `PLAN_JEV_DEADLINE` whichever ends first, its own wait or Jev's call (the call is given that same wait as its deadline); `SLICE_DEADLINE` and `SLICE_JEV_DEADLINE` are the route's.
- **A slice the plan declares stands.** A task's `sliceId` is shown as given, with what the classifier makes of it ("Jev agrees", "Jev suggests issue-fix, advice only"). Both are recorded, so a later report can score Jev against slices people declared.
- **Advice for a person, nothing more.** The hint is not stored in the plan, is not part of what `--submit` creates, never changes the graph, a task, its slice or its route, never becomes a learned arm or a signed prior, and starts nothing. The `sliceSuggestions` field of the result (`taskId`, `slice`, `source`, `risk`, `confidencePercent`, `reasonCode`, `decisionId`) is additive, and a plan that is not sound (a cycle, an unknown dependency, a duplicate id) gets none.
- **Gates.** `jev.assist off`, a mode below `observe`, the kill switch, the budgets, the Jev circuit and the question and byte caps all apply as for a route. With any of them the hint is the rules answer and the line says so. With no sidecar running, the rules hints still print.
- **Recorded.** Each task's hint is one `slice-classify` advisory decision (`jevris explain <decision-id>` says it was a plan task and, for a declared slice, whether the classifier agreed). `jevris plan --submit` records each under the id of the task it has just created, and that decision is joined to the task's outcome through the decision and outcome ledger when the task is verified. A plan check (`jevris plan`, `jevris_plan`) records its decisions with no task id, because its tasks do not exist: a task called `T1` in a plan that was only checked must never be scored with the outcome of a real `T1` that a later plan creates. A repeat of the same plan records nothing twice, but only inside one running sidecar: what was recorded is remembered in its memory, so after a restart the same plan records again. Recording is held to the plan request's own time, as the questions are: if the records run past it, the labels come back without decision ids (the sidecar's trace says `PLAN_JEV_RECORD_LATE`), the records already under way finish on their own (a check of the same plan that arrives meanwhile does not start them again) and the rest are not started.

## Harness sign-in: subscription or API key

Each harness can run on your subscription login or on a vendor API key. Both are supported equally. Jevris reads only which mode is in use, never a key, a token, an email or an account id.

### Stating the mode: `workers.json`

`workers.json` in the Jevris config folder (see [configuration.md](configuration.md#folders)) states the mode per harness, and optionally which harness runs each model provider's models:

```json
{
  "schemaVersion": "jevris-workers-1",
  "auth": { "claude": "subscription", "codex": "api-key", "opencode": "subscription", "kilo": "auto", "antigravity": "auto" },
  "harness": { "anthropic": "claude", "openai": "codex", "xai": "opencode", "google": "antigravity" }
}
```

| Key | Values |
| --- | --- |
| `auth.<harness>` | `auto` (the default), `api-key` or `subscription`, for `claude`, `codex`, `opencode`, `kilo` and `antigravity`. |
| `harness.anthropic` | `claude`, `opencode` or `kilo` |
| `harness.openai` | `codex`, `opencode` or `kilo` |
| `harness.xai` | `opencode` or `kilo` |
| `harness.google` | `antigravity`, `opencode` or `kilo` |
| `harness.zai`, `harness.moonshot`, `harness.deepseek` | `opencode` or `kilo` |

For Claude Code and Codex, `auto` means `api-key` when the harness's vendor key is set in the environment (`ANTHROPIC_API_KEY` for Claude Code; `OPENAI_API_KEY` or `CODEX_API_KEY` for Codex), and `subscription` otherwise.

OpenCode and Kilo hold their own logins and keys for each model provider, so for them `auto` follows what the harness holds for the provider of the model being run, first match wins:

1. The provider's key is set in the environment (for example `XAI_API_KEY` for a Grok model): `api-key`.
2. The harness's credential list cannot be read (not installed, or not probed in a test run or under a home that is not your account's own): `subscription`.
3. The harness has an API key stored for the provider: `api-key`. A run on a stored key is billed to that key and recorded as `api-key`, never as a subscription.
4. The harness has an OAuth login stored for the provider: `subscription`. An Anthropic login does not count; see the Claude rule below.
5. Nothing is stored for the provider: the run is refused before it starts with `<PROVIDER>_NO_LOGIN` (for example `XAI_NO_LOGIN` or `OPENAI_NO_LOGIN`), and the message says how to sign in or store a key in the harness, or which variable to set.

Each run records the mode it used and where the mode came from: `declared` (workers.json), `environment`, `stored-key`, `stored-login` or `undetected`. Jevris reads only each stored credential's provider and type, never a value. `undetected` is a subscription Jevris assumes but never saw, so on its own it does not count as signed in for the provider-consent default. The provider counts once Jevris has seen a harness on this machine run one of its models (a main session's reported model, or an owned run's). Until then a model from it runs only with its consent, a key in the environment, or the mode declared in workers.json (for example `"auth": {"claude": "subscription"}`). Antigravity signs in only with Google: its `auto` is always that sign-in, and `api-key` is refused. A file that is not valid JSON, lacks the `schemaVersion`, or names an unknown harness, provider or value refuses every owned worker until it is fixed. `jevris doctor` prints `workers.json: <problem>; owned workers are refused until it is fixed`.

### What doctor shows

For each installed harness, `jevris doctor` prints one auth line, for example:

```text
harness claude auth: subscription (auto: no vendor key in the environment; the harness reports a subscription login)
harness opencode auth: api-key (stated in workers.json; not detected; XAI_API_KEY in the environment for Grok models)
harness antigravity auth: google sign-in (auto: always its Google sign-in; Antigravity refuses api-key)
harness kilo auth: unknown (not detected, and not stated); state it in <config>/workers.json (subscription or api-key), for example {"schemaVersion":"jevris-workers-1","auth":{"kilo":"subscription"}}
```

Doctor asks each harness which sign-in it holds, with commands that only read:

- Claude Code: `claude auth status --json`. Codex: `codex login status`.
- OpenCode and Kilo: `opencode auth list` and `kilo auth list`. Jevris reads only each stored credential's provider and type, never a value. A stored OAuth login is a subscription, stored keys only are an API key, and no credential is no login. An Anthropic OAuth login does not count, because a Claude subscription runs only in Claude Code. This line sums up the harness as a whole; a run decides for the provider of its model, in the order above.

Doctor never runs these probes in a test run, or under a home that is not your account's own. `jevris install` runs the same detection. On a terminal it asks once for each harness it cannot detect and records the answer in `workers.json`, keeping the rest of the file. A stated mode in `workers.json` always wins over detection.

### Rules that follow from the mode

- **A subscription run never sees a vendor key**, so it cannot bill a key by accident. **A key run never sees a subscription token** (`CLAUDE_CODE_OAUTH_TOKEN`, `CODEX_ACCESS_TOKEN`), so it cannot spend your plan by accident. Values are moved in memory only; nothing is written to disk or argv.
- **Claude and the Agent SDK.** Anthropic does not allow third-party products to use a claude.ai login through the Claude Agent SDK. So the Agent SDK runs only with an API key (`ANTHROPIC_API_KEY`). On a subscription, Jevris runs your installed Claude Code (`claude -p`) under your own login.
- **Claude models in OpenCode or Kilo** need `api-key` mode: `ANTHROPIC_API_KEY` in the environment, or an Anthropic API key stored in the harness. A Claude subscription login runs only in Claude Code, so Jevris refuses the run with `ANTHROPIC_LOGIN_THIRD_PARTY`.
- **Grok models (xAI)** run in OpenCode or Kilo. On a subscription they use the harness's own SuperGrok login, and the run never sees `XAI_API_KEY`. In `api-key` mode they use `XAI_API_KEY` or an xAI key stored in the harness; declaring `api-key` with neither is refused with `XAI_API_KEY_MISSING`. Under `auto`, the order above applies: `XAI_API_KEY` or a stored xAI key is `api-key`, a stored SuperGrok login is `subscription`, and nothing stored is `XAI_NO_LOGIN`. Whether a SuperGrok plan covers third-party harnesses is unconfirmed, so an HTTP 403 from xAI is named `XAI_PLAN_NOT_ELIGIBLE`, and an HTTP 401 or a missing login `XAI_AUTH_FAILED`, each with its fix.
- **Antigravity** runs only on its Google sign-in. A subscription run sees no vendor or Google key. Jevris reads this as within Antigravity's terms: it runs the official `agy` binary under your own sign-in and never takes that sign-in or its model access into another harness, product or API client, which is what the terms forbid. So owned workers, routing and exploration among Gemini models on Antigravity use that sign-in. Gemini in OpenCode or Kilo follows the Gemini API terms for the sign-in used there.
- Whether driving the other harness CLIs under a subscription is acceptable under each vendor's terms is flagged for the owner's legal review. It is not asserted as settled.

### Costs follow the mode

| Mode | What Jevris counts |
| --- | --- |
| API key | Dollars, priced per token from the model registry. |
| Subscription | Usage-limit consumption. There is no per-token charge, so dollars appear only as a labelled API-equivalent estimate. |

Usage is compared only within one vendor's pool. A Codex allowance and a Claude allowance are not the same currency. When route learning weighs a candidate from another vendor than the baseline, for example GPT-6 Luna against Opus 5.5 on a subscription, it compares API-equivalent dollars instead. Explain then says "API-equivalent dollars, an estimate". The same vendor, or an API key, keeps the rule in the table.

**Access limits.** When a run or a session hits a rate limit, a usage window, exhausted credit or a blocked account, Jevris pauses that account on this machine; see [Access limits: when an account runs out](#access-limits-when-an-account-runs-out).

A limit is recorded as an outcome, not as the task failing. With some harnesses on each mode, each harness is priced by its own mode. `jevris route --auth-mode <mode>` labels a main-session switch cost the same way, and `jevris cost-report` keeps Jevris's own decision costs apart as actual, API-equivalent estimate and counterfactual. Those decision calls to Jev are capped at 5 USD per calendar month (UTC); when that is spent, decisions run rules-only until the next month. The cap is not user-settable in this release (see [configuration.md](configuration.md#the-jev-decision-budget)).

## Access limits: when an account runs out

A harness can stop because its account has run out: a short rate limit, a usage window (a 5-hour, daily or weekly allowance), exhausted credit, or a blocked account or refused key. Jevris notices this from the harness's own error, pauses that account on this machine, and keeps routing and owned workers away from it until it recharges. It never spends a call to test whether a pause has ended. A pause only narrows what Jevris routes and launches; it never grants anything. An overloaded provider is different: it is the provider's load, not your account, so it is never recorded as a pause.

### What Jevris notices when you run out

This is the state of this release, per harness and sign-in. "Owned run" is a worker Jevris starts; "session" is your own interactive harness session. A session's sign-in is not known to the hook, so a pause from a session applies to both sign-ins of that harness and host, owned runs included.

| Harness and source | Rate limit | 5-hour or daily window | Weekly window | Credit exhausted | Account blocked or key refused |
| --- | --- | --- | --- | --- | --- |
| Claude Code, owned run, API key (Agent SDK) | Yes, reset from the response headers | Yes, with the reported reset | Yes, with the reported reset; an Opus-only or Sonnet-only weekly limit pauses only that family | Yes, no expiry | Yes, no expiry |
| Claude Code, owned run, subscription (`claude -p`) | Yes, from the rejected rate-limit event or the rate-limit error code | Yes, the five-hour window with its reset | Yes, with its reset; an Opus or Sonnet weekly window pauses only that family | Yes (billing error code), no expiry | Yes (sign-in error code), no expiry |
| Claude Code, session | Yes, 60 s backing off to 1 h | Yes, until the stated reset; "You've hit your session limit" or "usage limit reached" with no usable time is paused as a 5-hour window, doubling on repeats | Yes, 7 days or the stated reset; a limit that names Opus or Sonnet pauses only that family, any other every Claude model on that account | Yes, no expiry | Yes, no expiry |
| Codex, owned run (either sign-in) | Yes, from a pinned wording (Codex reports limits only as text) | Yes, from a pinned wording | Yes, from a pinned wording | Held as a timed 5-hour window, unless `access.detect` is certified for your Codex version | Held as a timed 5-hour window, unless `access.detect` is certified for your Codex version |
| Codex, session | No: Codex hooks carry no failed-turn error | No | No | No | No |
| Kilo and OpenCode, owned run (either sign-in) | Yes, reset from the response headers, else 60 s backing off to 1 h | Yes for Z.ai's window codes, and for a 429 whose headers give a reset more than 1 h away | Yes for Z.ai's weekly code | Yes (HTTP 402 or a credit code), no expiry | Yes (`ProviderAuthError` or HTTP 401), no expiry, with the sign-in command |
| Kilo and OpenCode, session | Yes, reset from the response headers, else 60 s backing off to 1 h | Yes for Z.ai's window codes, for any 429 whose headers give a reset more than 1 h away, and for a 429 that says "session limit" or "usage limit reached" with no reset header (a 5-hour window) | Yes for Z.ai's weekly code, or when the error says weekly | Yes (HTTP 402 or a credit code), no expiry | Yes (HTTP 401 or an auth error), no expiry |
| Antigravity, owned run | Yes for a per-minute or per-second limit | Yes for a daily or usage quota, for the default time (a stated reset is not trusted) | Yes, weekly quota | Held as a timed pause, never one with no expiry | "API key was reported as leaked" and "The API key is missing, invalid, or expired.", each held as a timed pause |
| Antigravity, session | Yes for a per-minute or per-second limit, 60 s | Yes for a daily or quota limit, 5 h (a stated reset is not trusted) | Yes, 7 days | Held as a 5-hour pause, never one with no expiry | "API key was reported as leaked" and "The API key is missing, invalid, or expired.", each held as a 5-hour pause; other refusals are not recognised |

Where the table says "Yes", the pause starts from that harness's own error channel. Where it says 5 hours, that is the default base of a usage window; a workspace's route-learning cooldown changes it ([What is paused](#what-is-paused)). A session is watched only when its hooks are installed:

- **Claude Code** registers its `StopFailure` hook only once a certification record proves `access.session` for your installed Claude Code (see the [parity matrix](harnesses/parity-matrix.md#access-limits)). Until then a Claude Code session's limit is not read at all. `jevris install --harness claude` adds the hook once the record allows it, and `jevris doctor` says when the two disagree.
- **Antigravity** sessions are read through its `Stop` hook, which install enables once `hooks.observe` is certified.
- **Kilo and OpenCode** session events are always installed.

A session whose provider endpoint is redirected (a custom base URL, `apiKeyHelper`, or a project config that redefines the provider) records nothing, because Jevris cannot tell whose account it is.

**Owned runs.** An owned run through a harness CLI ends as `access-limit` (or `overloaded`), not as the task failing, and records the pause the table gives. Each port reads its harness's own error channel; `jevris certify` checks those readers (the `<harness>.access-limit.*` cases, `access.detect`). A run whose endpoint is redirected (a base-URL override, a custom provider, or a project config that redefines the provider) reports no limit, for the same reason as a session. A subscription run has no key to fingerprint, so its pause with no expiry clears with `jevris route limits clear` or a later success.

**Codex usage read (ChatGPT sign-in).** Besides reading errors, the Codex model listing asks Codex once how much of the plan is left (`account/rateLimits/read`, answered by OpenAI from your own login; no model runs and nothing is billed). It is sent only when `routing.modelListing` is on and `models.list` is certified, never with `CODEX_API_KEY` or `OPENAI_API_KEY` in the environment, and only when `codex login status` says ChatGPT. It waits at most 3 s after the models. A used-up window, or usage reported as not allowed, pauses owned Codex runs on that sign-in until the reset, always as a timed pause. A reading lifts a pause only when `access.usage-read` is certified for your Codex version. The reading must also say usage is allowed and show no used-up window. Even then it lifts only that sign-in's usage-window pauses last seen at least 2 minutes before the reading, never exhausted credit, a blocked account, a rate limit or a held text match. Certify case `codex.usage-read` proves the read under the operating system's network isolation (macOS `sandbox-exec`, Linux a network namespace with only loopback). On Windows, or where that isolation cannot start, the feature stays unsupported (`ACCESS_USAGE_ISOLATION_UNAVAILABLE`) and a reading only sets pauses. See [codex.md](harnesses/codex.md).

### What is paused

A pause covers one harness, one sign-in (API key, subscription, or unknown for a session) and the serving host that answered. A rate limit also names the model, and a weekly family limit names the family; every other class pauses the whole account on that host. For a Claude or Codex API key that Jevris passes to an owned run, the pause also carries a 16-character fingerprint of the key, so a pause with no expiry on that key covers another harness using the same key. An owned run through OpenRouter on an API key carries the fingerprint of the host's own key (`OPENROUTER_API_KEY`), never the maker's, and a direct Kilo or OpenCode run on an API key carries the fingerprint of the one maker key Jevris passes. A host key and a maker key therefore never clear each other's pauses. The Kilo Gateway is a sign-in, not a key, so its pauses carry no fingerprint.

| Class | How long |
| --- | --- |
| Rate limit | 60 s, doubling on each repeat up to 1 h. A reported reset more than 1 h away makes it a usage window. |
| Usage window | The reported reset, when it is in the future and at most 8 days away. Otherwise the base, doubling on each repeat up to 7 days: 5 hours, or the workspace's route-learning cooldown (`limitCooldownHours`, clamped to 15 minutes to 168 hours) when its learning state sets one; a weekly window is 7 days. The doubling starts again after 7 quiet days. A limit that says it is a session or usage limit is a usage window even with no usable reset, never a 60-second rate limit. |
| Credit exhausted, account blocked | No expiry, when the harness or API reports it in a structured field, or when a pinned text pattern matched on a channel that a signed certification record proves for the running harness version (`access.detect` for an owned run, `access.session` for a session, at the version the session reported, else the installed one). Any other wording matched only as text is held as a timed usage window instead, so a changed or forged message cannot pause an account for good. |
| Overloaded | Never paused. An owned run's task is blocked with `PROVIDER_OVERLOADED`. |

### What a pause does

- **Owned workers.** Before each launch the runner checks the record. A paused scope launches nothing, and the task is blocked, never failed, with a reason naming the class, the scope and when it ends, for example `ACCESS_LIMITED: usage-window on claude api-key anthropic paused until 2026-09-28T17:00Z (reported); resumed once then if owned workers run automatically and its checks are still approved, else start it again then`. Every owned path checks it:
  - A routed task leaves paused models out. When the baseline itself is paused, the router picks the best model that is not (`BASELINE_ACCESS_LIMITED`).
  - When the router does not launch (routing not certified, or no route), the approved model goes to the same launch check. A paused baseline therefore launches nothing, and the task is blocked with `ACCESS_LIMITED`; there is no fallback port that runs it anyway.
  - The one bounded escalation skips a paused model, and a task that names no model leaves paused models out of its default set.
  - Route learning labels a run that hit a limit `usage-limited` on every path (routed, unrouted, uncertified and escalated). It is counted, never a success or a failure.
- **Subagent routes and main-session turns.** A route never proposes a paused model, and it answers `ACCESS_LIMITED` when its target is paused. When your current model is paused, a main-session turn gets advice only; Jevris never moves your session to another model to escape a limit.
- **Every workspace on the machine.** The record is per machine, so a limit hit in one workspace pauses that account for the others too.

### How a pause ends

- A timed pause lifts at its reset. Entries are removed 7 days after they lift.
- Any pause clears when a run on exactly that scope then succeeds. A session's pause clears when a later turn in it finishes without an error; the failed turn itself never clears its own pause.
- A pause with no expiry clears with `jevris route limits clear`. For a Claude or Codex API key that Jevris passes, it also clears when that key changes; so does a pause from an owned run through OpenRouter when the `OPENROUTER_API_KEY` Jevris passes changes (its reason says "the openrouter API key"), and a pause from a direct Kilo or OpenCode run on a maker's API key when that maker's key changes (for example "the moonshot API key"). For Kilo and OpenCode, Jevris fingerprints a maker key only when exactly one distinct key is set across that maker's variables. A maker whose key sits in two variables with different values (`GEMINI_API_KEY` and `GOOGLE_API_KEY`, or `OPENAI_API_KEY` and `CODEX_API_KEY`) gets no new-key clear there, because which one the harness reads is not known. Only the environment key is seen: a key set in the Kilo or OpenCode config (`provider.<id>.options.apiKey`) is not, so changing it does not clear a pause. Antigravity has no key Jevris passes, so its pauses never clear on a new key. The task reason names only the ways that apply to it.
- **A blocked task resumes by itself, once per limit episode.** While the sidecar runs, it checks every minute; with the sidecar stopped, nothing resumes. A task blocked with `ACCESS_LIMITED` or `PROVIDER_OVERLOADED` goes back to ready, and owned work continues, only when all of these hold:
  - automatic workers are on (`orchestration.enabled` and `routing.managedWorkers` `bounded-auto`) and the kill switch is clear;
  - the wait is over: the reset time passed, the pause was cleared (by you or by a later success), or a new key was stored for that harness;
  - no pause covers the task's model on the harness and sign-in it ran on;
  - the task is still blocked for that reason, and every acceptance check of the task is still approved.

  A pause with no reset time resumes the task only after it is cleared: by you with `jevris route limits clear`, by a later success, or by a new key for Claude, Codex, an owned run through OpenRouter, or a direct Kilo or OpenCode maker key. An overloaded task is retried the same way after the time its reason gives, up to 3 times. If the task hits a limit again after its one resume, or its retries are used up, it waits for you: its reason says so, and you start it again. In advise or observe mode nothing resumes, and an access record that cannot be read resumes nothing (`ACCESS_LIMITS_UNREADABLE`).

### Seeing and clearing pauses

```sh
jevris route limits
jevris route limits --json
jevris route limits clear 2
jevris route limits clear --all
```

- `jevris route limits` lists each pause in force with its number, class, scope, when it lifts (or since when) and whether it came from an owned run or a session. It reads the record directly and needs no sidecar.
- `jevris route limits clear` removes the numbered pauses, or all of them. It works only for a person at an interactive terminal, asks once, has no `--yes`, needs the running sidecar and is audited (the count and classes only).
- `jevris status` shows `access limits: N active (see jevris route limits)` and one line per pause while any pause is in force, and says so when the record cannot be read or is full. `jevris doctor` reads the record without a sidecar and prints an `accessLimits` count line and one `accessLimit` line per pause, in the same words; a timed pause is information there, while a pause with no expiry, or a record it cannot read, is an action ([troubleshooting.md](troubleshooting.md#reading-the-doctor)).
- `jevris status` also shows the last Codex usage reading per sign-in, under `usage readings (the harness's own account windows):`. For each window it shows a band (under 50%, 50-80%, 80-100% or used up), whether it is weekly, and its reset, plus "usage not allowed" when Codex said so. It never shows the percentage or the raw reading. `jevris doctor` prints one `accessUsage` line per reading. A used-up window or usage not allowed is an action there; anything else, including an unreadable readings file (`ACCESS_USAGE_UNREADABLE`, which pauses and lifts nothing), is information.
- If the record cannot be read, it pauses nothing, so the harness's own limit is what stops a launch. `jevris route limits clear --all` rewrites it empty. The record is described in [configuration.md](configuration.md#retention) and [privacy.md](privacy.md).

## Main-session turns on Kilo and OpenCode

With `routing.mainSession` at `plugin-bounded-auto` (the default; see [settings.md](settings.md)), the Kilo and OpenCode plugins ask the sidecar before each main-session turn whether to switch that turn's model. The sidecar's `route.turn` answers. Only that turn's model changes, and your configuration stays as it is.

It names a model in one of two ways. Learned evidence always comes first:

- **A promoted slice.** The turn's task slice has a promoted model in this workspace's route learning, learned against the model the session is running (its baseline); that model is in the registry, usable today and named on that harness (its `provider/model`, with a variant for a learned effort); and its provider is the session's own, or you have granted consent for it (`jevris consent provider`).
- **The tier rule (from 8 October 2026).** Where no slice is promoted, the shared [model tier](#model-tiers) of the linked task's work may name the model: a cheaper model of the session's own provider for small, low-risk work (a step down), or a dearer one for very hard work (a step up). It is rules first, makes no Jev call on the turn, and moves only inside the session's own provider (a Kilo or OpenCode session on GPT stays on OpenAI, one on Gemini stays on Google). It needs a task linked to the session, so a session with no linked task still gets nothing. Jev's choice enters only through a recent `jevris route` for the same session or harness (kept for ten minutes), and only when it picked a dearer rung than the rules did. Under `plugin-bounded-auto` and every gate below it switches the turn (reason `TIER_RULE`, or `TIER_JEV`); below that, or with a gate shut, it is advice (`TIER_RULE_ADVICE`) with the reason. A harness that has not yet run or listed the rungs has no ladder, and the tier rule does nothing there until it has. Before this decision, only a promoted slice could switch a turn (OD-8).

A pin, the kill switch, an unregistered or gateway model, or a turn with neither a promoted slice nor a tier move each give an abstention with its reason.

A route keeps the session's host. A host is the service that receives the request: the maker's own API, a gateway such as OpenRouter, or a third-party host.

- **Same maker.** The new model is written through the provider id the session already uses, so a `moonshotai-cn` or `google-vertex` session stays there. A change of effort only keeps the session's model id exactly.
- **Another maker.** Another maker's model is served by another host, so it is written only when this harness has listed or run the model through exactly one host, with one spelling there and a known price. `jevris explain` then says the host changed, and the route stays advice until the harness's `route.host` certify case passes. Otherwise the answer is `NOT_ON_SESSION_HOST`, naming the hosts seen, and the model stays as it is. Moonshot (`moonshotai`, `moonshotai-cn`) and Google (`google`, `google-vertex`) each have two hosts on Kilo and OpenCode, so where both have been seen Jevris never picks one for you.
- **A session model Jevris cannot read.** A session whose model id names no host Jevris knows gives `HOST_UNKNOWN`, and every route from it abstains.
- **Gateways and inference hosts.** Jevris reads a gateway or inference-host id (`openrouter/...`, the Kilo gateway's `kilo/...`, `nvidia/...`) as a registry model served by that host ([Models served by several hosts](#models-served-by-several-hosts)). A session on a gateway keeps it: the new model is written through the same gateway, with a spelling this harness has listed or run there. A direct session moves to a gateway only when that gateway is the one host seen serving the model here, you have granted it, and its price for the model is known. A host whose id Jevris does not pin gives `HOST_UNKNOWN`.

A same-maker route through the maker's own API is switched under the harness's `session.route` certify case, as before. A route that changes host, or goes through a gateway or inference host, is advice only until the harness's `route.host` certify case also passes ([Models served by several hosts](#models-served-by-several-hosts)).

A harness the host ledger has no version for (not installed here, or no session of it seen yet) shows `HARNESS_NOT_SEEN` instead of an uncertified turn route, because there is nothing to certify. A named model switches the turn only when the mode is `plugin-bounded-auto`, the task's approved scope has the turn gate open and the task is low-risk. The gate is open when the session is linked to that task: an owned worker's session, linked from the moment its harness first names the session id, or a session you linked from a terminal with `jevris route --task <id> --link`, or with `jevris handoff import <capsule.json> --link` when you continue a handed-off task (undo either with `jevris route --unlink`; `jevris status` lists the links, including those of your owned workers' worktrees, marked `worker`, up to 16). A session that only happens to run beside one active task gets advice, `SESSION_NOT_LINKED`. The gate also needs the harness's `session.route` certify case passes, the kill switch allows it and no budget is exhausted. Otherwise the answer is advice, with the reason it was not switched (for example `MAIN_SESSION_ADVICE_ONLY`, `TURN_ROUTE_UNCERTIFIED` or `RISK_NOT_LOW`), and you can switch yourself. Claude Code, Codex and Antigravity main sessions stay advice only.

**A tier step up keeps every one of those conditions except "the task is low-risk"**: work that needs a stronger model is not low risk (a protected path, a migration), so asking for it would make a step up impossible. The mode, the harness's `session.route` certification, the kill switch, the budget, **the link to the task**, the pin, consent, the model's eligibility on this harness, serving hosts (`route.host`) and access limits all still apply. A step down keeps the low-risk condition as it is today.

`jevris status` shows, per harness, the main-session mode and whether its turns can be switched, or why not. A turn that named a model is recorded once per message, and `jevris explain <decision-id>` shows the mode it ran under, whether its model was switched or only advised, and the session link it was decided under while that link still stands (or that the session was not linked).

## Subagent routes

When a harness starts a subagent, Jevris may propose its model, and on every harness whose hook can set it, apply it, for that one call only. The session's own model is never changed (hooks cannot), and Jevris never proposes over an explicit model or a pin. Three things can name the model, in this order:

- **Learned or signed evidence** (every harness): an active learned slice for that subagent type, or a signed prior. It wins when present. Neither exists in 1.2.
- **The tier** (every harness, from 8 October 2026, rules-based): with no learned or signed evidence, the launch goes to a rung of the session model's own provider, chosen by the shared [model tier](#model-tiers) and the launch's own risk. Down for a low-risk launch; up, for a write-capable launch, only when the tier rule judged the session's own work very hard. See below.
- **The launch's own risk on Claude Code**, when no ladder exists (the older rule from 2026-10-08: a low-risk launch to a cheaper Claude model).

| Harness | Tool | The route sets | A learned effort |
| --- | --- | --- | --- |
| Claude Code | Agent | the family alias (`haiku`, `sonnet`, `opus`, `fable`), only when the alias means that model | not carried: abstains |
| Codex | `spawn_agent` | Codex's model id (a model with its own Codex preset row) | not applied, by design: the route sets the model only |
| Kilo | `task` | the child session's `provider/model` | the variant |
| OpenCode | `task` | the child session's `provider/model` | not carried: abstains |
| Antigravity | none | nothing: the advice is shown as text | none |

### The tier route, provider-neutral

The baseline is the session's own model, whatever its provider, and the ladder is that model's provider's rungs by price (a Claude Code session on Sonnet 5.6: Haiku 5.5 below, Opus 5.6 above; a Codex session on GPT-6.2 Sol: GPT-6 Luna below, GPT-6.3 Astra above; a Kilo or OpenCode session on GPT or Gemini: that provider's rungs, spelled `provider/model` through the host the session already uses). A rung is offered only from the models eligible for this session on this harness and sign-in, so every gate of the route still holds: consent, lifecycle, found-gone, access limits, serving hosts (`route.host`) and eligibility on the harness. A session model Jevris does not know has no baseline and no route (never Claude's).

- **Down.** A read-only built-in (Explore, Plan) is low risk, and a write-capable launch that Jev lowered at the floors is as well (see below). Low risk goes to the provider's cheapest rung. Medium goes to its step-down rung, but only when that is another rung than the cheapest: a Sonnet session has only Haiku below it, so medium changes nothing there; an Opus session has Haiku (low) and Sonnet (medium). High changes nothing. So for a Sonnet session Explore and Plan go to Haiku 5.5, and for a GPT-6.2 Sol session to GPT-6 Luna.
- **Up (the owner's decision of 8 October 2026, amending "never dearer than the session").** A **write-capable** launch (general-purpose or a custom type) goes to the step-up rung **only when the shared tier rule judged the session's own work step-up**: a protected path other than a lockfile alone, a migration, a wide change, the same failure repeated, a deep plan or a blocked hand-off. A read-only launch never goes up. The route says so ("the session's work was judged very hard by the tier rules (TIER_...); a rules-based default, not a learned route and not a signed prior"), reason code `SUBAGENT_ROUTE_TIER_UP`, basis `tier-rule-up`. It is never a learned route and never a signed prior, and Jev is not asked for such a launch.
- **No Jev call on a subagent hook.** The session's tier is read from a memo of the last time the tier of the session's work was judged (by `jevris route` with a task, or the tool of the same name): ten minutes, in the sidecar's memory only, ids and codes, never a title or a path. With no fresh memo, or one judged against another model, the session counts as baseline, so nothing goes up. A route request that names no session id (the CLI and the MCP tool do not) leaves the memo under the harness for the workspace, so the hook finds it; two sessions of one harness in one workspace share it for those ten minutes.
- **Features only.** No prompt and no description leaves the machine for a subagent: the sidecar sees the subagent type's class, the size bucket of the tool input and, for the tier, the codes of the memo.

**What is live and what is dormant, per harness.**

| Harness | Eligibility the rungs need | On a fresh machine |
| --- | --- | --- |
| Claude Code | Claude Code's own family aliases count once `hooks.route` is certified (`HARNESS_ALIAS`); runs and listings count too | Live as soon as `hooks.route` is certified: Explore and Plan go to Haiku 5.5 on a Sonnet session; up needs a memo |
| Codex | Local evidence: a run or a listing of the model on Codex, as before (no new proof was added) | Dormant until Codex has run or listed the rungs. A rung also needs its own Codex preset row (`spawn_agent` refuses a model outside Codex's preset list) |
| Kilo, OpenCode | Local evidence of the model on that harness (a run or a listing), as before | Dormant until the harness has run or listed the rungs; `jevris doctor` shows what each has seen |
| Antigravity | Local evidence, and a rung a tier away | Advice text only (there is no actuator), and the Google models in the registry are priced alike, so there is no rung to point at: dormant |

Where a harness is dormant, the subagent keeps the model its harness chooses and nothing is shown.

### A low-risk Claude Code launch

Jevris judges one Agent launch low, medium or high risk from content-free features: the subagent type reduced to a class (a read-only built-in such as Explore or Plan; general-purpose; custom, which covers any other name) and a size bucket of the tool input (under 1 KiB, under 4 KiB, larger; an unknown size counts as larger). The prompt and the description are never read.

| Launch | Rules | Jev |
| --- | --- | --- |
| read-only built-in (Explore, Plan), input under 4 KiB | low | not asked |
| read-only built-in, larger or unknown-size input | medium | not asked |
| general-purpose or custom, any size | high (no change of model) | asked once; may lower it to medium or low |

A write-capable type is never routed on size alone. Jev is asked one Choice (low, medium, high or unknown) from the same features, and only for these types; a read-only launch is settled by the rules and never asked, so Jev cannot lower it. A write-capable launch of a session judged step-up goes up without the question being asked. Its answer is used only at the usual floors (confidence 0.6, 0.15 between the best two options) and then lowers the level from high to medium or low. This is the one question where Jev lowers rather than raises: the rules' high is the safe answer, so Jev can only unlock a cheaper model for that call, never remove a gate. Any miss (`jev.assist` off, no provider, no budget, an open circuit, a late or unusable answer, `unknown`, `high` or a weak answer) leaves the rules' high standing and the subagent keeps the session's model. Jev never overrides a pin, an explicit model, the mode, consent or a lifecycle gate, which are applied after it, and its answer is advice. The wait is the hook's time left less 300 ms, at most 700 ms, and the answer comes from the decision cache when the same features were asked before. The judgement is recorded as a `subagent-risk` advisory decision that `jevris explain` shows.

On Claude Code, low risk goes to the provider's cheapest rung (Haiku 5.5 today), medium to its step-down rung (Sonnet 5.6 from an Opus session), and high or unknown change nothing (`RISK_HIGH`). Both must also pass every other gate: the model must be in the registry, usable, not found gone, consented, not paused by an access limit, not the session's own model (`SAME_AS_SESSION`), and the family alias must mean it today on the installed Claude Code (`ALIAS_NOT_NEWEST`; a route to Haiku 4.5 abstains since Claude Code 2.1.293; `ALIAS_VERSION_OLD`: the alias means an older model on a Claude Code older than 2.1.293 for `haiku`, 2.1.354 for `sonnet` and `opus` or 2.1.321 for `fable`, so nothing is routed and Jevris says to update; a version Jevris cannot read as x.y.z, or does not know, routes nothing and says nothing; with no cheaper rung because the cheaper family's alias is not yet available on the installed Claude Code, the same message is given instead of silence). A low or medium route goes only to a model cheaper than the session's; a route up goes only to the rung above it.

**Eligibility.** The subagent route follows the same rule as the rest of routing ([Which models your account can use here](#which-models-your-account-can-use-here)), with one addition for Claude Code: a model counts as eligible (`HARNESS_ALIAS`) when it is the model one of Claude Code's family aliases (`haiku`, `sonnet`, `opus`, `fable`) currently resolves to per the registry, its provider is Anthropic, it is usable, and `hooks.route` is certified for the installed Claude Code. **A family alias means the newer model only from a Claude Code version** (`haiku`: Haiku 5.5 from 2.1.293; `fable`: Fable 5.2 from 2.1.321; `sonnet` and `opus`: Sonnet 5.6 and Opus 5.6 from 2.1.354, per Claude Code's model-config docs), so the proof also needs the installed version, read from the sidecar's own record: on 2.1.292, or an unknown version, Haiku 5.5 is not eligible through it, because there `model: haiku` ran Haiku 4.5 (observed live). On Bedrock, Google Cloud, Foundry and Claude Platform on AWS the aliases can mean older models still, and `ANTHROPIC_DEFAULT_<FAMILY>_MODEL` can pin one; Jevris never reads either and claims no more than the version table. So out of the box on a recent Claude Code, once Claude Code is certified, Haiku 5.5, Sonnet 5.6, Opus 5.6 and Fable 5.2 are eligible for subagent routes (and for the tier of `jevris route`) and nothing else is: the alias is Claude Code's own, so a model it names needs no run or listing first. Fable is never a tier rung. An older model of a family, such as Opus 5.5, gets no alias proof, so a zero-data-retention workspace (which never gets Opus 5.6) is not stepped up through the `opus` alias. Every refusal still wins over it, and no other harness gets this proof.

**A pinned `opus` alias.** Claude Code's `ANTHROPIC_DEFAULT_OPUS_MODEL` says which model `opus` means ([model configuration](https://code.claude.com/docs/en/model-config)); people pin it to Opus 5.5 under zero data retention, for example. The Claude Code hook reads that one variable from the environment it runs in. When it is the exact id of an Anthropic Opus model in the registry (Claude Code's `[1m]` suffix is dropped), `opus` means that model for the subagent route, the eligibility proof above and the `/model` command in the tier line, on any Claude Code version, and no other Opus is set through the alias. Any other value, a cloud provider's own form of an id included, is ignored and never logged. The other alias variables are not read. Consent, zero data retention, lifecycle, found-gone records, access limits and your model pin still apply. `jevris doctor` and the route advice of the CLI and MCP do not read the variable.

The alias proof covers only the model an alias means now. **The session's own baseline has one more proof** (`SESSION_REPORTED`): the model a hook observed the session running counts as eligible for that session's tier ladder, as its baseline only, on all five harnesses. So a session on an older model (Sonnet 5.5 or Opus 5.5), or on a Claude Code older than 2.1.354, has a ladder. Every other rung still needs its own proof, and pins, consent, lifecycle, a model found gone, an administrator's account check and access limits still apply. It never comes from the current model given to `jevris route` or to an MCP tool, from a family alias such as `opus`, or from a model that was only asked for (a requested switch, or the model named on a Kilo or OpenCode prompt before it has answered).

**Delivery.** With `hooks.route` certified and the mode `bounded-auto`, the call is rewritten (`updatedInput` sets `model`) and a short note for the model rides in the same answer as `additionalContext` ("Jevris set model haiku on this one Agent call (read-only type, low risk by rules). The session model is unchanged."; for a route up, "Jevris set model opus on this one Agent call (the session's work was judged very hard by the tier rules (TIER_PROTECTED_PATH); a rules-based default, not a learned route and not a signed prior). The session model is unchanged."). In mode `advise`, or when `hooks.route` is not certified, nothing is rewritten and the same advice goes to the model as a PreToolUse context ("Jevris advises model: haiku for this Explore subagent ... This call already started; set model on the next Agent call to apply it."), where `hooks.context` is certified; otherwise it is a message to you. In `observe` nothing is shown and the decision is recorded. Whether Claude Code accepts `additionalContext` together with `updatedInput` has not been verified against a real binary.

On Kilo and OpenCode a subagent route keeps the parent session's host in the same way as a main-session turn, and abstains with `NOT_ON_SESSION_HOST` or `HOST_UNKNOWN` where it cannot. That includes a session on a gateway.

Each harness's slice learns against that harness's baseline, so a route learned on Claude Code's subagents is never proposed on Codex. A route is applied only after that harness's `hooks.route` certify case passes. Until then it is shown as text (on Claude Code, as above). On Kilo and OpenCode it is also never written to a provider that the project's own config redefines ([security.md](security.md#routing-authority)).

### Seeing what subagent routing did

`jevris status` (and `jevris_status`) says, per harness, whether a subagent's model can be set for one call here and what the last seven days of this workspace's launches got:

```text
subagent routing claude 2.1.304: on (hooks.route certified); a launch that qualifies gets its model set for that one call
  last 7 days: 12 launches: 2 had their model set for that call, 1 got advice only, 8 left on the session's model (EXPLICIT_MODEL 5, RISK_HIGH 3), 1 with no record of what was decided
  most common reason, EXPLICIT_MODEL: the launch named its own model, which Jevris never overrides
```

The same state opens the summary sentence of `jevris status` and of the `jevris_status` result (`Subagent routing: claude on (2 of 12 launches routed in 7 days), opencode off (EXPIRED).`), which is what an agent asked "is Jevris doing anything?" leads with. `off, hooks.route is not certified (EXPIRED: ...)` names the one thing to fix (`jevris certify --harness all`); a record that expires is also renewed in the background at the next session start. When the launches are all `EXPLICIT_MODEL`, an orchestrating agent is naming each subagent's model and there is nothing for Jevris to route; when they are `RISK_HIGH`, they are write-capable or custom agent types, which stay on the session's model unless Jev lowers them at the floors above. See [troubleshooting.md](troubleshooting.md#jevris-seems-to-do-nothing).

## Model tiers

Owner decision, 8 October 2026 (tiered routing). How hard a piece of work looks, and so which of the models available to this session it should run on, from the baseline the session or task already has: **step down** to a cheaper model of the baseline's own provider, **stay** on the baseline, or **step up** to a dearer one for very hard work. It is one module (`packages/core/src/model-tier.ts`) shared by every harness. It is advice about difficulty: it changes no permission, check, budget, consent or egress rule, and where it acts (an owned worker) every gate of the route applies first.

**Provider-neutral.** The baseline is the session's own model, or the task's approved model, whatever its provider. The ladder is built from the models the route already accepts there (consented, usable, reachable on this harness and sign-in, not paused by an access limit, inside the task's approved models and your region policy), keeps only the baseline's own provider and orders it by price. So a Claude Code session on Sonnet 5.6 gets Haiku 5.5 below and Opus 5.6 above; a Codex session on GPT-6.3 Astra gets the OpenAI rungs (GPT-6.2 Sol below, GPT-6 Astra above); an Antigravity session on Gemini Neon gets Gemini Helium below and Gemini Carbon above; a Kilo or OpenCode session gets the rungs of whatever provider it runs, and a Kilo or OpenCode session whose model Jevris does not know has no baseline and no route advice (`CURRENT_MODEL_UNKNOWN`), never Claude's. A model is a rung only when it is active (not legacy, preview or deprecated), is not marked not zero-data-retention eligible (so Fable is never a rung unless it is the baseline; Anthropic's Opus is the exception: Opus 5.6 is offered although it needs 30-day retention, and a zero-data-retention workspace, which never gets it, steps up to Opus 5.5) and costs at least 25 percent more or less per attempt than the baseline (a sibling at almost the same price is not a tier; this 25 percent is a design constant, not one of the locked thresholds). Of two rungs at one price the newer release comes first. Another provider's models are not offered.

**The rules.**

- Step up on any of: a protected path class other than a lockfile alone (auth, secrets, CI, deploy, migrations, git internals; a lockfile-only change is not a step up); a migration; a refactor or feature over 8 files (or an unbounded scope); the same failure repeated up to the repair limit and not environmental; a failed run on the baseline model; a critical path 4 tasks deep or more; a blocked hand-off.
- Step down only for read-only work (documentation, review, research that edits no source, config or CI file), or low risk with an acceptance check and at most 5 files, and never while a failure is open or a protected class is touched.
- Otherwise the baseline.

The signals are content-free (counts, the risk class and its reason codes, protected-class codes, a verb class, plan depth, failure counts): no path name and no title is read. A rung is offered only when the route would accept it: for `jevris route` that means local evidence on this harness and sign-in (a model the harness has run or lists), so on a machine with no such evidence the answer has no `tier` part. Claude Code is the exception: its own family aliases count once `hooks.route` is certified for the installed version, so a default install gets the tier with no model run first (Opus 5.6, Sonnet 5.6, Haiku 5.5; never Fable). Every other harness needs a run or a listing, as before.

**The Jev choice.** Where the rules do not settle the tier and there is a real choice, Jev is asked one bounded Choice over the actual candidate set: the baseline, up to 3 cheaper and up to 3 dearer, named with generic labels A to H in price order and mapped back locally, so the question text depends on the number of candidates and on nothing in the registry. Each candidate is described by registry facts only (its id, provider, family, price against the baseline, context window, effort levels, lifecycle status). The task goes as its features and, only with source egress approved on both halves (the administrator's approval and your own `privacy.sourceEgress: approved-scoped`, as for every other decision that quotes text; the slice question of a route needs the administrator's approval alone), as one screened task-text span of the title; with egress denied the request carries no evidence at all, and a secret in the text refuses the packet before anything is sent. Read-only work, a ladder with nothing to choose between and a task about which nothing is known are settled by the rules and never asked. The answer is checked against the set passed and used only at confidence 0.6 with a 0.15 margin over the next choice, and only inside the rules' range:

| The rules say | Jev may choose | Below the baseline |
| --- | --- | --- |
| step up | the rules' rung or a dearer one (up to three above) | never |
| baseline | the baseline or the nearest dearer rung | only with the egress-approved text attached, risk below high and no open failure |
| step down | the step-down rung or any rung up to the nearest dearer | lower than the rules' rung only with the text |

`unknown`, a label outside the set, a pick outside the range, a miss at a floor, `jev.assist off`, no engine, no budget, an open circuit, a missed deadline or any error is the rules' tier, with its reason code. Jev's pick is advice labelled "Jev's suggestion from structured features; not a learned route, not a signed prior" (with "and a screened task-text span" when the text was sent). Nothing is known about how well an unevaluated model does a task, so no learned route and no signed prior is claimed: the rules' answer is labelled "Rules-based default - not a learned route, not a signed prior".

**What is enforced and what is advice, per harness.**

| Where | What the tier does |
| --- | --- |
| `jevris route` with a task (every harness) | A `tier` part in the answer, with the label, the candidates, the reason codes and the decision to explain. Advice only, and it is kept as the session's tier for ten minutes (ids and codes, in memory) for the subagent hook and for Kilo and OpenCode turns. A pinned model, no task, an unregistered session model or a baseline with no ladder gives none. |
| Owned workers (all five harnesses' drivers) | Enforced, for a task whose approved models include the rung: a step up launches the step-up rung as its own non-randomized route (not a learned arm, never a signed prior; the generation budget is reserved as for any launch), only where no learned, pinned or signed route chose a model for the slice. A rung that cannot launch (a pause, the budget, the kill switch, a refused host) leaves the approved baseline running. A step down stays the existing randomized first try (low risk, learning and break-even decide); Jev's step-down is advice there. A task that approves one model is never widened. |
| Owned worker, a failed run | The bounded escalation (once) goes to the next rung above the model that failed, from the ladder its launch named, when the task has no stronger approved model; the same gates (found gone, consent, access limits) apply. |
| Claude Code main session | Advice: a hook cannot switch the main session's model. One short line, once, to the model as `additionalContext` (see [The main-session line](#the-main-session-line)): `/model <alias>` to step up or down, or a subagent with `model: <alias>`. |
| Claude Code subagents | Enforced where `hooks.route` is certified, for one Agent call: down by the launch's risk, and a write-capable launch **up** to the step-up rung (the `opus` alias) when the session's work was judged step-up. No Jev call on the hook; the session's tier is read from a ten-minute memo. |
| Codex subagents | The same rule in Codex's own model ids (`spawn_agent`), from the OpenAI rungs with a Codex preset row. Dormant until Codex has run or listed them (no new proof was added); advice until `hooks.route` passes certify on your binary. |
| Kilo and OpenCode subagents | The same rule, written as the session's own `provider/model` through its host (a GPT or Gemini session stays on its provider). Dormant until the harness has run or listed the rungs. |
| Kilo and OpenCode main-session turns | **Actuated under `plugin-bounded-auto`** (owner decision, 8 October 2026, a new decision against OD-8), after no promoted slice: the rules tier of the linked task's work switches the turn within the session's own provider (reason `TIER_RULE`), under every existing gate; a step up needs the linked task but not a low-risk one. Below that it is advice (`TIER_RULE_ADVICE`). A promoted slice still wins. |
| Codex main session | Advice only: no hook can switch it. The same line, as Codex context, naming the OpenAI rung and `/model`. |
| Antigravity main session | Advice only, as text (the ephemeral message at the next invocation). No rung is a tier away today, so no line is made yet. |
| Antigravity subagents | Advice text only: there is no actuator, and the Google models in the registry are priced alike, so there is no rung a tier away: dormant. |

`jevris explain <decision-id>` shows the tier decision: the features, the rules, what Jev chose and at what confidence, the candidates and the label. The tier is kept per owned task (ids and codes only, in `model-tier`) for the escalation.

### The main-session line

Owner decisions, 8 October 2026 (step 3). A hook cannot change a main session's model (Claude Code, Codex), and on Kilo and OpenCode only a linked task's turn can be switched. So the session you are typing in gets one short, honest line of **advice**, once, and silence otherwise: silence means the session is on the right tier. It is addressed to the model (a context the model reads, so it can tell you once) where the harness has one, and shown to you where it does not (`hooks.context` not certified).

| The work | The line (Claude Code; names and the command change per harness) |
| --- | --- |
| Very hard: a protected path other than a lockfile, a migration, a wide change, a failed run on the model, a deep plan, a blocked hand-off | `Jevris: this looks hard (PROTECTED_AUTH): consider switching to Opus 5.6 (/model opus), or give the hard part to a subagent with model: opus. Advice only; nothing was changed.` |
| The same failure again, not environmental, at the repair limit | `Jevris: Sonnet 5.6 has failed this 2 times (not environmental): consider switching to Opus 5.6 (/model opus), ...` |
| Clearly routine (read-only work, or low risk with a check and at most 5 files) **and** the session runs a dearer model than its harness's own baseline | `Jevris: this looks routine (read-only work): Sonnet 5.6 would be enough (/model sonnet). Advice only; nothing was changed.` |

- **Rules only, and no Jev call on the prompt path.** The tier comes from the content-free signals the sidecar already holds: the task the session works on (counts, the risk class and its reason codes, protected-class codes, plan depth; never a title or a path), the repeated failure (the attempt count, the repair limit and the environmental flag; never its text) and the ten-minute memo of the last `jevris route` for the session (whose step up counts, and whose model, which may be Jev's earlier pick, names the target when it is a rung above the session's own). The rung is the nearest one above (or, for routine work, the harness baseline) in the session's own provider's ladder, so it is the model of the provider the session already runs, never Anthropic's on a Codex session. It carries no prompt text, no title, no path and no failure text, at most 500 characters, and it never says Jevris changed anything.
- **The command is the harness's own, and only where this repository's harness notes document it.** Claude Code: `/model <alias>` (`opus`, `sonnet`, `haiku`) where the alias means that model today on the installed Claude Code version, else `/model <id>`, and, for a step up, a subagent call with `model: <alias>`. Codex: `/model`. Kilo, OpenCode and Antigravity: the model's name only, no command (none is documented here).
- **When it shows.** `advise` and `bounded-auto` show it; `observe` records the decision (one `model-tier` advisory decision, `jevris explain` shows it) and shows nothing; `off` does nothing. A model pin (on Claude Code `ANTHROPIC_MODEL` in the environment the hook runs in, which the hook sends to the sidecar because it cannot see that environment; Codex, Kilocode, OpenCode and Antigravity document no such variable, their pin is a config value or flag, so there it is the `--pin` / `modelPin` of a route request; a pin also stops a subagent rewrite), the kill switch, a session with no id, a session with no ladder (its model unknown, or the harness has no local evidence of a rung: on Claude Code `hooks.route` must be certified) and a session already on the top rung (no step up exists) each give silence. On Kilo and OpenCode a turn that the plugin itself switches under `plugin-bounded-auto` gets no line. `jev.assist off` does not silence it: it makes no Jev call.
- **Not nagging.** At most one line per session and direction in 30 minutes, counted from when it was handed to the harness; none while one waits for an event that can show it. A delivered line is opened for **advice adherence** (the same machinery as the main-route advice, under the slice `tier-up` or `tier-down`); when the session did not follow it twice (it overrode it or left the model unchanged), the line stops for that session. A line still open counts as not followed from the next prompt on, so a line is shown at most twice. A new session starts at zero.
- **Delivery.** Claude Code: `additionalContext` on UserPromptSubmit (and PostToolUse, PreToolUse where a held line is handed over). Codex: the same, as Codex hook context. Kilo and OpenCode: the next chat message's system prompt (a line made on a tool event waits for it). Antigravity: the ephemeral message at the next invocation. With `hooks.context` not certified, it is a message to you instead (without the note addressed to the model).


## Models served by several hosts

The same model can reach you through more than one host: the maker's own API, a gateway that forwards your request, or a host that runs the model's weights itself. Jevris records which host a harness used, because the host decides where your code goes, under whose terms, and at what price.

**The hosts Jevris knows.** Besides each maker's own API, three hosts are pinned in Jevris. An id Jevris does not pin is not a host to it: a model spelled through one is unregistered, gets no advice and is recorded nowhere.

| Host | Kind | Harnesses | Forwards to |
| --- | --- | --- | --- |
| OpenRouter (`openrouter`) | gateway | Kilo, OpenCode | the model's provider |
| Kilo Gateway (`kilo`) | gateway | Kilo | OpenRouter |
| NVIDIA (`nvidia`) | inference host | Kilo, OpenCode | none: it runs the model |

**Which host serves which model.** The model registry lists each host's servings: the model, the host's own id for it and the host's price. The bundled snapshot `multi-2026-12-24` has 72 servings on OpenRouter, the Kilo Gateway and NVIDIA, read on 24 December 2026 from models.dev and cross-checked against the Kilo Gateway's own public model list; NVIDIA serves some models on a free tier. The registry refuses a serving that names no registry model, relabels the maker, repeats another, names a different model, puts a price on a free tier, or names a harness the host is not on. `npm run registry:check` shows the serving counts, and the [model refresh procedure](../CONTRIBUTING.md#model-knowledge-refresh) refreshes them.

**How a spelling is read.** One resolver turns a harness's spelling into a model and the host that serves it, and back. On OpenCode, `anthropic/claude-opus-5.5` is Claude Opus 5.5 from Anthropic's own API, and `openrouter/anthropic/claude-opus-5.5` is the same model served by OpenRouter. A gateway spelling counts only when the registry pins that serving for that harness. Kilo's and OpenCode's model listings, every owned run, and every main-session and subagent model the harness reports keep the spelling and its host in the [model offer](#which-models-your-account-can-use-here). A run that only asked for its model, without the harness reporting it back, never counts through a gateway.

**Consent is per host and maker.** A route through a host needs consent for the maker and for the host ([privacy.md](privacy.md#consent-per-model-provider)):

- OpenRouter and the Kilo Gateway each have their own consent text. Like a maker's, they are allowed while you are signed in to them and not revoked, or after you grant them with `jevris consent provider <host> --grant`. The maker's consent is still needed: Moonshot and DeepSeek always need a grant, whichever host serves them.
- NVIDIA has no consent text in Jevris, so it cannot be granted and Jevris never routes to it.
- A revoked or stale consent, or a consent store Jevris cannot read, blocks. The Kilo Gateway forwards to OpenRouter, so a blocked OpenRouter also blocks a route through the Kilo Gateway.

**Host routes are advice until certified.** A route that changes host, or goes through a gateway or inference host, is advice only until the harness's `route.host` certify case passes. That case is certified only together with `session.route`, on Kilo and OpenCode. A same-maker route through the maker's own API is unaffected: it stays under `session.route` for main-session turns and `hooks.route` for subagents. Until then such a route is advice with `ROUTE_HOST_NOT_CERTIFIED`, and you can switch yourself. Whatever the certification, Jevris acts on a route only when the price of both models on their hosts is known; a price known only as the maker's list price is advice with `HOST_TARIFF_UNKNOWN`. Owned workers follow the same price rule ([troubleshooting.md](troubleshooting.md)).

**Prices through a host.** Route advice prices each model at its tariff on the session's host: a pinned gateway or inference host at the tariff in the registry's snapshot, the maker's own API at the maker's list price. Where the host's tariff for a model is not known, advice uses the maker's list price and says so ("the maker's list price as an estimate; the serving host's tariff is not known"); no route acts on such a price (see above). Route learning records the host that served each outcome and prices its API-equivalent dollars at that host's tariff. A price comparison in which either side is only an estimate is `RESOURCE_UNKNOWN`, so no model is promoted on a guessed price. `jevris doctor` prints one `hostTariffs` line that counts the servings in the registry routing reads, per host and per price basis, and names each source with the day it was read, for example `hostTariffs: 39 servings on 3 hosts (kilo 18, nvidia 3, openrouter 18): 37 at the host's tariff, 2 free-tier, 0 unknown (routes through a free-tier or unknown tariff give advice only); from ...`. It is information only. A registry with no servings says that a route through a serving host gives advice only.

**What `route` and explain show about hosts.** `jevris route` names the session's host and, for its recommendation or a pinned route, the host the model would go through, whether the route kept the session's host (and if not, the reason code `route.turn` gives), the price basis with its snapshot source, and each party's consent state (`granted`, `signed-in-default`, `required`, `revoked`, `no-text`, or `blocked`, for a gateway whose downstream host is blocked). `jevris explain <decision-id>` shows the same for a main-session turn, while the sidecar that decided it is still running: it is not kept in the decision record, so it is gone after a restart.

## Owned workers

An owned worker is a headless run of an installed harness that Jevris starts to do one leased task in its own git worktree. You never start it yourself.

### When one starts

Owned work starts only after an explicit submit. There are two ways to submit:

- `jevris plan --submit`, from the CLI only. A new root budget needs a person at a terminal or a single-use terminal authorization (see [security.md](security.md#changes-that-need-a-person-at-a-terminal)).
- The MCP tool `jevris_submit_task`, only while owned mode is on for the workspace. It needs the id of a root budget that already exists there (see [mcp.md](mcp.md#owned-mode-only)).

A worker starts only when all of these hold:

- `mode` is `bounded-auto`, `orchestration.enabled` is `true` and `routing.managedWorkers` is `bounded-auto`, all the defaults from install (see [settings.md](settings.md#workers));
- the kill switch is clear;
- the task has a model to run (below).

Otherwise the task is queued, with no lease. The `reasonCode` of a submit says why: `QUEUED` (workers are not automatic, or a prerequisite is not verified yet), `QUEUED_NO_MODEL` (workers are automatic but no model is found for the task) or `CAP_REACHED` (every worker slot is busy). [settings.md](settings.md#workers) lists them all.

At launch, two more checks apply. The harness must hold a sign-in for the model's provider. The provider must have consent where it needs one ([privacy.md](privacy.md#consent-per-model-provider)). A run that fails either check is refused before it starts (see [Which harness runs it](#which-harness-runs-it)).

After a submit, later work starts on its own under the same conditions:

- When a task is verified, the tasks that were waiting on it start. So the next wave of the plan needs no new submit.
- When a worker ends, or you cancel a task with `jevris task cancel`, its slot is free and the next queued task starts. At most `orchestration.maxConcurrentWorkers` (default 2) run at once, so a plan with more independent tasks than that needs no second submit. The kill switch is read again at that moment: if it was turned on while the worker ran, nothing new starts. A submit takes the slots that are free when it arrives, and `leaseIds` lists only those. Tasks queued earlier take their slots one after another as workers end. `jevris status` lists a worker only once its task holds a lease, and counts the tasks that still wait as `queued tasks`, so between one worker ending and the next task being leased it says `active workers: none` with `queued tasks` above 0. The queue is idle only when `queued tasks` is 0 and `active workers` is none (`queuedTasks` and `activeWorkers` in `jevris status --json` and in `jevris_status`); the hand-over has no time bound, so wait on those two values and not on a delay. A count of leases taken just after queued tasks were allowed to start can be lower than the slots that looked free: wait until the queue is idle, or cancel the queued tasks, before counting on a free slot.
- When a worker's run does not return a result at all (the harness driver throws, for example because a process could not be started), the run is a failed run, never a crash of the sidecar. The task fails with `worker run failed (WORKER_RUN_FAILED)`, its lease is released, its worktree is kept, and the next queued task starts as after any other run. Its cost is unknown, so its reservation stays held against the budget until it is reconciled, like any run whose cost was not reported. `jevris_get_task` shows `WORKER_RUN_FAILED` as the task's `stateReason`. The run's record and the trace carry the same code, and at most an error code such as `ENOENT`; never the error's message, a stack or a path.
- When a root budget runs out, the first task that does not fit waits as `OVER_BUDGET`, and under the `pause-all` policy that refusal also pauses the budget. The task keeps `OVER_BUDGET` while the episode is open; a task refused only after the pause is `BUDGET_PAUSED`. `jevris budget status` shows the budget as paused beside each task's own reason. [settings.md](settings.md#when-a-budget-runs-out) gives the whole sequence.
- Cancelling a task cancels nothing else. A queued task that waits on a cancelled one is marked `blocked` with the reason `DEPENDENCY_CANCELLED`, which `jevris_get_task` shows as `stateReason`.
- When `recover` finds a failed owned task failing the same way again, Jevris relaunches it once on the next stronger model the task approved, or, when it approved none, on the next rung above the model that failed from the ladder its launch named ([Model tiers](#model-tiers)). This is the one bounded escalation. A new passing check result is still the only way it completes.

When a worker is about to start, Jev is also asked one bounded question about the task, advice only: is this a bounded task a worker can finish and pass its checks without escalating (the worker-readiness advice, which a routing calibration is released for)? It reads counts and categories only: how many files the task may change and the kind of each, the number and kind of its acceptance checks, any protected path class, a verb class of the title and a size bucket. No path, check name or title text is sent, with egress approved or not. The question's anchors name the thresholds in the names of the facts they are judged on: a bounded task changes between 1 and 8 files (`files`), none in a protected path class (`protectedClasses`), and has at least one acceptance check (`checks`); the wording is explained below. The rules answer first: a task that names no file and no check, or that touches a protected path class, is not ready, and Jev is not asked. The answer is recorded with the launch, shown by `jevris explain <decision-id>` and by `jevris_get_task` (`readiness`), and never gates the launch: the launch waits for it at most 700 ms, and it is decided by the rules, the budget and the permissions whatever Jev says, whenever Jev cannot be asked and below `observe` mode. In `observe` and `advise` mode, where no worker starts, the same advice is recorded in the background for the tasks a submit would have launched (at most 8 per submit), so you can see what it would say.

That wording was chosen on measured answers. A signed calibration release is bound to the question's hash (specification sections 2.2 and 18.4; user story US34) and none ships in 1.2.0, so the text was fixed before one is signed: a later change to it means a new release. Three wordings were asked live (jev-1.13.0, 4 October 2026) on nine fixed shapes (one file with a check, three files with a check, no check, one file in a protected path class, 40 files with a check, no files and no check, documentation only with a check, a migration, and eight files with two checks), two runs each, and read against the readiness a person gives each shape:

| Wording | Right | Unsure | Wrong | Lowest certainty when right |
| --- | --- | --- | --- | --- |
| The original text | 10 of 18 | 0 | 8 | 0.81 |
| The text that described the facts but not the thresholds | 16 of 18 | 2 (a 40-file task read 0.53) | 0 | 0.79 |
| The text in 1.2.0, which names the thresholds | 18 of 18 | 0 | 0 | 0.90 |

The original never called a bounded task ready. The three shapes the rules answer without asking (a protected path class, no files and no check, a migration) were asked directly for this comparison only. The numbers, with the three question hashes, are in `packages/provider-typesafe/test/fixtures/worker-readiness-wordings-measured.json`.

Certification of `worker.route` is not one of these conditions in 1.2. It decides only whether route learning may change the model or effort ([below](#certification-of-worker-routing)).

### Which models a task may use

A task that names models (`models` in the plan) routes only among them, starting from the first.

A task that names none routes among every model in the registry that:

- an installed harness reaches, with a sign-in it holds;
- is from a provider the consent rules allow (Kimi and DeepSeek need `jevris consent provider <provider> --grant`);
- is from the baseline's provider, or runs on an API key. A vendor you did not name is never explored on a subscription login, except Gemini models on Antigravity's own sign-in.

Its baseline is the default of the first installed harness among Claude Code, Codex and Antigravity. The router's explanation lists each model left out and why (`NO_HARNESS`, `EXPLORATION_NEEDS_API_KEY` or a `PROVIDER_CONSENT_*` code). Every other rule stands: bounded-auto acts only on low-risk tasks, a lasting switch needs 12 local outcomes, and the budget, the kill switch and native permissions apply.

### Which harness runs it

1. The model's provider comes from the model registry when it lists the id. Otherwise it comes from the id: `gpt-*`, `o<n>` and `codex*` are OpenAI, `grok*` and `xai/…` are xAI, `gemini*` and `google/…` are Google, and `claude-*` and Claude Code's aliases (`opus`, `sonnet`, `haiku`) are Anthropic. Any other id is refused (`WORKER_PROVIDER_UNKNOWN`); it is never sent to Claude.
2. If `workers.json` names a harness for that provider, only that harness is used. Otherwise the provider's own harness is tried first (Claude Code for Anthropic, Codex for OpenAI, Antigravity for Google; xAI, Z.ai, Moonshot and DeepSeek have none), then OpenCode, then Kilo.
3. The first of those whose driver loads on this host runs the task, in the mode `workers.json` states or `auto` decides.

When none can, the task's run is reported as unsupported with the install step that would fix it.

A worker refused before any harness process starts (for example `HOST_NO_LOGIN`, `WORKER_PROVIDER_UNKNOWN` or `WORKER_MODEL_UNNAMED`) spends nothing. Its lease and its route reservation are settled at 0 rather than held as unknown spend. The router's answer is `LAUNCH_NOT_STARTED`, and the task fails with `worker refused before starting (<CODE>)`. A run that did start keeps its hold until it settles.

**Through a gateway or inference host (Kilo and OpenCode).** When a task's linked session goes through a pinned serving host, such as OpenRouter or the Kilo Gateway, a routed owned run goes through that same host, and the router prices each model at that host.
- The route launches only when all three of these hold:
  - the host's price for the model is known, not an estimate (else `HOST_TARIFF_UNKNOWN`);
  - `route.host` is certified for the harness version (else `ROUTE_HOST_NOT_CERTIFIED`);
  - the host and maker pair has consent: the host signed in, any host it forwards to, and the maker behind it with its own grant (else a consent code such as `HOST_CONSENT_REVOKED`).
- Before the router picks, models the host cannot run are left out (`NOT_ON_SESSION_HOST`), and so are non-baseline models on a harness not certified for `worker.route` (`ACTUATOR_UNCERTIFIED`). The router is also offered only models whose maker has its own grant through that host. The session counts as signed in to the host only, never to the maker, so a maker you are signed in to directly on the harness is not enough. The router therefore never picks a model the launch would refuse, and no budget is reserved for a model left out.
- An access pause for such a run uses the host's scope (harness, sign-in and host), the same as a session through that host: the run is checked, recorded, cleared, blocked and resumed there. A pause on the maker's own API does not stop it, and a pause on the host does. A run whose host route cannot be resolved has no scope, so nothing is checked or recorded for it (`ACCESS_SCOPE_UNKNOWN` on the run record).
- In any of these cases the task is blocked with `HOST_ROUTE_NOT_LAUNCHED`, and a reason naming the host and the code:
  - the route through the host does not launch;
  - the host cannot run the approved model, or no model is left for it;
  - the linked session cannot be read (`HOST_READ_FAILED`).

  A routed run never falls back to running direct at the maker.
- A run that is not routed (routing off, or no route decision) runs direct through the maker's own API, even when a gateway session is linked. Only a routed run follows the session's host. A task with no linked gateway session routes as before.

### The drivers

All five harnesses run owned workers:

| Harness | Run | Effort |
| --- | --- | --- |
| Claude Code | One `claude -p` turn in stream-json on a subscription or a key; the Claude Agent SDK instead, with an API key, when it is installed | `--effort`, or the Agent SDK's `effort` option (Haiku models before 5.5 take none) |
| Codex | One `codex exec --json` thread (see [harnesses/codex.md](harnesses/codex.md)) | `--config model_reasoning_effort=...` |
| OpenCode | One `opencode run --format json` turn | `--variant` |
| Kilo | One `kilo run --format json` turn | `--variant` |
| Antigravity | One `agy` stream-json turn, CLI only | The model slug (`gemini-3.8-flash-low`); `--effort` only for a model the registry does not know |

**Model ids.** Each driver starts the model under the id its harness uses, taken from the model registry, not guessed from the name. A model's own row for the harness wins (Antigravity's `gemini-3.8-flash-medium`). Otherwise the harness's access row builds the id: the plain id on Codex, `provider/model` on OpenCode and Kilo with the harness's own provider id (`moonshotai/kimi-k3`). When the registry names no id for the model on that harness, the run is refused. On OpenCode and Kilo you can still give your own `provider/model`, which is passed as given. The model listings are read the same way: every provider id the registry names for the harness counts, and each listed id is stored as the registry's id.

**Effort.** The effort route learning chooses reaches the harness. Each harness takes its nearest level that is not above the one asked, from the levels the registry lists for that model on that harness (Gemini has no `xhigh` or `max`). An API-key Claude run through the Agent SDK gets the effort as the SDK's `effort` option. The effort the harness was actually given is kept on the run record and in the learning event; a run at the model's default records none.

The harness guides describe each driver's limits: [Codex](harnesses/codex.md), [OpenCode](harnesses/opencode.md#owned-workers), [Kilo](harnesses/kilocode.md#owned-workers) and [Antigravity](harnesses/antigravity.md#owned-workers). The drivers share these rules:

- The prompt goes on standard input, never on the command line.
- The model, and the effort level, are chosen when the run starts. An active turn is never re-steered.
- Only the tools the task was granted are allowed (read, search and edit tools by default). Web tools are denied. Jevris never passes a flag that skips permissions, and a permission prompt the run cannot show is refused, never approved for you.
- A step or turn cap, the task's budget and a wall-clock timeout bound each run. Cancelling the task, or the timeout, kills the whole process tree.
- A run stopped by its first-use check (see below) leads its reason with the code, for example `WORKER_INIT_MODEL: ...`.
- Before the run starts it is written to the store as a pending owned effect. The kill switch holds it, and only a person reconciles it (`jevris task reconcile`).

### Certification of worker routing

`worker.route` is the feature of a harness's certification record that covers owned workers. In 1.2 it does not gate the launch. A submitted task starts on its approved model whether or not the harness is certified. The feature decides only whether route learning may change that model or its effort ([below](#routing-acts-only-on-a-certified-harness)). It is "certified pending first use": `jevris certify` checks what it can without a model call, and the first real run checks the rest.

What `jevris certify --harness <name>` checks for `worker.route` (no model call):

- **The flags.** The harness's help (`claude --help`, `codex exec --help`, `opencode run --help`, `kilo run --help`, `agy --help`) must list every flag the worker passes. A missing flag fails the feature with `WORKER_FLAG_MISSING`, naming the flag.
- **The port.** Each worker port passes the nine conformance cases (event validation, duplicate delivery, cancellation, stale revision, output shape, permission preservation, user pin, offline fallback and unsupported capability) against a stand-in for the harness's headless stream, never the real binary. The cases are recorded under `<harness>.worker` ids.

The record also lists what certify cannot prove:

- Claude Code: the worker passes `--max-turns`, which `claude --help` does not list, so the first real run proves it.
- Antigravity: a read-only grant is enforced after the fact (the run is killed), not before.
- Codex: the stream names no working directory, model or permissions, so the first-use check covers only the thread start. The rest is the command line Jevris builds.

**First use.** Every run checks the session's first event before any tool runs:

| Harness | First-use check | On a mismatch |
| --- | --- | --- |
| Claude Code | The working directory is the task's worktree, the permission mode is not a bypass, no web tool is loaded, the model is the one chosen, and the sign-in (subscription or key) is the one decided | The run is stopped |
| Antigravity | `permission_mode` is `request-review`, the working directory is the worktree, and the model is the one chosen | The run is stopped |
| OpenCode, Kilo | The first event is a `step_start` of one session, and the Jevris agent loaded | A missing Jevris agent refuses the run; a wrong first event is recorded |
| Codex | The first event is `thread.started` | Recorded; the run is not stopped |

Effort is checked from what Jevris passes (the `--effort` or `--variant` flag, or Antigravity's model slug): no first event reports it.

A run on the harness's own binary records its check as live evidence. A passed check counts as one run verified in use. A failed check demotes `worker.route` for that harness version and starts one background re-check (see [troubleshooting.md](troubleshooting.md#a-harness-was-upgraded)).

`jevris doctor` prints one worker line per installed harness that has a record, in one of these forms:

```text
harness claude worker: certified, pending first use (the first owned run checks its init before any tool runs)
harness claude worker: verified in use (3 runs at 2.1.283)
harness claude worker: demoted: an owned run's first-use check failed; re-checking in the background, no model call
harness claude worker: not certified here (WORKER_FLAG_MISSING); fix: jevris certify --harness claude
harness claude worker: not certified yet: the record for 2.1.283 predates owned-worker certification; fix: jevris certify --harness claude
```

The Antigravity line adds that a read-only grant is enforced after the fact. A record written before `worker.route` existed starts one background re-check, so an upgrade of Jevris certifies it with no step from you. The `actuator worker.route` row reads `certified` and names the harnesses whose record covers it, or `unsupported` with the fix `jevris certify --harness all` (no model call).

### Routing acts only on a certified harness

Before route learning swaps the model or sets an effort, Jevris checks that the harness the model would run on is certified for `worker.route`. When it is not, routing only advises. The router's choice is recorded as a counterfactual, and `ACTUATOR_UNCERTIFIED` is traced. The task still runs, on its approved model at the model's default effort. That model runs on the harness chosen as usual ([Which harness runs it](#which-harness-runs-it)), certified or not. The router's choice is never launched on an uncertified harness, and a failed check counts as uncertified.

### What certification covers for owned workers in 1.2

Certification of owned workers has two limits in 1.2:

- **The worker cases never run your harness.** Certify's nine worker cases run each worker port against a Node stand-in for the harness's headless stream. The real binary is used only to read its help for the worker's flags.
- **The real binary runs only a simplified launch.** It runs, with a dummy key against a local stub provider, only in the stub cases: `worker-actual-model` on Codex, OpenCode and Kilo, and the access-limit cases on Claude Code, Codex, OpenCode and Kilo. Those runs use a simpler command line than a real worker does. Antigravity has no stub case.

So on your machine, certify does not prove the exact worker launch against your installed harness. The first real run's first-use check is the first proof of it.

## Route learning

Route learning decides, per workspace and per task slice (for example `bounded-edit`), which model and effort an owned worker should use. It starts from a signed baseline on day 1 and keeps learning from outcomes in that workspace. Main-session routing is advice only, except for the per-turn switch on Kilo and OpenCode described above.

### The baseline

A day-1 baseline is a signed calibration release that a package can ship at `assets/calibration/calibration-release.json`, signed by a `calibration` key in the package's trust store. Version 1.2 ships none (see below). It holds published independent benchmark results, plus an optional owner seed run, as a prior for each model and effort. A baseline shapes each slice's starting posterior. A slice still switches only once this workspace has 12 of its own randomized outcomes on both arms. Other slices, and high-risk ones, stay advice only.

A `calibration-release.json` in the Jevris config folder overrides the bundled one (for an administrator's own release). When that file exists it is the only one read: if it is invalid, expired or signed by an untrusted key, routing abstains rather than falling back. Both are checked the same way: the contract, the signature against the package's `calibration` keys, and whether the release applies to the slice, the Jev model, the questions and the encoding.

Version 1.2 ships no signed baseline: there is no seed run for it. Every workspace starts on the route's baseline at its default effort (Sonnet 5.6 on Claude Code), and moves a slice only on its own outcomes, through the locked thresholds below. `jevris route` says there is no signed baseline release in this package and no calibration release in the config folder. A later release may ship a baseline built from an optional seed run.

### Board priors for a model with no calibration

A model the signed baseline has no prior for may take a provisional one from an independent coding-agent board: Terminal-Bench 4.0 (it seeds the `terminal` slice), the success-rate components of the Artificial Analysis Coding Agent Index, and SWE-rebench (both seed `issue-fix`). Another slice reads a board only when the `priorSlices` setting maps it to one of these. The rows ship in the package with a source and date each. The rows in 1.2 come from Terminal-Bench and the Artificial Analysis index, and cover Anthropic models only; none comes from SWE-rebench yet.

- A row counts only when the board operator published it with its trial count. A vendor-reported result never counts. A row older than 120 days, or from an older version of a board that the table also has a newer version of, stops counting.
- The prior counts for at most 12 outcomes. The weight is halved when the board ran the model on another harness than the one that would run it here, and halved again at another effort. Each local outcome on the arm takes one outcome off the prior's weight.
- A model qualifies when the Wilson 95% lower bound of its board rate, taken over the board's trials times the same halvings, is at least the baseline's prior point less the 0.075 margin. The baseline's point is its signed prior when there is one, else its own board row. A signed release for the slice overrides any board prior.
- A qualified prior lets the model be explored, on a low-risk task under bounded-auto only, and it informs advice. It never switches a slice: that still needs 12 local randomized outcomes per arm.
- A model from another vendor than the baseline's is explored only with evidence for the slice: a signed or qualified board prior, or outcomes here or elsewhere on this machine. Unknown quality stays out of an automated route.

With today's rows no Claude model qualifies. Until 8 October 2026 each was below Opus 5.5 (then the baseline) by more than the margin on both boards; the boards have no row for Sonnet 5.5, Claude Code's baseline since then, so there is no like-for-like baseline row to compare against.

### How it learns

- Every outcome updates a Bayesian (Beta) posterior per slice and arm, seeded from the baseline prior. The prior counts for at most 30 outcomes, so local evidence overturns a weak prior quickly.
- Outcomes are labelled only by deterministic sources: a verification receipt, a revert, a retry, or a run that ended with no receipt. A model's own judgement is never a label.
  - A run that ends with no receipt is labelled `run-incomplete`, a failure that carries the run's spend. That covers a failed, timed-out, max-turns, budget-exceeded or refused run, and a write outside the task's paths. A run that stops at a usage limit or another access limit, or on an overloaded provider, is not counted as incomplete, whatever status its harness reported. Neither is a run that is aborted or finds its model gone.
  - A revert or a retry within 30 days turns an earlier pass of the same route into a failure, and carries no second cost. A revert is recorded when a verified task is reopened (its receipt is invalidated) and its checks then fail. A revert is also recorded when git reverts the commit that integration made for an owned task: after a check run, and when an integration is read, Jevris looks in the commits since the merge (merges from the last 30 days at most, and never longer than `privacy.decisionRetentionDays`; the latest 2,000 commits are read) for git's standard line `This reverts commit <id>.` naming that commit. It keeps only the two commit ids and reads no other message text. A conflict at integration is not the task's fault and is not a revert.
  - After the one bounded escalation, the failed route is labelled a retry. The stronger run is its own route: it is not randomized, and its receipt is learned.
  - Stale, cancelled and usage-limited runs are counted but never labelled a success or a failure.
- An **arm** is a model at an effort level. Besides the baseline model at its default effort (Sonnet 5.6 at `medium` on Claude Code), learning tries the baseline model at `low` and `high` by default, where the model lists those levels. Changing effort on a model that keeps its prompt cache across effort changes has no cache-transition cost; changing model does.

### Task size

A route reserves for the task's expected size. The router starts from a default bounded edit and only ever raises it. It takes the larger, per field, of that default, the 90th percentile of input and output tokens over at least 5 finished owned runs of the slice here, and the 90th percentile of total tokens per route over the last 30 days of route learning (at least 12 routes, in the default's input/output split). `jevris explain` with a slice shows the task size it assumes. A task's estimate is also kept against what its runs actually committed, with wall time and tokens, so plan estimates can be checked. None of this lowers a reservation or changes a budget cap.

### Risk class

Learning explores, and follows a slice it has switched, only on a **low-risk** route. Jevris gives each owned task a risk class when the task is created, by fixed rules, never by a model and never from the task's text. A task is `low` only when all of these hold:

- it has at least one acceptance check;
- its write scopes are inside the workspace: relative, with no `..` and no symlink;
- together those scopes cover at most **5 files** (a locked limit). An existing directory counts the files below it. A path that does not exist yet counts as one file when its name has an extension. A glob, `.`, or a new path with no extension counts as unbounded;
- none of those paths is protected. The protected classes are auth, secrets, CI, deploy, migrations, lockfiles and git internals;
- it is not labelled `security` (the plan task's `labels`).

A task that fails a rule is `high` when the reason is a protected path, a security label or a scope outside the workspace, and `medium` otherwise.

A plan may make a task riskier with `"risk": "medium"` or `"risk": "high"`, but never make it low. A declared `"low"` is ignored.

A low-risk task whose plan names no slice routes under `bounded-edit`. A task that is not low keeps no slice unless its plan names one, so the router keeps its approved model. The class and its reason codes are kept on the task (for example `PROTECTED_CI`, `TOO_MANY_FILES`) and sent to learning with every outcome.

Route and outcome use one baseline. The router's baseline is the task's approved model when the registry lists it; otherwise it is the harness's default in the registry's `harnessDefaults`: Sonnet 5.6 on Claude Code, GPT-6.3 Astra on Codex, Gemini Neon on Antigravity. Kilo and OpenCode, which run several providers, use the session's own model and provider as the baseline for a main-session turn (a GPT or Gemini session stays on its own provider's ladder); only a session model that is unknown or not in the registry, or an owned worker with no approved model, falls back to the registry-wide baseline, now Sonnet 5.6. The learning note carries that baseline, and the outcome is reconciled against it. Each baseline learns under its own key, so a slice routed from Claude Code, Codex and Antigravity, or for tasks with different approved models, learns three ways at once and never demotes one baseline's slice for another's outcomes: a baseline of Opus 5.5 keeps the bare slice id (pinned: it is not the registry's baseline any more), and any other is `<slice>::<model>`, for example `bounded-edit::claude-sonnet-5-5` or `bounded-edit::gpt-6.1-sol`. A pin on a slice holds under every key, and the board priors and the machine-wide pool use the slice itself. Because the baseline is part of the key, a change of a harness's baseline starts that harness's learning afresh. When Claude Code's baseline moved from Opus 5.5 to Sonnet 5.5 (8 October 2026), what a workspace had learned against Opus 5.5 stayed under the bare slice ids and `subagent:<type>`, untouched and not read as Sonnet evidence, and Claude Code began learning under `<slice>::claude-sonnet-5-5` and `subagent:<type>::claude-sonnet-5-5` with no arms, no promotion and no first-try history; a task that approves Opus 5.5 keeps it as its baseline and so reads the old key. On 24 December 2026 the three harness baselines moved again (to Sonnet 5.6, GPT-6.3 Astra and Gemini Neon), so each began afresh under its new key and the earlier keys are kept. The same happened earlier to Codex: when Codex's baseline moved from GPT-6 Sol to GPT-6.1 Sol, what a workspace had learned against GPT-6 Sol stayed under `<slice>::gpt-6-sol`, untouched, and was not read for the new baseline. Codex routes began at `<slice>::gpt-6.1-sol` with no arms, no promotion and no first-try history, so nothing proven against one model is credited to the other. A task that approves GPT-6 Sol keeps it as its baseline and so reads the old key. Each key names its own baseline as the default arm: `jevris route learning status` lists each key (the bare slice and every `<slice>::<model>`) and compares each of its arms with that key's baseline, so `bounded-edit::gpt-6-sol` is measured against GPT-6 Sol and never against Sonnet 5.5, whichever harness you run the command from, and `jevris explain <decision> --slice <key>` (and `jevris_explain_decision` with `sliceId`) takes the same key and shows the same numbers. A bare slice id is Opus 5.5, the baseline Claude Code had before 8 October 2026. It carries the rules-only choice for the same route (`rulesModelId`).

The thresholds are locked by the owner:

| Setting | Value |
| --- | --- |
| Non-inferiority margin | 0.075 of the verified-success rate |
| Activate a cheaper arm | when P(worse than the baseline by more than the margin) < 0.10 |
| Demote | when that probability rises above 0.40, or the recent window shows a regression |
| Activate a costlier arm (a higher effort) | only when no cheaper arm qualifies and P(not better than the baseline) < 0.10; demoted above 0.40 |
| Anti-flap floor | 5 labelled outcomes on a slice after any change, before it changes again |
| Local evidence before any switch | 12 of this workspace's own randomized outcomes (low-risk routes with a logged propensity) on both the candidate and the default; a signed baseline or the shared machine prior shapes the posterior but never switches a slice alone |
| Demotion window | the last 20 outcomes (at least 10) |
| Exploration | 10% (the cap) of eligible low-risk `bounded-auto` routes while a slice is advise-only, 5% once it has switched; never on a pinned slice or with learning off |
| What "cheaper" means | follows the harness's mode: dollars on an API key, usage-limit consumption on a subscription |

Demotion is always automatic and fast: the slice goes back to the baseline model at its default effort.

### Cost and time per verified task

Each workspace measures, per slice and arm (the default arm included), what a verified task really costs: the arm's spend over every route it ran, failures and retries included, divided by its verified successes. It keeps billed dollars on an API key; on a subscription it keeps tokens, quota-weighted usage, and an API-equivalent dollar estimate (the route's usage at list price). Wall time per verified task is kept the same way. `jevris route learning status` and `jevris explain --slice` show each arm against the approved default (the baseline its key was learned against), for example `Per verified task claude-sonnet-5: $1.1000 billed, 1.0 min wall time, 27 verified over 30 routes (vs claude-opus-5-5: cost 1.03x, ...)`.

Once both a cheaper arm and the default have at least 5 verified tasks in the workspace, these realized figures decide the resource side, before any release figure, effort order or list price. A cheaper arm that turns out not to be cheaper per verified task (for example, because retries make it cost more) goes back to the default (`NOT_CHEAPER_PER_VERIFIED`, or `MORE_USAGE_PER_VERIFIED` on a subscription). A costlier arm activated as an upgrade is expected to cost more, and stays bound by the probably-better rule above. The check is arithmetic on recorded outcomes; no model judges it.

### Sonnet-first routing
The feature keeps the name it was decided under (30 September 2026, when Sonnet 5.5 was the first try); on Claude Code the first try is now Haiku 5.5. A low-risk owned task starts on a cheaper model of the baseline's own vendor, and is handed once to the next model up when its check fails. On Claude Code the baseline is Sonnet 5.6 ($2 / $10 per million tokens), so the first try is Haiku 5.5 ($0.10 / $0.50, up to a 100,000-token prompt), handed off to Sonnet 5.6 and then Opus 5.6 ($4 / $20). (A smallest-tier (Haiku) model is a first try only when no other cheaper model exists: with an Opus 5.5 baseline, for example a task that approves Opus 5.5, Sonnet 5.6 is the first try and Haiku 5.5 does not displace it. This replaces the earlier 8 October 2026 decision to keep Sonnet 5.5 as the first try, made while Opus 5.5 was the baseline.) On Codex it is GPT-6.2 Sol before GPT-6.3 Astra, and on Antigravity Gemini Helium before Gemini Neon. On Kilo and OpenCode the rungs are those of the session's or approved model's own vendor. The setting is `routing.firstTry` (`auto` or `baseline`, [settings.md](settings.md)); only a person at a terminal can raise it, and a workspace file can only lower it.

It applies only to an owned worker on a task that is low risk (an approved acceptance check, few files, no protected path), while the mode and `routing.managedWorkers` are `bounded-auto`, route learning is on, the slice is not pinned, the harness is certified for `worker.route`, and both models pass every router gate (consent, residency, lifecycle, paused accounts). Nothing else changes: permissions, scopes, the kill switch, budgets and "only a passing check completes a task" stand, and a main session is never switched this way.

**The hand-off.** After the first failed check, or a run that ended with no receipt, the task is relaunched once on the next rung with the compact failure history, and completes only from a new passing receipt. It is the task's one escalation: `jevris recover` cannot add a second. No hand-off follows a usage limit, a cancel, or when no stronger eligible model remains. The launch reserves budget for both attempts.

**When it pays.** With cS the cost of a first-try attempt, cO the stronger attempt, and h one verification plus the cache cost of the model change, first try beats baseline-first when its success rate is above (cS + h) / (cO + h). A model whose break-even is above 0.75 is never a first try. Until a slice has 5 finished first-try tasks this is the day-1 prior. After that the workspace's own figures decide, with the same locked numbers as route learning: demote to baseline-first when the chance that the success rate is below the break-even is above 0.40, when the measured cost per verified task (hand-off attempt included) is not below the control's, or when it is worse than the control by more than the 0.075 margin with probability above 0.40; return only after 12 finished tasks with that chance below 0.10; 5 more finished tasks before any change. A randomized control share (10% while baseline-first, 5% once first-try is established) runs baseline-first and is logged with its propensity, so the comparison is against what really happened.

**Known limit in the estimate.** The price model applies a long-context tier to a whole task volume. Haiku 5.5 bills five times every price for a prompt above 100,000 tokens, and the default task volume (400,000 input tokens) is read as one such prompt, so Haiku 5.5's estimated attempt at the default size is about five times what its real, many-request attempts cost, and its break-even reads about 0.36 instead of about 0.19. It is still well under the 0.75 cap, so the first try stands, and once a slice has 5 measured attempts the measured costs replace the estimate. See the owner record (`.planning/research/v1.2-DOMAINS.md`, 2026-10-08) for why this is left as it is.

**What it knows.** The registry seeds prices only. It holds no quality data for Haiku 5.5 (vendor-reported Terminal-Bench 4.0 is 39.2% against 70.6% for Sonnet 5.5; independent results unconfirmed) or Sonnet 5.6, and Jevris says `quality: unknown`; the Sonnet 5 terminal row is context and is never read across. A board prior counts only for the exact model, through the existing gates, capped at 30 outcomes. `jevris route learning status` shows, per slice, first-try and control tasks, hand-offs, cost per verified task (an estimate at list prices when a run had no billed dollars) and the current mode. The record is local: ids, models, outcomes, cost and time, never task or source text.

### Seeing Sonnet-first routing

Three outputs show it, in plain text and with `--json`. They read this workspace's first-try record and the routing policy, call no model and send nothing, and they print the verdict the router itself computes (the same functions, the same locked numbers). They change no decision. Money is integer micro-USD, with dollars in brackets for reading, and a figure whose data does not exist reads `unknown` or `not measured yet`, never zero.

**`jevris status`** (and the `jevris_status` MCP tool) prints one line: the setting, and per harness the first-try model, the baseline, and how many slices start on the first try, start on the baseline, or are still learning (fewer than 5 first attempts labelled, so the day-1 prior stands):

```text
first-try slices: claude: claude-haiku-5-5 first, claude-sonnet-5-6 baseline, 2 on the first try, 1 on the baseline, 1 still learning; codex: gpt-6.2-sol first, gpt-6.3-astra baseline, no slices yet; antigravity: gemini-helium first, gemini-4-neon baseline, no slices yet
```

With `routing.firstTry` set to `baseline` the line is `first-try slices: off (routing.firstTry is baseline, so the baseline model runs first)`. A slice whose baseline is not a harness default is counted under `other baselines`. In `--json` and the tool, `firstTry` carries `setting`, `unavailable` (a model-registry refusal code, or `null`), `harnesses[]` (`harness`, `state` of `on` or `off`, `reasonCode`, `baselineModelId`, `firstTryModelId`, `strongerIsPreview` and `slices` with `firstTry`, `baselineFirst` and `learning`) and `other` (the same three counts).

**`jevris explain <decision-id> --slice <slice>`** adds a first-try block: for each baseline and first-try model pair the slice has run, the verdict (`first try`, `baseline first` or `learning`) and its reason code (`DAY_1_PRIOR`, `FIRST_TRY_WORTH_IT`, `ANTI_FLAP`, `FIRST_TRY_BELOW_BREAK_EVEN`, `NOT_CHEAPER_PER_VERIFIED`, `WORSE_THAN_BASELINE` or `BASELINE_FIRST_NOT_PROVEN`), then the numbers the verdict used:

- the tasks: first-try tasks started, finished and verified, how many passed the check on the first attempt, failed it, or were handed up, and the control's started, finished and verified;
- the control share: the share of started tasks that ran baseline first, and the probability that the next task goes to the control (or, on a baseline-first slice, to the first try as exploration);
- the break-even p* = (cS + h) / (cO + h), with h, cS and cO and whether it was measured from attempt costs or estimated from list prices when the first task started;
- the chance that the first-try success rate is below p*, and the chance that task success is worse than the control's by more than the 0.075 margin, beside the locked thresholds (demote above 0.40, return below 0.10 after 12 finished first-try tasks, 5 more finished tasks before any change);
- the cost per verified task of each arm, labelled an estimate when a run had no billed dollars.

Right after a demotion the live verdict reads `ANTI_FLAP` while the slice is held on the baseline, so a `last change` line names the reason the change was made (for example `FIRST_TRY_BELOW_BREAK_EVEN`) and how many first-try tasks had finished. A slice that has no first-try task says so in one line. A verified task is a passing check, not a quality score, so the block ends with `quality: unknown`. With `--json`, `trace.firstTry` carries `sliceId`, `setting` and `groups[]` with the same facts as numbers (`verdict`, `reasonCode`, `lastChange`, `started`, `firstTry`, `control`, `controlShare`, `breakEven`, `pBelowBreakEven`, `pWorseThanBaseline`, `costPerVerified` and `thresholds`); `jevris_explain_decision` takes the same slice as `sliceId`.

**`jevris cost-report`** adds a first-try section: tasks started on the first try, handed up, and completed on the first try, then the spend on the finished first-try tasks (every attempt, the hand-off included) against the baseline estimate, which is the control's cost per verified task times the number of verified first-try tasks. The result is `saved against the baseline estimate`, `spent more than the baseline estimate`, or `unknown` when a slice has no control task with a known cost or an attempt's cost is unknown. Only slices with both figures are added up, and the section says how many. The control share is small and random (at most 10%), so the estimate is noisy on a small sample, and the section says so beside the numbers. With `--json` the section is `report.firstTry`; with no first-try task in the workspace it is one line.

### You stay in control

```sh
jevris route learning status
jevris route learning off
jevris route learning pin bounded-edit claude-opus-5-5 --effort low --yes
jevris route learning pin bounded-edit --advise --yes
jevris route learning unpin bounded-edit --yes
jevris route learning automatic off
jevris route learning reset --clear-evidence --yes
jevris route learning reset --machine --yes
jevris route learning export-cases
```

- A pin always wins: learning never changes a pinned slice, and an advice-only pin never launches a worker.
- `off` stops every switch and all exploration in the workspace. Outcomes are still counted; `on` turns it back on.
- `automatic on` is the default: changes the evidence supports apply at once. With `automatic off`, each change waits as a proposal for `accept` or `reject`.
- Every change is a new policy version, so `rollback <version>`, `reset`, `pin` and `unpin` undo it.
- `export-cases` writes this workspace's local calibration cases (each Jev decision's per-question provider probability beside its verified task outcome) to `route-learning/calibration-cases/` for a person to review. Jevris never applies or uploads them; `reset --clear-evidence` removes the file. It needs the sidecar and asks nothing.
- Only the CLI changes learning; no MCP tool or hook can. `off` and `automatic off` only lower what learning may do, so they apply at once; every other change needs `--yes` or a y/N answer at a terminal.

### Why a slice routes as it does

`jevris explain <decision-id> --slice <slice>` adds the slice's route learning to the trace: its mode (active, advice only or pinned), the policy version that set it, the signed baseline prior and the local outcomes shown apart, and the posterior. With `--json`, `trace.learning` carries the same facts as numbers:

| Field | Meaning |
| --- | --- |
| `sliceId`, `mode`, `version`, `lines` | The slice; `advise`, `auto` (shown as active) or `pinned`; the policy version; the explanation lines |
| `baseline` | The signed release id and its priors (`modelId`, `effort`, `rate`, `pseudoCount`, `sampleSize`, `sourceId`), or `null` when no release covers the slice |
| `posteriors[]` | Per arm: `modelId`, `effort`, `armId` (`model@effort` for a non-default effort), `alpha`, `beta`, `mean`, the `prior`, the `local` successes and failures, and `harmVsBaseline`, the probability of being worse than the baseline by more than the margin, and `machine`: the other workspaces' part on this machine (`successes`, `failures`, `rate`, `pseudoCount`, `contributors`), or `null` when none ran the arm |
| `economics` | `defaultArmId`, `minVerified` (5), and per arm `armId`, `modelId`, `effort`, `isDefault`, `routes`, `verified`, `costPerVerifiedMicroUsd` (billed; null when nothing was billed), `apiEquivalentPerVerifiedMicroUsd`, `tokensPerVerified`, `usagePerVerified`, `wallMsPerVerified`, and `costRatioVsDefault`, `usageRatioVsDefault`, `wallRatioVsDefault` (below 1 is better; null when either side is unknown). Money is integer micro-USD. |

While a slice is advise-only, explain and `jevris route learning status` say what it is waiting for, for example `Waiting for 7 more local outcomes on claude-sonnet-5-5 at low effort before a switch to it.`, and `--json` carries `guard` (`minLocalPerArm`, and `waiting[]` with each arm's `armId`, `local` and `remaining`).

The MCP tool `jevris_explain_decision` takes the same slice as `sliceId`. The same call also carries the slice's Sonnet-first verdict, as `trace.firstTry` ([Seeing Sonnet-first routing](#seeing-sonnet-first-routing)).

### Where it is kept

`<data>/route-learning/<workspace id>.json`, owner-only. It holds policy versions, per-slice and per-arm outcome counts and resource sums, and the outcome ids of the last 30 days at most, for reconciling reverts and retries. It holds ids, counts, costs and times, never text, and nothing in it leaves the machine.

### Learning shared across your workspaces

General route learning is shared by the workspaces on one machine, so work in any project helps every other one. Each workspace writes its own contribution to `<data>/route-learning/machine/`: counts and resource sums per slice and arm (successes, failures, routes, cost, tokens, wall time) and the latest usage-limit reset per model. A contribution file is named by a random token, not the workspace, and holds no path, repository name, task text or workspace id.

- Only general slices are shared: `bounded-edit`, `issue-fix`, `terminal`, `test-fix`, `refactor`, `feature`, `docs`, `review`, `research`, `debug` and `migration` (`SHARED_SLICE_IDS` in `@jevris/core`), or a slice that the `priorSlices` setting maps to one of them. Any other slice stays in its workspace.
- A workspace starts from the other workspaces' outcomes, counted as at most 12 outcomes per arm (a locked cap), plus any signed baseline. Its own outcomes then move its posterior as before. It never reads its own contribution, so nothing is counted twice, and the shared history never switches a slice without the workspace's own 12 outcomes on each arm.
- Until a workspace has 3 local observations on each arm, the cost per verified task measured in the other workspaces decides the resource check (when both arms have 5 verified tasks there).
- A usage limit or another access limit is the account's: a hit in one workspace keeps the others from exploring or launching into it until it resets or clears.
- A pin or `off` in a workspace still wins. A workspace with learning off neither contributes nor reads. Demotion is decided in each workspace on its own outcomes.
- `jevris route learning reset` leaves the shared layer; `--clear-evidence` also withdraws this workspace's contribution and removes this workspace's learning records from the store (decision outcomes and advice adherence; it reports `STORE_PURGED` or `NO_STORE`, and on a refusal points to the `learning` scope of `jevris data delete`); `--machine` clears the shared layer for every workspace. A plain `jevris uninstall` keeps it with the rest of your data; `jevris uninstall --delete-data` removes it.

Route learning is its own retention class. Learning needs weeks of outcomes, so the 7-day and 30-day sweeps never touch it. `jevris route learning reset --clear-evidence` and `jevris data delete` remove it. See [privacy.md](privacy.md#retention-and-deletion).

### Which models your account can use here

Route learning and the router only choose a model that your harness and sign-in can actually use. On a default install, a model is eligible for a harness and sign-in only with local evidence:

- **It ran there**, and the harness reported that model back (`RAN_HERE`).
- **The harness lists it** (`LISTED_BY_HARNESS`), from the harness's own model listing, which makes no billed call and runs no model.
- **Claude Code lists its models** through an idle `initialize` request that runs no model; until `models.list` is certified for your Claude Code version, a Claude model becomes eligible there only after it has run once.
- **Claude Code's own alias resolves it** (`HARNESS_ALIAS`), for a subagent route only (owner decision 2026-10-08): on harness `claude`, an Anthropic model that is the one a family alias (`haiku`, `sonnet`, `opus`, `fable`) now means per the registry, while `hooks.route` is certified for the installed Claude Code and that version is recent enough for the alias to mean the model (`haiku` from 2.1.293, `sonnet` from 2.1.284). No other harness and no other model gets this proof, and it is not consulted for main-session routing or route learning.
- **A model found gone or not accessible is never eligible**, whatever the other evidence says (see below).
- Otherwise it is not eligible: `NO_LOCAL_EVIDENCE`, or `NOT_ON_HARNESS` when the registry's harness map gives that harness no access to the model's provider and the model has not run there.

**An administrator's registry decides alone.** When an administrator places a model registry with account checks, those checks decide, and local evidence is not used.

**The harness map.** The shipped registry carries `harnessAccess`, which harness reaches which model provider and how it spells the model there: Claude Code natively for Anthropic, Codex natively for OpenAI, Antigravity natively for Google, and OpenCode and Kilo through a provider configuration (OpenCode as `provider/model`, for example `moonshotai/kimi-k3` or `google-vertex/gemini-3.8-flash`). A model whose id differs on a harness carries a `harnessModels` row: Antigravity names the effort in the model (`gemini-3.8-flash-high`). Kilo resolves ids against the models.dev catalog it ships, so it spells them as OpenCode does (`zai/glm-5.3`, `moonshotai/kimi-k3`). A gateway or inference-host spelling (`openrouter/...`, Kilo's own gateway `kilo/...`, `nvidia/...`) names a registry model only through a serving the registry pins for that host and harness ([Models served by several hosts](#models-served-by-several-hosts)). It is never a direct provider run, because a gateway may fall back to another model. Each row also records the sign-ins it accepts and how the harness takes an effort level. The [model refresh procedure](../CONTRIBUTING.md#model-knowledge-refresh) keeps the map current, and `npm run registry:check` checks it.

**On a fresh install nothing is eligible yet**, so routing changes nothing until a model has run on that harness and sign-in, or a listing names it. The one exception is a Claude Code subagent route, which is eligible for the alias models once `hooks.route` is certified (above).

**Why a model is or is not eligible.** `jevris explain <decision-id> --slice <slice>` adds one line per model, for example `claude-sonnet-5 is not eligible: it has not run on this machine and no harness listing names it (NO_LOCAL_EVIDENCE).`, or one line saying the administrator's registry decides. It never names the account.

The record is `<data>/route-learning/model-offer.json`, one per machine, owner-only. It holds model ids, harnesses, sign-in modes, times, harness versions and reason codes, never listing output or an account. Since version 2 it also keeps, for each listed line and each run, the harness's own spelling of the model (for example `openrouter/moonshotai/kimi-k3`) and the host that spelling goes to, so a route can keep the host the harness was seen using. A version 1 record still proves the model but not a host. A run that only asked for its model, without the harness reporting it back, counts only through the maker's own API, never a gateway. It is in the route-learning retention class, and `jevris route learning reset --machine` removes it.

**Where the evidence comes from.**

- **Runs.** At the end of every owned run whose harness reported the model back, Jevris records that model as having run on that harness and sign-in. It keeps the spelling the harness used (for example `moonshotai-cn/kimi-k3`) and the host that served it, and records a spelling only when it names one registry model. A main session's or subagent's reported model is recorded the same way.
- **Clean runs.** An owned run that completed cleanly without reporting its model counts, as weaker evidence, only when the model it was started with is the maker's exact id, reached directly or through the harness's provider config. It never counts through a gateway, which can fall back to another model, or for an alias.
- **Listings.** The sidecar refreshes each harness's own model listing while it is idle: one harness at a time, each listing bounded to 10 seconds, again after 24 hours or when the harness's installed version changes. Claude Code lists through an idle `claude -p` stream-json session that sends only the `initialize` control request, Codex through its app-server `model/list`, OpenCode and Kilo through their `models` command, and Antigravity through `agy models`. Each is used only once a certification record covers the `models.list` feature for that harness version and OS. `jevris doctor` prints one `models` line per installed harness saying whether it lists its models.

`routing.modelListing` (`on` by default) controls the listings; `jevris configure set routing.modelListing off` stops every one. Until a run or a listing is recorded, no model is eligible on a default install, so routing changes nothing, except that a certified Claude Code counts its family aliases as eligible for subagent routes.

### Models found gone on this machine

A model stays recommended until it is actually retired: by the vendor's firm retirement date, or when a launch or provider call on this machine finds it gone, whichever comes first. A "not sooner than" retirement date is only a warning.

- `MODEL_GONE`: the vendor's own API says the model no longer exists, such as the Claude API's 404 `not_found_error`. Jevris then never recommends, explores or launches that model on this machine, on any harness.
- `MODEL_NOT_ACCESSIBLE`: one harness and sign-in cannot use the model ("does not exist or you do not have access"). It affects only that harness with that sign-in; other harnesses are unaffected. A harness's own "not found" is always this, never `MODEL_GONE`, because it can come from that harness's provider configuration, gateway or plan. That covers OpenCode's and Kilo Code's `ProviderModelNotFoundError`, and Codex's, Claude Code's and Antigravity's messages once a capture confirms them.

The record is `<data>/route-learning/model-availability.json`, one per machine. It holds the model id, the reason, the harness and sign-in mode, where and when the model was seen, and the registry snapshot in force. It never holds an error message, a workspace, a path or an account. The next registry refresh clears it.

```sh
jevris route learning gone
jevris route learning gone clear claude-opus-5-5 --yes
jevris route learning gone clear --all --yes
```

- `gone` (or `gone list`) shows each model found gone, in the same words as `jevris route learning status`, `jevris explain --slice` and `jevris doctor`.
- `gone clear <model-id>` and `gone clear --all` clear the record now. They need `--yes` or a y/N answer at a terminal. A clear with nothing to clear exits 0 and changes nothing.
- `gone` works from any folder, because the record belongs to the machine, not a workspace.
- In `jevris doctor`, a model found gone is an action line that names the clear command to run once the model is back. A model not accessible from one harness is an info line.
