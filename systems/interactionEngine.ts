/**
 * Unified Interaction & World-Prompt Engine (zero per-frame heap allocations).
 *
 * Deterministic priority pipeline for every current and future interactable:
 *   1. Active Vehicle Exit (100) — ALWAYS wins when piloting a vehicle
 *   2. Critical Objectives (80) — Extraction Beacons, Locked Vaults, Airdrops
 *   3. Utility & Base Stations (60) — NPCs, Stations, Lockpicks, Switches, Crop Plots, Drop Pod
 *   4. World Interactables (40) — Crates, Lore, Campfires, Fishing Spots, Stash Terminals
 *   5. Vehicle Entry (20) — Boarding a parked vehicle when on foot
 */

export type InteractionKind =
  | 'vehicle_exit'
  | 'airdrop'
  | 'extract'
  | 'vault'
  | 'npc'
  | 'station'
  | 'lockpick'
  | 'switch'
  | 'crop_plot'
  | 'trophy_rack'
  | 'zipline'
  | 'drop_pod'
  | 'crate'
  | 'lore'
  | 'campfire'
  | 'fish_spot'
  | 'stash'
  | 'vehicle_entry'
  | 'jump_pad';

export interface InteractionCandidate {
  id: string;
  kind: InteractionKind;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  priority: number;
  cooldownLeft?: number;
  disabledReason?: string;
  keyHint?: string;
  locked?: boolean;
  meta?: unknown;
}

export const INTERACTION_PRIORITY = Object.freeze({
  VEHICLE_EXIT: 100,
  CRITICAL_OBJECTIVE: 80,
  UTILITY_STATION: 60,
  WORLD_INTERACTABLE: 40,
  VEHICLE_ENTRY: 20,
});

/** Default deterministic priority for any InteractionKind. */
export function getDefaultPriority(kind: InteractionKind): number {
  switch (kind) {
    case 'vehicle_exit':
      return INTERACTION_PRIORITY.VEHICLE_EXIT;
    case 'extract':
    case 'vault':
    case 'airdrop':
      return INTERACTION_PRIORITY.CRITICAL_OBJECTIVE;
    case 'npc':
    case 'station':
    case 'lockpick':
    case 'switch':
    case 'crop_plot':
    case 'trophy_rack':
    case 'zipline':
    case 'drop_pod':
      return INTERACTION_PRIORITY.UTILITY_STATION;
    case 'crate':
    case 'lore':
    case 'campfire':
    case 'fish_spot':
    case 'stash':
      return INTERACTION_PRIORITY.WORLD_INTERACTABLE;
    case 'vehicle_entry':
    case 'jump_pad':
    default:
      return INTERACTION_PRIORITY.VEHICLE_ENTRY;
  }
}

/** Allocation-free cooldown store shared by campfires, fishing spots, stations, switches & lockpicks. */
export interface InteractionCooldownStore {
  getCooldown: (id: string) => number;
  setCooldown: (id: string, sec: number) => void;
  tickCooldowns: (dt: number) => void;
  clearCooldowns: () => void;
  getActiveCount: () => number;
}

export function createCooldownStore(): InteractionCooldownStore {
  const map = new Map<string, number>();
  const expiredKeys: string[] = [];

  return {
    getCooldown(id: string): number {
      return map.get(id) ?? 0;
    },

    setCooldown(id: string, sec: number): void {
      if (!id) return;
      if (!Number.isFinite(sec) || sec <= 0) {
        map.delete(id);
      } else {
        map.set(id, sec);
      }
    },

    tickCooldowns(dt: number): void {
      if (map.size === 0 || !Number.isFinite(dt) || dt <= 0) return;
      expiredKeys.length = 0;
      map.forEach((left, key) => {
        const next = left - dt;
        if (next <= 0) expiredKeys.push(key);
        else map.set(key, next);
      });
      for (let i = 0; i < expiredKeys.length; i++) {
        map.delete(expiredKeys[i]);
      }
    },

    clearCooldowns(): void {
      map.clear();
      expiredKeys.length = 0;
    },

    getActiveCount(): number {
      return map.size;
    },
  };
}

/** Module-level default cooldown store for convenience callers. */
export const defaultCooldownStore = createCooldownStore();
export const getCooldown = (id: string): number => defaultCooldownStore.getCooldown(id);
export const setCooldown = (id: string, sec: number): void => defaultCooldownStore.setCooldown(id, sec);
export const tickCooldowns = (dt: number): void => defaultCooldownStore.tickCooldowns(dt);
export const clearCooldowns = (): void => defaultCooldownStore.clearCooldowns();

/**
 * Reusable candidate buffer pool so `useFrame` updates never allocate new arrays or objects.
 */
export interface CandidateListPool {
  readonly items: InteractionCandidate[];
  reset: () => void;
  push: (
    id: string,
    kind: InteractionKind,
    label: string,
    x: number,
    y: number,
    z: number,
    radius: number,
    priority?: number,
    cooldownLeft?: number,
    disabledReason?: string,
    locked?: boolean,
    meta?: unknown,
    keyHint?: string,
  ) => InteractionCandidate;
  getCount: () => number;
}

export function createCandidateListPool(initialCapacity = 48): CandidateListPool {
  const backing: InteractionCandidate[] = [];
  const activeSlice: InteractionCandidate[] = [];
  let cursor = 0;

  const ensureSlot = (idx: number): InteractionCandidate => {
    let slot = backing[idx];
    if (!slot) {
      slot = {
        id: '',
        kind: 'crate',
        label: '',
        x: 0,
        y: 0,
        z: 0,
        radius: 4.5,
        priority: INTERACTION_PRIORITY.WORLD_INTERACTABLE,
        cooldownLeft: 0,
        disabledReason: undefined,
        keyHint: 'E',
        locked: false,
        meta: undefined,
      };
      backing[idx] = slot;
    }
    return slot;
  };

  for (let i = 0; i < initialCapacity; i++) ensureSlot(i);

  return {
    items: activeSlice,
    reset(): void {
      cursor = 0;
      activeSlice.length = 0;
    },
    push(
      id,
      kind,
      label,
      x,
      y,
      z,
      radius,
      priority,
      cooldownLeft = 0,
      disabledReason,
      locked = false,
      meta,
      keyHint = 'E',
    ): InteractionCandidate {
      const slot = ensureSlot(cursor++);
      slot.id = id;
      slot.kind = kind;
      slot.label = label;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.radius = radius;
      slot.priority = priority ?? getDefaultPriority(kind);
      slot.cooldownLeft = cooldownLeft;
      slot.disabledReason = disabledReason;
      slot.locked = locked;
      slot.meta = meta;
      slot.keyHint = keyHint;
      activeSlice.push(slot);
      return slot;
    },
    getCount(): number {
      return cursor;
    },
  };
}

/**
 * Formats an interactable prompt cleanly with cooldown, disabled reason, or lock cue.
 */
export function formatCandidatePrompt(c: InteractionCandidate | null): string {
  if (!c) return '';
  const cd = c.cooldownLeft ?? 0;
  if (cd > 0) {
    return `${c.label} (${Math.ceil(cd)}s)`;
  }
  if (c.disabledReason) {
    return `${c.label} [${c.disabledReason}]`;
  }
  if (c.locked && c.kind !== 'vault') {
    return `${c.label} [LOCKED]`;
  }
  return c.label;
}

/**
 * Deterministic priority + forward-facing cone tie-breaking resolver.
 * - Zero heap allocations.
 * - When `inVehicle === true`, ONLY `vehicle_exit` candidates qualify so exit is never blocked.
 * - Among equal-priority in-range candidates, prefers targets closest to the player's look vector,
 *   then nearest distance.
 */
export function resolveBestCandidate(
  candidates: readonly InteractionCandidate[],
  playerX: number,
  playerY: number,
  playerZ: number,
  lookDirX: number,
  lookDirZ: number,
  inVehicle: boolean,
): InteractionCandidate | null {
  if (!candidates || candidates.length === 0) return null;
  if (!Number.isFinite(playerX) || !Number.isFinite(playerY) || !Number.isFinite(playerZ)) {
    return null;
  }

  const lookLen = Math.hypot(lookDirX, lookDirZ);
  const lx = lookLen > 1e-4 ? lookDirX / lookLen : 0;
  const lz = lookLen > 1e-4 ? lookDirZ / lookLen : -1;

  let best: InteractionCandidate | null = null;
  let bestPriority = -Infinity;
  let bestScore = -Infinity;
  let bestDistSq = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;

    // While piloting a vehicle, exit strictly overrides every nearby crate/beacon/station.
    if (inVehicle) {
      if (c.kind !== 'vehicle_exit') continue;
      if (c.priority > bestPriority) {
        best = c;
        bestPriority = c.priority;
        bestScore = 10;
        bestDistSq = 0;
      }
      continue;
    }

    if (c.kind === 'vehicle_exit') continue;
    if (!Number.isFinite(c.x) || !Number.isFinite(c.z) || !Number.isFinite(c.radius)) continue;

    const dx = c.x - playerX;
    const dz = c.z - playerZ;
    const distSq = dx * dx + dz * dz;
    const maxR = c.radius > 0 ? c.radius : 0;
    if (distSq > maxR * maxR) continue;

    // Gentle forward-facing cone bonus (-1..+1 -> weighted against normalized proximity)
    let dot = 0;
    if (distSq > 1e-4) {
      const dist = Math.sqrt(distSq);
      dot = (dx * lx + dz * lz) / dist;
    } else {
      dot = 1;
    }
    const prox = maxR > 0 ? 1 - Math.sqrt(distSq) / maxR : 1;
    // Facing straight at a candidate outweighs slight proximity differences within the same priority tier.
    const tieScore = dot * 1.15 + prox * 0.65;

    if (
      best === null ||
      c.priority > bestPriority ||
      (c.priority === bestPriority &&
        (tieScore > bestScore + 1e-4 ||
          (Math.abs(tieScore - bestScore) <= 1e-4 && distSq < bestDistSq)))
    ) {
      best = c;
      bestPriority = c.priority;
      bestScore = tieScore;
      bestDistSq = distSq;
    }
  }

  return best;
}

/**
 * Deterministic self-test covering vehicle exit priority, facing-cone tie-breaking,
 * cooldown ticking/expiry/clear, disabled/locked label formatting, and empty-list safety.
 */
export function runInteractionEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Empty list & non-finite safety
  assert(resolveBestCandidate([], 0, 0, 0, 0, -1, false) === null, 'Empty candidate list must return null');
  assert(formatCandidatePrompt(null) === '', 'Null prompt must be empty string');

  // 2. Vehicle exit ALWAYS wins even when standing right on an extraction beacon
  const mixed: InteractionCandidate[] = [
    { id: 'ex_0', kind: 'extract', label: 'Fast Helipad', x: 0, y: 0, z: 0, radius: 5, priority: INTERACTION_PRIORITY.CRITICAL_OBJECTIVE },
    { id: 'crate_0', kind: 'crate', label: 'Supply Crate', x: 0, y: 0, z: -1, radius: 5, priority: INTERACTION_PRIORITY.WORLD_INTERACTABLE },
    { id: 'skiff_exit', kind: 'vehicle_exit', label: 'Exit Hover-Skiff', x: 0, y: 0, z: 0, radius: 1, priority: INTERACTION_PRIORITY.VEHICLE_EXIT },
  ];
  const drivingPick = resolveBestCandidate(mixed, 0, 0, 0, 0, -1, true);
  assert(drivingPick?.id === 'skiff_exit', `Expected vehicle_exit while driving, got ${drivingPick?.id}`);

  const onFootPick = resolveBestCandidate(mixed, 0, 0, 0, 0, -1, false);
  assert(onFootPick?.id === 'ex_0', `Expected extract beacon over crate on foot, got ${onFootPick?.id}`);

  // 3. Facing-cone tie-breaking: looking straight at crate next to slightly closer campfire picks crate
  const sameTier: InteractionCandidate[] = [
    { id: 'camp', kind: 'campfire', label: 'Campfire', x: 0, y: 0, z: 2.0, radius: 5, priority: INTERACTION_PRIORITY.WORLD_INTERACTABLE },
    { id: 'crate', kind: 'crate', label: 'Supply Crate', x: 0, y: 0, z: -2.8, radius: 5, priority: INTERACTION_PRIORITY.WORLD_INTERACTABLE },
  ];
  const lookingNorth = resolveBestCandidate(sameTier, 0, 0, 0, 0, -1, false);
  assert(lookingNorth?.id === 'crate', `Expected facing crate to beat behind campfire, got ${lookingNorth?.id}`);
  const lookingSouth = resolveBestCandidate(sameTier, 0, 0, 0, 0, 1, false);
  assert(lookingSouth?.id === 'camp', `Expected facing campfire to win, got ${lookingSouth?.id}`);

  // 4. Cooldown ticking, expiry & clear
  const cds = createCooldownStore();
  cds.setCooldown('fish_1', 5);
  assert(cds.getCooldown('fish_1') === 5 && cds.getActiveCount() === 1, 'Expected active cooldown 5s');
  cds.tickCooldowns(2.5);
  assert(Math.abs(cds.getCooldown('fish_1') - 2.5) < 1e-4, 'Expected 2.5s cooldown after tick');
  cds.tickCooldowns(3.0);
  assert(cds.getCooldown('fish_1') === 0 && cds.getActiveCount() === 0, 'Expected cooldown expired and removed');
  cds.setCooldown('camp_1', 10);
  cds.clearCooldowns();
  assert(cds.getActiveCount() === 0, 'Expected clearCooldowns() to reset store');

  // 5. Label formatting for cooldown, disabledReason & locked state
  assert(
    formatCandidatePrompt({ id: 'a', kind: 'campfire', label: 'Cook', x: 0, y: 0, z: 0, radius: 4, priority: 40, cooldownLeft: 4.2 }) === 'Cook (5s)',
    'Expected ceil seconds formatting on cooldown',
  );
  assert(
    formatCandidatePrompt({ id: 'b', kind: 'extract', label: 'Rift Portal', x: 0, y: 0, z: 0, radius: 4, priority: 80, disabledReason: 'Needs Core/Boss' }) === 'Rift Portal [Needs Core/Boss]',
    'Expected disabledReason formatting',
  );
  assert(
    formatCandidatePrompt({ id: 'c', kind: 'switch', label: 'Blast Gate', x: 0, y: 0, z: 0, radius: 4, priority: 60, locked: true }) === 'Blast Gate [LOCKED]',
    'Expected locked suffix for non-vault interactable',
  );

  return { ok: errors.length === 0, errors };
}
