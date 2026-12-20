import type { PerfTier } from '../types';
import type { PerfTelemetry } from '../types/omni';

export interface PerfBudgetConfig {
  tier: PerfTier;
  maxActiveEnemies: number;
  maxParticles: number;
  maxScorchDecals: number;
  lodNearDist: number;
  lodMidDist: number;
  lodFarDist: number;
  shadowUpdateDist: number;
}

export const PERF_BUDGET_PRESETS: Readonly<Record<PerfTier, PerfBudgetConfig>> = Object.freeze({
  max_fps: {
    tier: 'max_fps',
    maxActiveEnemies: 18,
    maxParticles: 96,
    maxScorchDecals: 14,
    lodNearDist: 28,
    lodMidDist: 75,
    lodFarDist: 220,
    shadowUpdateDist: 42,
  },
  balanced: {
    tier: 'balanced',
    maxActiveEnemies: 24,
    maxParticles: 180,
    maxScorchDecals: 24,
    lodNearDist: 42,
    lodMidDist: 115,
    lodFarDist: 340,
    shadowUpdateDist: 64,
  },
  ultra: {
    tier: 'ultra',
    maxActiveEnemies: 32,
    maxParticles: 240,
    maxScorchDecals: 32,
    lodNearDist: 60,
    lodMidDist: 165,
    lodFarDist: 480,
    shadowUpdateDist: 86,
  },
});

export function getPerfBudget(tier: PerfTier): PerfBudgetConfig {
  return PERF_BUDGET_PRESETS[tier] ?? PERF_BUDGET_PRESETS.balanced;
}

const SMOOTHER_WINDOW = 30;

export interface FrameSmoother {
  samples: Float32Array;
  index: number;
  count: number;
  sumMs: number;
  avgMs: number;
  fps: number;
  lastHighPressureAt: number;
}

/** Pre-allocated rolling frame-time smoother (zero per-frame heap allocations!). */
export function createFrameSmoother(): FrameSmoother {
  return {
    samples: new Float32Array(SMOOTHER_WINDOW),
    index: 0,
    count: 0,
    sumMs: 0,
    avgMs: 16.67,
    fps: 60,
    lastHighPressureAt: 0,
  };
}

/** Record one delta-time sample (seconds) without allocating any object. */
export function pushFrameSample(smoother: FrameSmoother, dtSec: number): void {
  const ms = dtSec > 0 && Number.isFinite(dtSec) ? Math.min(100, dtSec * 1000) : 16.67;
  const old = smoother.samples[smoother.index];
  smoother.samples[smoother.index] = ms;
  smoother.index = (smoother.index + 1) % SMOOTHER_WINDOW;
  if (smoother.count < SMOOTHER_WINDOW) {
    smoother.count += 1;
    smoother.sumMs += ms;
  } else {
    smoother.sumMs += ms - old;
  }
  const avg = smoother.sumMs / Math.max(1, smoother.count);
  smoother.avgMs = avg;
  smoother.fps = Math.round(1000 / Math.max(1, avg));
}

export interface AutoDegradeHint {
  shouldDegrade: boolean;
  shouldUpgrade: boolean;
  suggestedTier: PerfTier;
  reason: string;
}

/** Advisory hint helper for the future Phase 1 Pass 7 LOD Director. */
export function getAutoDegradeHint(
  currentTier: PerfTier,
  smoother: FrameSmoother,
  nowMs = Date.now(),
): AutoDegradeHint {
  if (smoother.count < 15) {
    return { shouldDegrade: false, shouldUpgrade: false, suggestedTier: currentTier, reason: 'warming_up' };
  }

  if (smoother.avgMs > 28 && nowMs - smoother.lastHighPressureAt > 4000) {
    smoother.lastHighPressureAt = nowMs;
    const next: PerfTier = currentTier === 'ultra' ? 'balanced' : 'max_fps';
    return {
      shouldDegrade: next !== currentTier,
      shouldUpgrade: false,
      suggestedTier: next,
      reason: `avg_frame_ms_${smoother.avgMs.toFixed(1)}`,
    };
  }

  if (smoother.avgMs < 13.5 && currentTier !== 'ultra' && nowMs - smoother.lastHighPressureAt > 12000) {
    const next: PerfTier = currentTier === 'max_fps' ? 'balanced' : 'ultra';
    return {
      shouldDegrade: false,
      shouldUpgrade: true,
      suggestedTier: next,
      reason: `headroom_fps_${smoother.fps}`,
    };
  }

  return { shouldDegrade: false, shouldUpgrade: false, suggestedTier: currentTier, reason: 'nominal' };
}

/** Helper to populate a telemetry snapshot struct in place or freshly for diagnostics. */
export function buildTelemetrySnapshot(
  smoother: FrameSmoother,
  tier: PerfTier,
  biomeId: string,
  counts: {
    drawCalls?: number;
    triangles?: number;
    activeEnemies: number;
    activeVfx: number;
    activeProjectiles: number;
    pooledReuseHits?: number;
  },
): PerfTelemetry {
  return {
    fps: smoother.fps,
    frameMs: Number(smoother.avgMs.toFixed(2)),
    drawCalls: counts.drawCalls ?? 0,
    triangles: counts.triangles ?? 0,
    activeEnemies: counts.activeEnemies,
    activeVfx: counts.activeVfx,
    activeProjectiles: counts.activeProjectiles,
    pooledReuseHits: counts.pooledReuseHits ?? 0,
    biomeId,
    qualityTier: tier,
  };
}
