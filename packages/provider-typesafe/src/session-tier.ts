/**
 * The models eligible for a session on its own harness and sign-in, and the baseline they are judged against (owner decisions
 * 2026-10-08, tiered routing). One place for the subagent hook and the main-session line, so both read the same ladder: the
 * router's own gates (consent, lifecycle, harness access, local evidence or Claude Code's alias proof, access-limit pauses, the
 * routing policy) have already run on every model returned. Reads no task text and makes no Jev call.
 */
import type { ModelRegistry, RoutingModel } from '@jevris/contracts';
import { CLAUDE_CODE_SUBAGENT_ALIASES, providerConsentGate, sessionBaseline, sessionModelRegistryId, sessionSignedInProviders, tierEligibleModels, type TokenVolume } from '@jevris/core';
import { consentReaderOf } from './engine-of.js';
import { ROUTE_FEATURE, type TriggerHandlerInput } from './sidecar-subscribers.js';

export interface SessionEligible {
  /** The session model's registry id, or the harness's own default when the session's model is unknown or unregistered. */
  readonly baselineModelId: string;
  readonly eligible: readonly RoutingModel[];
  readonly volume: TokenVolume;
}

export interface SessionEligibleUse {
  readonly nowMs: number;
  readonly authMode: 'api-key' | 'subscription' | null;
  readonly consentedProviders: readonly string[];
  readonly aliasCertified: boolean;
  /** The installed Claude Code version (null when unknown): a family alias counts as eligible only from the version it means the model. */
  readonly harnessVersion: string | null;
  /** The model a hook observed this session running (owner decision 2026-12-25), or null. It can prove the baseline only. */
  readonly runningModel: string | null;
  /** The session's validated `ANTHROPIC_DEFAULT_OPUS_MODEL` (Claude Code only), or null: what its `opus` alias means. */
  readonly opusAliasPin?: string | null;
}

/**
 * The model a hook observed the session running: the sidecar's record (`runningModel`, never a claim on the body), else the
 * event's own model where that names what runs. A Kilo or OpenCode prompt and a requested switch name what was only asked for.
 */
export function runningModelOf(input: TriggerHandlerInput, body: Readonly<Record<string, unknown>>): string | null {
  const kind = input.event.kind;
  const asked = kind === 'model.change.requested' || (kind === 'task.requested' && (input.event.harness === 'kilocode' || input.event.harness === 'opencode'));
  const own = !asked && typeof input.event.model === 'string' && input.event.model.length > 0 ? input.event.model : null;
  const recorded = body['runningModel'];
  return own ?? (typeof recorded === 'string' && recorded.length > 0 ? recorded : null);
}

/**
 * The registry id a running model proves: only when it is the baseline itself. A family alias proves nothing (on an older Claude
 * Code it means an older model), and an unknown model leaves the baseline at the harness default, which it says nothing about.
 */
export function provenBaseline(registry: ModelRegistry, harness: string, running: string | null, baseline: string, nowMs: number): string | undefined {
  if (running === null || (CLAUDE_CODE_SUBAGENT_ALIASES as readonly string[]).includes(running)) return undefined;
  return sessionModelRegistryId(registry, harness, running, nowMs) === baseline ? baseline : undefined;
}

/** What the sign-in and consent gates need of one event: the consented providers for the session's model. */
export function sessionConsent(input: TriggerHandlerInput, registry: ModelRegistry, sessionModel: string | null): readonly string[] {
  return providerConsentGate(registry, sessionSignedInProviders(registry, input.event.harness, sessionModel), consentReaderOf(input.ctx)).consentedProviders;
}

/**
 * The eligible models and the baseline for the session. Null when the session has no baseline (a Kilo or OpenCode session whose
 * model Jevris does not know; never Claude's) or nothing can be judged. Never throws.
 */
export async function sessionEligible(
  input: TriggerHandlerInput,
  registry: ModelRegistry,
  sessionModel: string | null,
  use: SessionEligibleUse,
): Promise<SessionEligible | null> {
  try {
    const harness = input.event.harness;
    const resolved = sessionModelRegistryId(registry, harness, sessionModel, use.nowMs);
    const baseline = sessionBaseline(registry, harness, resolved);
    if (baseline === null) return null;
    const eligible = await tierEligibleModels(
      {
        role: 'main',
        home: input.ctx.home,
        registry,
        trustedKeys: new Map(),
        killSwitchStopped: input.ctx.killSwitchStopped === true,
        sliceId: null,
        currentModel: baseline,
        pins: { modelPin: null, effortPin: null },
        nowMs: use.nowMs,
        harness,
        authMode: use.authMode,
        consentedProviders: use.consentedProviders,
      },
      harness === 'claude' ? { certified: use.aliasCertified, nowMs: use.nowMs, harnessVersion: use.harnessVersion, opusAliasPin: use.opusAliasPin ?? null } : undefined,
      provenBaseline(registry, harness, use.runningModel, baseline, use.nowMs),
    );
    if (eligible === null) return null;
    return { baselineModelId: baseline, eligible: eligible.eligible, volume: eligible.settings.defaultTaskVolume };
  } catch {
    return null;
  }
}

/** Whether hooks.route is certified for Claude Code's family-alias proof (HARNESS_ALIAS); false elsewhere and on any failure. */
export async function aliasCertifiedFor(input: TriggerHandlerInput): Promise<boolean> {
  return input.event.harness === 'claude' && input.certified !== undefined ? await input.certified(ROUTE_FEATURE).catch(() => false) : false;
}
