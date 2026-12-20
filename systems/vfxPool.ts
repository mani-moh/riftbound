import type { ElementType, PerfTier } from '../types';
import { getPerfBudget } from './perfBudget';

/**
 * Zero-allocation, fixed-capacity ring-buffer pool engine driving VFX particles,
 * bullet tracers, brass shell casings, elemental impact decals, and projectiles.
 *
 * Designed so hot combat frames never grow arrays, never allocate heap objects,
 * and cleanly overwrite the oldest active slot when saturated.
 */

export interface PoolStats {
  capacity: number;
  active: number;
  reuseHits: number;
  peakActive: number;
}

export interface PoolSlot<T> {
  readonly index: number;
  readonly item: T;
}

export interface ObjectPool<T> {
  readonly capacity: number;
  /** Acquire an inactive slot, or deterministically overwrite the oldest active slot. Never returns null. */
  acquire: () => PoolSlot<T>;
  /** Release an active slot by index and reset its data. */
  release: (index: number) => void;
  /** Release all active slots. Optionally reset cumulative stats. */
  clear: (resetStats?: boolean) => void;
  /** Iterate over every currently active slot with zero allocations. */
  forEachActive: (cb: (item: T, index: number) => void) => void;
  /** Return pooled capacity, active count, cumulative reuse hits, and peak active count. */
  getStats: () => PoolStats;
  /** Fill an existing stats target in place (zero allocation). */
  writeStats: (out: PoolStats) => void;
}

/**
 * Creates a fixed-capacity ring-buffer object pool with exact oldest-slot overwrite
 * when full, monotonic sequence aging, and zero per-frame allocations.
 */
export function createObjectPool<T>(
  capacity: number,
  factory: () => T,
  reset: (item: T) => void,
): ObjectPool<T> {
  const cap = Math.max(1, Math.floor(capacity));
  const slots: PoolSlot<T>[] = new Array(cap);
  const activeFlags = new Uint8Array(cap);
  const everUsed = new Uint8Array(cap);
  const slotSeq = new Uint32Array(cap);

  for (let i = 0; i < cap; i++) {
    const item = factory();
    reset(item);
    slots[i] = { index: i, item };
  }

  let cursor = 0;
  let activeCount = 0;
  let reuseHits = 0;
  let peakActive = 0;
  let nextSeq = 0;

  const bumpSeq = (): number => {
    nextSeq += 1;
    // Wrap safely before Uint32 overflow while preserving relative age order.
    if (nextSeq >= 0xffff_0000) {
      nextSeq = 1;
      for (let i = 0; i < cap; i++) {
        if (activeFlags[i]) slotSeq[i] = 1;
      }
    }
    return nextSeq;
  };

  return {
    capacity: cap,

    acquire(): PoolSlot<T> {
      let chosen = -1;

      // Fast path: find the next inactive slot starting from the ring cursor.
      if (activeCount < cap) {
        for (let step = 0; step < cap; step++) {
          const idx = (cursor + step) % cap;
          if (activeFlags[idx] === 0) {
            chosen = idx;
            break;
          }
        }
      }

      if (chosen !== -1) {
        const slot = slots[chosen];
        if (everUsed[chosen] === 1) {
          reuseHits += 1;
        } else {
          everUsed[chosen] = 1;
        }
        reset(slot.item);
        activeFlags[chosen] = 1;
        slotSeq[chosen] = bumpSeq();
        activeCount += 1;
        if (activeCount > peakActive) peakActive = activeCount;
        cursor = (chosen + 1) % cap;
        return slot;
      }

      // Saturated pool: deterministically overwrite the oldest active slot.
      let oldestIdx = cursor;
      let oldestSeq = slotSeq[cursor];
      for (let i = 0; i < cap; i++) {
        if (slotSeq[i] < oldestSeq) {
          oldestSeq = slotSeq[i];
          oldestIdx = i;
        }
      }

      const slot = slots[oldestIdx];
      reuseHits += 1;
      reset(slot.item);
      activeFlags[oldestIdx] = 1;
      slotSeq[oldestIdx] = bumpSeq();
      cursor = (oldestIdx + 1) % cap;
      return slot;
    },

    release(index: number): void {
      if (index < 0 || index >= cap || activeFlags[index] === 0) return;
      activeFlags[index] = 0;
      slotSeq[index] = 0;
      activeCount -= 1;
      reset(slots[index].item);
    },

    clear(resetStats = false): void {
      for (let i = 0; i < cap; i++) {
        if (activeFlags[i] === 1) {
          activeFlags[i] = 0;
          slotSeq[i] = 0;
          reset(slots[i].item);
        }
      }
      activeCount = 0;
      cursor = 0;
      if (resetStats) {
        reuseHits = 0;
        peakActive = 0;
        everUsed.fill(0);
        nextSeq = 0;
      }
    },

    forEachActive(cb: (item: T, index: number) => void): void {
      if (activeCount === 0) return;
      for (let i = 0; i < cap; i++) {
        if (activeFlags[i] === 1) {
          cb(slots[i].item, i);
        }
      }
    },

    getStats(): PoolStats {
      return {
        capacity: cap,
        active: activeCount,
        reuseHits,
        peakActive,
      };
    },

    writeStats(out: PoolStats): void {
      out.capacity = cap;
      out.active = activeCount;
      out.reuseHits = reuseHits;
      out.peakActive = peakActive;
    },
  };
}

// === Typed Pooled Data Contracts ===

export interface PooledParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
}

export interface PooledTracer {
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  ez: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface PooledCasing {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  rvx: number;
  rvy: number;
  rvz: number;
  life: number;
}

export type DecalKind = 'scorch' | 'cryo' | 'acid' | 'void' | 'crater';

export const DECAL_COLOR_BY_KIND: Readonly<Record<DecalKind, string>> = Object.freeze({
  scorch: '#1c1917',
  crater: '#2b1810',
  cryo: '#7dd3fc',
  acid: '#84cc16',
  void: '#a855f7',
});

export function elementToDecalKind(elem?: ElementType): DecalKind {
  if (elem === 'Ice') return 'cryo';
  if (elem === 'Acid') return 'acid';
  if (elem === 'Void') return 'void';
  return 'scorch';
}

export interface PooledDecal {
  x: number;
  y: number;
  z: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  rotY: number;
  kind: DecalKind;
  color: string;
}

export type ProjectileOwner = 'player' | 'enemy' | 'boss' | 'turret';

export interface PooledProjectile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  dmg: number;
  life: number;
  radius: number;
  owner: ProjectileOwner;
  elem: ElementType;
  bouncing: boolean;
  bouncesLeft: number;
  piercing: boolean;
  homing: boolean;
  targetId: string | null;
  kind: 'bolt' | 'rocket' | 'flak' | 'ricochet' | 'sticky';
  stuckEnemyId: string | null;
  stuckOffX: number;
  stuckOffY: number;
  stuckOffZ: number;
}

// === Pre-wired Pool Factories ===

export const VFX_GPU_LIMITS = Object.freeze({
  particles: 240,
  tracers: 28,
  casings: 40,
  decals: 32,
  enemyBolts: 32,
  projectiles: 48,
});

export function createParticlePool(capacity: number): ObjectPool<PooledParticle> {
  return createObjectPool<PooledParticle>(
    capacity,
    () => ({ x: 0, y: -120, z: 0, vx: 0, vy: 0, vz: 0, color: '#ffffff', life: 0, maxLife: 0.5, size: 0.15, gravity: 14 }),
    (p) => {
      p.x = 0; p.y = -120; p.z = 0;
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.color = '#ffffff';
      p.life = 0; p.maxLife = 0.5;
      p.size = 0.15; p.gravity = 14;
    },
  );
}

export function createTracerPool(capacity: number): ObjectPool<PooledTracer> {
  return createObjectPool<PooledTracer>(
    capacity,
    () => ({ sx: 0, sy: -120, sz: 0, ex: 0, ey: -120, ez: 0, color: '#38bdf8', life: 0, maxLife: 0.085, width: 1 }),
    (t) => {
      t.sx = 0; t.sy = -120; t.sz = 0;
      t.ex = 0; t.ey = -120; t.ez = 0;
      t.color = '#38bdf8';
      t.life = 0; t.maxLife = 0.085;
      t.width = 1;
    },
  );
}

export function createCasingPool(capacity: number): ObjectPool<PooledCasing> {
  return createObjectPool<PooledCasing>(
    capacity,
    () => ({ x: 0, y: -120, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, rvx: 12, rvy: 10, rvz: 0, life: 0 }),
    (c) => {
      c.x = 0; c.y = -120; c.z = 0;
      c.vx = 0; c.vy = 0; c.vz = 0;
      c.rx = 0; c.ry = 0; c.rz = 0;
      c.rvx = 12; c.rvy = 10; c.rvz = 0;
      c.life = 0;
    },
  );
}

export function createDecalPool(capacity: number): ObjectPool<PooledDecal> {
  return createObjectPool<PooledDecal>(
    capacity,
    () => ({ x: 0, y: 0.22, z: 0, radius: 2, alpha: 0.8, life: 0, maxLife: 45, rotY: 0, kind: 'scorch', color: DECAL_COLOR_BY_KIND.scorch }),
    (d) => {
      d.x = 0; d.y = 0.22; d.z = 0;
      d.radius = 2; d.alpha = 0.8;
      d.life = 0; d.maxLife = 45;
      d.rotY = 0; d.kind = 'scorch';
      d.color = DECAL_COLOR_BY_KIND.scorch;
    },
  );
}

export function createProjectilePool(capacity: number): ObjectPool<PooledProjectile> {
  return createObjectPool<PooledProjectile>(
    capacity,
    () => ({
      x: 0, y: -120, z: 0, vx: 0, vy: 0, vz: 0,
      color: '#f43f5e', dmg: 10, life: 0, radius: 0.25,
      owner: 'enemy', elem: 'Kinetic',
      bouncing: false, bouncesLeft: 0, piercing: false, homing: false,
      targetId: null, kind: 'bolt',
      stuckEnemyId: null, stuckOffX: 0, stuckOffY: 0, stuckOffZ: 0,
    }),
    (p) => {
      p.x = 0; p.y = -120; p.z = 0;
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.color = '#f43f5e'; p.dmg = 10;
      p.life = 0; p.radius = 0.25;
      p.owner = 'enemy'; p.elem = 'Kinetic';
      p.bouncing = false; p.bouncesLeft = 0;
      p.piercing = false; p.homing = false;
      p.targetId = null; p.kind = 'bolt';
      p.stuckEnemyId = null;
      p.stuckOffX = 0; p.stuckOffY = 0; p.stuckOffZ = 0;
    },
  );
}

export interface VfxPoolBundle {
  tier: PerfTier;
  particles: ObjectPool<PooledParticle>;
  tracers: ObjectPool<PooledTracer>;
  casings: ObjectPool<PooledCasing>;
  decals: ObjectPool<PooledDecal>;
  enemyBolts: ObjectPool<PooledProjectile>;
  projectiles: ObjectPool<PooledProjectile>;
}

export interface VfxPoolStatsSummary {
  particles: PoolStats;
  tracers: PoolStats;
  casings: PoolStats;
  decals: PoolStats;
  enemyBolts: PoolStats;
  projectiles: PoolStats;
  totalActive: number;
  totalReuseHits: number;
  totalPeakActive: number;
}

function emptyPoolStats(): PoolStats {
  return { capacity: 0, active: 0, reuseHits: 0, peakActive: 0 };
}

export function createEmptyVfxPoolStatsSummary(): VfxPoolStatsSummary {
  return {
    particles: emptyPoolStats(),
    tracers: emptyPoolStats(),
    casings: emptyPoolStats(),
    decals: emptyPoolStats(),
    enemyBolts: emptyPoolStats(),
    projectiles: emptyPoolStats(),
    totalActive: 0,
    totalReuseHits: 0,
    totalPeakActive: 0,
  };
}

/** Build a complete set of pools bounded by both `perfBudget.ts` and fixed GPU buffer limits. */
export function createVfxPoolBundle(tier: PerfTier = 'balanced'): VfxPoolBundle {
  const budget = getPerfBudget(tier);
  return {
    tier,
    particles: createParticlePool(Math.min(budget.maxParticles, VFX_GPU_LIMITS.particles)),
    tracers: createTracerPool(VFX_GPU_LIMITS.tracers),
    casings: createCasingPool(VFX_GPU_LIMITS.casings),
    decals: createDecalPool(Math.min(budget.maxScorchDecals, VFX_GPU_LIMITS.decals)),
    enemyBolts: createProjectilePool(VFX_GPU_LIMITS.enemyBolts),
    projectiles: createProjectilePool(VFX_GPU_LIMITS.projectiles),
  };
}

/** Clear every pool in the bundle on sector/Citadel transitions or raid restarts. */
export function clearVfxPoolBundle(bundle: VfxPoolBundle, resetStats = false): void {
  bundle.particles.clear(resetStats);
  bundle.tracers.clear(resetStats);
  bundle.casings.clear(resetStats);
  bundle.decals.clear(resetStats);
  bundle.enemyBolts.clear(resetStats);
  bundle.projectiles.clear(resetStats);
}

/** Populate an existing stats summary in place with zero heap allocation. */
export function writeVfxPoolStatsSummary(bundle: VfxPoolBundle, out: VfxPoolStatsSummary): void {
  bundle.particles.writeStats(out.particles);
  bundle.tracers.writeStats(out.tracers);
  bundle.casings.writeStats(out.casings);
  bundle.decals.writeStats(out.decals);
  bundle.enemyBolts.writeStats(out.enemyBolts);
  bundle.projectiles.writeStats(out.projectiles);

  out.totalActive =
    out.particles.active +
    out.tracers.active +
    out.casings.active +
    out.decals.active +
    out.enemyBolts.active +
    out.projectiles.active;
  out.totalReuseHits =
    out.particles.reuseHits +
    out.tracers.reuseHits +
    out.casings.reuseHits +
    out.decals.reuseHits +
    out.enemyBolts.reuseHits +
    out.projectiles.reuseHits;
  out.totalPeakActive =
    out.particles.peakActive +
    out.tracers.peakActive +
    out.casings.peakActive +
    out.decals.peakActive +
    out.enemyBolts.peakActive +
    out.projectiles.peakActive;
}

/**
 * Deterministic self-test verifying ring-buffer wraparound (acquiring > capacity overwrites
 * oldest without throwing or leaking), exact active counts, release/clear reset, and reuseHits.
 */
export function runVfxPoolSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  interface Probe { id: number }
  const pool = createObjectPool<Probe>(
    4,
    () => ({ id: -1 }),
    (p) => { p.id = -1; },
  );

  // 1. Initial fill (4 slots, 0 reuseHits)
  const s0 = pool.acquire(); s0.item.id = 10;
  const s1 = pool.acquire(); s1.item.id = 20;
  const s2 = pool.acquire(); s2.item.id = 30;
  const s3 = pool.acquire(); s3.item.id = 40;
  let st = pool.getStats();
  assert(st.active === 4 && st.peakActive === 4 && st.reuseHits === 0, `Expected 4/4/0 after fill, got ${JSON.stringify(st)}`);

  // 2. Wraparound overwrite: 5th & 6th acquire overwrite oldest (s0 then s1)
  const s4 = pool.acquire(); s4.item.id = 50;
  const s5 = pool.acquire(); s5.item.id = 60;
  assert(s4.index === s0.index, `Expected wraparound to overwrite oldest slot ${s0.index}, got ${s4.index}`);
  assert(s5.index === s1.index, `Expected second wraparound to overwrite slot ${s1.index}, got ${s5.index}`);
  st = pool.getStats();
  assert(st.active === 4 && st.peakActive === 4 && st.reuseHits === 2, `Expected 4/4/2 after wraparound, got ${JSON.stringify(st)}`);

  const activeIds: number[] = [];
  pool.forEachActive((item) => activeIds.push(item.id));
  assert(
    activeIds.length === 4 &&
      activeIds.includes(30) &&
      activeIds.includes(40) &&
      activeIds.includes(50) &&
      activeIds.includes(60),
    `Unexpected active IDs after wraparound: ${activeIds.join(',')}`,
  );

  // 3. Explicit release + re-acquire reuses released slot & increments reuseHits
  pool.release(s2.index);
  st = pool.getStats();
  assert(st.active === 3, `Expected 3 active after release, got ${st.active}`);
  pool.release(s2.index); // double release must be safe no-op
  assert(pool.getStats().active === 3, 'Double release changed active count');

  const s6 = pool.acquire(); s6.item.id = 70;
  assert(s6.index === s2.index && pool.getStats().active === 4 && pool.getStats().reuseHits === 3, 'Expected released slot reused with reuseHits=3');

  // 4. Clear resets active count to 0 cleanly
  pool.clear();
  st = pool.getStats();
  assert(st.active === 0 && st.reuseHits === 3, `Expected active=0 and preserved reuseHits after clear(), got ${JSON.stringify(st)}`);

  pool.clear(true);
  st = pool.getStats();
  assert(st.active === 0 && st.reuseHits === 0 && st.peakActive === 0, `Expected full reset after clear(true), got ${JSON.stringify(st)}`);

  return { ok: errors.length === 0, errors };
}
