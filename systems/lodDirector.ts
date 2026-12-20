import type { PerfTier } from '../types';
import {
  createFrameSmoother,
  getPerfBudget,
  type FrameSmoother,
  type PerfBudgetConfig,
  pushFrameSample,
} from './perfBudget';

/**
 * Dynamic LOD & Distance-Culling Director (zero per-frame heap allocations).
 *
 * Tier classification driven by `systems/perfBudget.ts` presets:
 *   0 — NEAR:   Full 60Hz AI/anim/VFX/shadows
 *   1 — MID:    Throttled anim/bars, 30Hz staggered update cadence
 *   2 — FAR:    Minimal silhouette/position only, 10Hz staggered cadence, hide micro-VFX/bars
 *   3 — CULL:   Pause non-essential animation & hide distant tiny props/loot/enemies
 *
 * Critical gameplay objects (bosses, extraction beacons, active airdrops, telegraphed attacks,
 * and anything within 18m of the player) are NEVER culled.
 */

export type LodTier = 0 | 1 | 2 | 3;

export const LOD_TIER_NAMES: Readonly<Record<LodTier, string>> = Object.freeze({
  0: 'NEAR',
  1: 'MID',
  2: 'FAR',
  3: 'CULL',
});

export const CRITICAL_NEAR_DIST = 18;
export const CRITICAL_NEAR_DIST_SQ = CRITICAL_NEAR_DIST * CRITICAL_NEAR_DIST;

export interface LodStats {
  nearCount: number;
  midCount: number;
  farCount: number;
  culledCount: number;
  effectiveScale: number;
}

export interface LodDirectorState {
  frameCount: number;
  effectiveScale: number;
  minScale: number;
  maxScale: number;
  lastScaleChangeAt: number;
  degradeCooldownMs: number;
  restoreCooldownMs: number;
  nearCount: number;
  midCount: number;
  farCount: number;
  culledCount: number;
}

export function createEmptyLodStats(): LodStats {
  return {
    nearCount: 0,
    midCount: 0,
    farCount: 0,
    culledCount: 0,
    effectiveScale: 1.0,
  };
}

export function createLodDirectorState(opts?: {
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
  degradeCooldownMs?: number;
  restoreCooldownMs?: number;
}): LodDirectorState {
  const minScale = opts?.minScale ?? 0.62;
  const maxScale = opts?.maxScale ?? 1.0;
  const initialScale = Math.max(minScale, Math.min(maxScale, opts?.initialScale ?? 1.0));
  return {
    frameCount: 0,
    effectiveScale: initialScale,
    minScale,
    maxScale,
    lastScaleChangeAt: 0,
    degradeCooldownMs: opts?.degradeCooldownMs ?? 2500,
    restoreCooldownMs: opts?.restoreCooldownMs ?? 5000,
    nearCount: 0,
    midCount: 0,
    farCount: 0,
    culledCount: 0,
  };
}

/** Reset per-frame tier counters (zero allocations). */
export function resetLodCounters(state: LodDirectorState): void {
  state.nearCount = 0;
  state.midCount = 0;
  state.farCount = 0;
  state.culledCount = 0;
}

/** Full reset for sector/Citadel transitions and raid restarts. */
export function resetLodDirector(state: LodDirectorState): void {
  state.frameCount = 0;
  state.effectiveScale = state.maxScale;
  state.lastScaleChangeAt = 0;
  resetLodCounters(state);
}

/** Advance frame counter and clear per-frame tier counters at the start of a frame. */
export function beginLodFrame(state: LodDirectorState): number {
  state.frameCount = (state.frameCount + 1) & 0x3fff_ffff;
  resetLodCounters(state);
  return state.frameCount;
}

/** Record one classified entity into the director's live counters. */
export function recordLodSample(state: LodDirectorState, tier: LodTier): void {
  if (tier === 0) state.nearCount += 1;
  else if (tier === 1) state.midCount += 1;
  else if (tier === 2) state.farCount += 1;
  else state.culledCount += 1;
}

/** Return a fresh stats snapshot for UI/F9 diagnostics. */
export function getLodStats(state: LodDirectorState): LodStats {
  return {
    nearCount: state.nearCount,
    midCount: state.midCount,
    farCount: state.farCount,
    culledCount: state.culledCount,
    effectiveScale: Number(state.effectiveScale.toFixed(2)),
  };
}

/** Populate an existing stats target in place (zero allocation). */
export function writeLodStats(state: LodDirectorState, out: LodStats): void {
  out.nearCount = state.nearCount;
  out.midCount = state.midCount;
  out.farCount = state.farCount;
  out.culledCount = state.culledCount;
  out.effectiveScale = Number(state.effectiveScale.toFixed(2));
}

/**
 * Deterministic squared-distance LOD tier classifier.
 * - Anything within 18m (`CRITICAL_NEAR_DIST_SQ`) is ALWAYS tier 0 (NEAR).
 * - Critical objects (bosses, extraction beacons, active airdrops, telegraphed attacks)
 *   are clamped to at most tier 1 (never FAR-silhouetted or CULLED).
 */
export function classifyLodTier(
  distSq: number,
  budget: PerfBudgetConfig,
  isCritical = false,
  effectiveScale = 1.0,
): LodTier {
  if (!Number.isFinite(distSq) || distSq <= CRITICAL_NEAR_DIST_SQ) {
    return 0;
  }

  const scale = Number.isFinite(effectiveScale) && effectiveScale > 0.25 ? effectiveScale : 1.0;
  const nearDist = Math.max(CRITICAL_NEAR_DIST, budget.lodNearDist * scale);
  const midDist = Math.max(nearDist + 1, budget.lodMidDist * scale);
  const farDist = Math.max(midDist + 1, budget.lodFarDist * scale);

  let tier: LodTier;
  if (distSq <= nearDist * nearDist) tier = 0;
  else if (distSq <= midDist * midDist) tier = 1;
  else if (distSq <= farDist * farDist) tier = 2;
  else tier = 3;

  if (isCritical && tier > 1) {
    return 1;
  }
  return tier;
}

/**
 * Deterministic staggered update-cadence check so MID/FAR entities distribute load evenly:
 *   tier 0 (NEAR): 60Hz (every frame)
 *   tier 1 (MID):  30Hz (every 2nd frame, staggered)
 *   tier 2 (FAR):  10Hz (every 6th frame, staggered)
 *   tier 3 (CULL): paused (false)
 */
export function shouldTickLod(
  entityHashOrIdx: number,
  frameCount: number,
  tier: LodTier,
): boolean {
  if (tier === 0) return true;
  if (tier === 3) return false;
  const hash = Math.abs(entityHashOrIdx | 0);
  const frame = Math.abs(frameCount | 0);
  const modulus = tier === 1 ? 2 : 6;
  return (frame + hash) % modulus === 0;
}

/**
 * Hysteresis-guarded dynamic LOD distance scaler consuming `FrameSmoother` rolling frame time.
 * Smoothly tightens distances under sustained FPS drops and restores them when headroom returns.
 */
export function updateLodScaler(
  state: LodDirectorState,
  smoother: FrameSmoother,
  nowMs = Date.now(),
): number {
  if (smoother.count < 15) return state.effectiveScale;

  const elapsed = nowMs - state.lastScaleChangeAt;

  // Sustained slow frames (> 25ms avg => < 40fps): tighten LOD radii gently
  if (smoother.avgMs > 25 && state.effectiveScale > state.minScale) {
    if (elapsed >= state.degradeCooldownMs) {
      state.effectiveScale = Math.max(state.minScale, Number((state.effectiveScale - 0.08).toFixed(2)));
      state.lastScaleChangeAt = nowMs;
    }
    return state.effectiveScale;
  }

  // Healthy headroom (< 14.5ms avg => > 68fps): restore LOD radii slowly
  if (smoother.avgMs < 14.5 && state.effectiveScale < state.maxScale) {
    if (elapsed >= state.restoreCooldownMs) {
      state.effectiveScale = Math.min(state.maxScale, Number((state.effectiveScale + 0.05).toFixed(2)));
      state.lastScaleChangeAt = nowMs;
    }
    return state.effectiveScale;
  }

  return state.effectiveScale;
}

/** Lightweight integer string hash helper for deterministic entity tick staggering. */
export function hashEntityId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h & 0x7fff_ffff;
}

/**
 * Deterministic self-test verifying tier thresholds across all 3 perf presets,
 * staggered tick distribution, boss/objective override safety, and auto-scaler hysteresis.
 */
export function runLodDirectorSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Tier thresholds across all 3 presets
  const tiers: PerfTier[] = ['max_fps', 'balanced', 'ultra'];
  for (const tierName of tiers) {
    const b = getPerfBudget(tierName);
    assert(classifyLodTier(10 * 10, b) === 0, `${tierName}: expected NEAR at 10m`);
    assert(classifyLodTier((b.lodNearDist + 2) ** 2, b) === 1, `${tierName}: expected MID just beyond nearDist`);
    assert(classifyLodTier((b.lodMidDist + 2) ** 2, b) === 2, `${tierName}: expected FAR just beyond midDist`);
    assert(classifyLodTier((b.lodFarDist + 10) ** 2, b) === 3, `${tierName}: expected CULL beyond farDist`);
    // Near player override (< 18m) even with aggressive effectiveScale
    assert(classifyLodTier(15 * 15, b, false, 0.3) === 0, `${tierName}: expected <18m override to stay NEAR`);
    // Critical override (boss / extract / airdrop / telegraph) NEVER culled
    assert(classifyLodTier(900 * 900, b, true, 0.62) === 1, `${tierName}: expected critical object clamped to MID (never CULL)`);
  }

  // 2. Staggered tick distribution across MID (30Hz) & FAR (10Hz)
  let nearTicks = 0;
  let midTicks = 0;
  let farTicks = 0;
  let cullTicks = 0;
  for (let f = 0; f < 60; f++) {
    if (shouldTickLod(3, f, 0)) nearTicks++;
    if (shouldTickLod(3, f, 1)) midTicks++;
    if (shouldTickLod(3, f, 2)) farTicks++;
    if (shouldTickLod(3, f, 3)) cullTicks++;
  }
  assert(nearTicks === 60 && midTicks === 30 && farTicks === 10 && cullTicks === 0, `Unexpected tick counts: ${nearTicks}/${midTicks}/${farTicks}/${cullTicks}`);

  // Confirm staggering separates adjacent entity indices on the same frame
  assert(shouldTickLod(0, 0, 1) !== shouldTickLod(1, 0, 1), 'Expected MID indices 0 and 1 staggered on opposite frames');
  let farSameFrame = 0;
  for (let idx = 0; idx < 6; idx++) {
    if (shouldTickLod(idx, 0, 2)) farSameFrame++;
  }
  assert(farSameFrame === 1, `Expected exactly 1 of 6 FAR entities ticking on frame 0, got ${farSameFrame}`);

  // 3. Auto-scaler hysteresis (no rapid flip-flopping inside cooldown)
  const state = createLodDirectorState({ initialScale: 1.0, minScale: 0.62, maxScale: 1.0, degradeCooldownMs: 2000, restoreCooldownMs: 4000 });
  const slowSmoother = createFrameSmoother();
  for (let i = 0; i < 20; i++) pushFrameSample(slowSmoother, 0.036); // 36ms (~27fps)

  const t0 = 10_000;
  const s1 = updateLodScaler(state, slowSmoother, t0);
  assert(s1 < 1.0, `Expected scale reduction under 36ms frames, got ${s1}`);
  const s1Hold = updateLodScaler(state, slowSmoother, t0 + 500);
  assert(s1Hold === s1, 'Expected hysteresis cooldown to prevent immediate second degrade');
  const s2 = updateLodScaler(state, slowSmoother, t0 + 2500);
  assert(s2 < s1, `Expected second degrade after cooldown, got ${s2} vs ${s1}`);

  // Sudden headroom spike must wait for restore cooldown (no ping-pong!)
  const fastSmoother = createFrameSmoother();
  for (let i = 0; i < 20; i++) pushFrameSample(fastSmoother, 0.01); // 10ms (100fps)
  const noFlip = updateLodScaler(state, fastSmoother, t0 + 3000);
  assert(noFlip === s2, 'Expected restore cooldown to block rapid flip-flopping');
  const restored = updateLodScaler(state, fastSmoother, t0 + 7000);
  assert(restored > s2, `Expected scale recovery after restore cooldown, got ${restored} vs ${s2}`);

  // 4. Stats recording & reset
  beginLodFrame(state);
  recordLodSample(state, 0);
  recordLodSample(state, 1);
  recordLodSample(state, 2);
  recordLodSample(state, 3);
  const st = getLodStats(state);
  assert(st.nearCount === 1 && st.midCount === 1 && st.farCount === 1 && st.culledCount === 1, 'Expected 1/1/1/1 LOD stats');
  resetLodDirector(state);
  const rst = getLodStats(state);
  assert(rst.nearCount === 0 && rst.culledCount === 0 && rst.effectiveScale === 1.0, 'Expected resetLodDirector to zero counters and restore scale=1.0');

  return { ok: errors.length === 0, errors };
}
