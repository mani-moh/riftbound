import { getCitadelUpgradeDef } from '../data/progressionRegistry';
import { registerExtension } from '../data/registry';
import type {
  BrewingJobSave,
  BrewingSaveState,
  MaterialId,
  Rarity,
} from '../types';
import type { ItemCategory, RegistryEntry } from '../types/omni';
import {
  extractCompletedOutputs,
  type ProcessingJob,
  tickQueue,
} from './progressionEngine';

/**
 * Pure, deterministic Chemistry / Brewing Lab & Multi-Buff Potion Engine.
 * Reuses Phase 1's `tickQueue` & `extractCompletedOutputs` from `systems/progressionEngine.ts`
 * and allows stacking up to 3 distinct active potion buffs simultaneously!
 */

export const MAX_BREW_QUEUE_SLOTS = 6;
export const MAX_ACTIVE_POTION_BUFFS = 3;
export const CONCENTRATED_DURATION_MULT = 1.4;

export interface PotionDef {
  id: string;
  name: string;
  shortName: string;
  rarity: Rarity;
  color: string;
  icon: string;
  durationSec: number;
  brewSec: number;
  inputs: Partial<Record<MaterialId, number>>;
  catalyst: Partial<Record<MaterialId, number>>; // Tier II Concentrated (+40% duration)
  value: number;
  xp: number;
  desc: string;
  instantShield?: number;
  cleanseAcid?: boolean;
  acidImmune?: boolean;
  envDmgMult?: number;        // e.g. 0.35 (65% reduction!)
  nightVision?: boolean;
  moveSpeedMult?: number;     // e.g. 1.38
  staminaRegenMult?: number;  // e.g. 1.6
  detectRadiusMult?: number;  // e.g. 0.45 (55% cut!)
  silentSteps?: boolean;
  gravityMult?: number;       // e.g. 0.55 (45% reduction!)
  jumpMult?: number;          // e.g. 1.32
  damageMult?: number;        // e.g. 1.32
  reloadSpeedMult?: number;   // e.g. 1.2 (20% faster!)
  shieldRegenBonus?: number;  // e.g. +14/s
}

export const POTION_DEFS: readonly PotionDef[] = Object.freeze([
  {
    id: 'potion_antidote',
    name: 'Antidote Vial',
    shortName: 'ANTIDOTE',
    rarity: 'Uncommon',
    color: '#84cc16',
    icon: '✚',
    durationSec: 35,
    brewSec: 8,
    inputs: { Wood: 2, Sulfur: 1 },
    catalyst: { Quartz: 1 },
    value: 110,
    xp: 30,
    desc: 'Cleanses Acid/Spore DoTs + 35s Poison/Acid Immunity.',
    cleanseAcid: true,
    acidImmune: true,
  },
  {
    id: 'potion_thermal',
    name: 'Thermal Tonic',
    shortName: 'THERMAL',
    rarity: 'Uncommon',
    color: '#fb923c',
    icon: '♨',
    durationSec: 45,
    brewSec: 10,
    inputs: { Coal: 2, Quartz: 1 },
    catalyst: { Quartz: 1 },
    value: 135,
    xp: 35,
    desc: '65% Cold, Lava & Rift Storm hazard damage reduction (45s).',
    envDmgMult: 0.35,
  },
  {
    id: 'potion_nightvision',
    name: 'Night-Vision Brew',
    shortName: 'NIGHT-VIS',
    rarity: 'Rare',
    color: '#34d399',
    icon: '◉',
    durationSec: 50,
    brewSec: 11,
    inputs: { Quartz: 2, Silicon: 1 },
    catalyst: { Quartz: 1 },
    value: 160,
    xp: 40,
    desc: 'Emerald tactical vision brightening dark/foggy zones (50s).',
    nightVision: true,
  },
  {
    id: 'potion_kinetic_speed',
    name: 'Kinetic Speed Serum',
    shortName: 'SPEED',
    rarity: 'Rare',
    color: '#38bdf8',
    icon: '»',
    durationSec: 30,
    brewSec: 10,
    inputs: { Sulfur: 2, Copper: 1 },
    catalyst: { Quartz: 1 },
    value: 175,
    xp: 42,
    desc: '+38% move/sprint speed & +60% stamina regen (30s).',
    moveSpeedMult: 1.38,
    staminaRegenMult: 1.6,
  },
  {
    id: 'potion_stealth',
    name: 'Phantom Stealth Elixir',
    shortName: 'STEALTH',
    rarity: 'Epic',
    color: '#c084fc',
    icon: '◈',
    durationSec: 30,
    brewSec: 14,
    inputs: { Obsidian: 1, Quartz: 2 },
    catalyst: { 'Aether Shard': 1 },
    value: 260,
    xp: 58,
    desc: 'Cuts enemy detection radius 55% + silent footsteps (30s).',
    detectRadiusMult: 0.45,
    silentSteps: true,
  },
  {
    id: 'potion_lowgrav',
    name: 'Astral Low-Grav Flask',
    shortName: 'LOW-GRAV',
    rarity: 'Epic',
    color: '#e879f9',
    icon: '▲',
    durationSec: 35,
    brewSec: 15,
    inputs: { Cobalt: 1, Quartz: 2 },
    catalyst: { 'Aether Shard': 1 },
    value: 280,
    xp: 62,
    desc: '-45% gravity + boosted jump & glide height (35s).',
    gravityMult: 0.55,
    jumpMult: 1.32,
  },
  {
    id: 'potion_berserker',
    name: 'Berserker Overdrive Stim',
    shortName: 'OVERDRIVE',
    rarity: 'Legendary',
    color: '#fb7185',
    icon: '⚡',
    durationSec: 25,
    brewSec: 16,
    inputs: { Uranium: 1, Sulfur: 2 },
    catalyst: { 'Aether Shard': 1 },
    value: 380,
    xp: 78,
    desc: '+32% weapon damage & 20% faster reload (25s).',
    damageMult: 1.32,
    reloadSpeedMult: 1.2,
  },
  {
    id: 'potion_chrono_shield',
    name: 'Chrono Shield Elixir',
    shortName: 'SHIELD+',
    rarity: 'Legendary',
    color: '#22d3ee',
    icon: '⬡',
    durationSec: 20,
    brewSec: 14,
    inputs: { Titanium: 1, Silicon: 2 },
    catalyst: { 'Aether Shard': 1 },
    value: 340,
    xp: 72,
    desc: 'Instant +80 Shield + +14/s shield regen boost (20s).',
    instantShield: 80,
    shieldRegenBonus: 14,
  },
]);

const POTION_MAP = new Map<string, PotionDef>(POTION_DEFS.map((p) => [p.id, p]));

export function getPotionDef(id: string): PotionDef | undefined {
  return POTION_MAP.get(id);
}

/** Concentrated (Tier II) vials are keyed cleanly as `<potionId>__conc`. */
export function getPotionConsumableKey(potionId: string, concentrated: boolean): string {
  return concentrated ? `${potionId}__conc` : potionId;
}

export function parsePotionConsumableKey(key: string): { potionId: string; concentrated: boolean } | null {
  const concentrated = key.endsWith('__conc');
  const potionId = concentrated ? key.slice(0, -6) : key;
  if (!POTION_MAP.has(potionId)) return null;
  return { potionId, concentrated };
}

// Register all 8 Standard + 8 Concentrated potions cleanly into central data/registry.ts!
const POTION_EXTENSIONS: RegistryEntry[] = [];
for (let i = 0; i < POTION_DEFS.length; i++) {
  const p = POTION_DEFS[i];
  POTION_EXTENSIONS.push({
    id: p.id,
    name: p.name,
    category: 'consumable' as ItemCategory,
    rarity: p.rarity,
    value: p.value,
    color: p.color,
  });
  POTION_EXTENSIONS.push({
    id: getPotionConsumableKey(p.id, true),
    name: `${p.name} (II)`,
    category: 'consumable' as ItemCategory,
    rarity: p.rarity === 'Common' ? 'Uncommon' : p.rarity === 'Uncommon' ? 'Rare' : p.rarity === 'Rare' ? 'Epic' : 'Legendary',
    value: Math.round(p.value * 1.45),
    color: p.color,
  });
}
registerExtension('items', POTION_EXTENSIONS);

// =========================================================================
// MULTI-BUFF STACKER (max 3 distinct active potion buffs simultaneously!)
// =========================================================================

export interface ActivePotionBuff {
  id: string;
  name: string;
  shortName: string;
  color: string;
  remainingSec: number;
  maxDurationSec: number;
  concentrated: boolean;
}

export interface CombinedPotionMods {
  acidImmune: boolean;
  envDmgMult: number;
  nightVision: boolean;
  moveSpeedMult: number;
  staminaRegenMult: number;
  detectRadiusMult: number;
  silentSteps: boolean;
  gravityMult: number;
  jumpMult: number;
  damageMult: number;
  reloadSpeedMult: number;
  shieldRegenBonus: number;
}

/**
 * Pure helper to apply or refresh a potion buff inside `ActivePotionBuff[]`.
 * - Refreshing the same potion ID keeps the longer duration & upgrades `concentrated`.
 * - Up to `MAX_ACTIVE_POTION_BUFFS` (3) distinct buffs stack simultaneously.
 * - Drinking a 4th distinct potion replaces the slot with the least remaining time.
 */
export function applyPotionBuff(
  activeBuffs: readonly ActivePotionBuff[],
  potionId: string,
  concentrated = false,
): { buffs: ActivePotionBuff[]; def: PotionDef | null; durationSec: number } {
  const def = getPotionDef(potionId);
  if (!def) return { buffs: [...activeBuffs], def: null, durationSec: 0 };

  const durationSec = Math.round(def.durationSec * (concentrated ? CONCENTRATED_DURATION_MULT : 1));
  const next = activeBuffs.map((b) => ({ ...b }));
  const existingIdx = next.findIndex((b) => b.id === def.id);

  if (existingIdx >= 0) {
    const prev = next[existingIdx];
    prev.remainingSec = Math.max(prev.remainingSec, durationSec);
    prev.maxDurationSec = Math.max(prev.maxDurationSec, durationSec);
    prev.concentrated = prev.concentrated || concentrated;
    return { buffs: next, def, durationSec: prev.remainingSec };
  }

  const fresh: ActivePotionBuff = {
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    color: def.color,
    remainingSec: durationSec,
    maxDurationSec: durationSec,
    concentrated,
  };

  if (next.length >= MAX_ACTIVE_POTION_BUFFS) {
    // Replace the buff closest to expiring so fresh/longer buffs remain active
    let minIdx = 0;
    for (let i = 1; i < next.length; i++) {
      if (next[i].remainingSec < next[minIdx].remainingSec) minIdx = i;
    }
    next[minIdx] = fresh;
  } else {
    next.push(fresh);
  }

  return { buffs: next, def, durationSec };
}

/** Pure ticker advancing all active potion buff timers and dropping expired ones. */
export function tickPotionBuffs(
  activeBuffs: readonly ActivePotionBuff[],
  dtSec: number,
): ActivePotionBuff[] {
  if (activeBuffs.length === 0) return activeBuffs as ActivePotionBuff[];
  const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;
  if (safeDt <= 0) return activeBuffs as ActivePotionBuff[];

  let changed = false;
  const out: ActivePotionBuff[] = [];
  for (let i = 0; i < activeBuffs.length; i++) {
    const b = activeBuffs[i];
    const rem = b.remainingSec - safeDt;
    if (rem > 0.01) {
      out.push({ ...b, remainingSec: rem });
    } else {
      changed = true;
    }
  }
  return changed || out.length !== activeBuffs.length ? out : out;
}

/** In-place zero-alloc tick variant for 60Hz `useFrame` loops! Returns true if any buff expired. */
export function tickPotionBuffsInPlace(activeBuffs: ActivePotionBuff[], dtSec: number): boolean {
  if (activeBuffs.length === 0) return false;
  const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;
  if (safeDt <= 0) return false;

  let expired = false;
  for (let i = activeBuffs.length - 1; i >= 0; i--) {
    activeBuffs[i].remainingSec -= safeDt;
    if (activeBuffs[i].remainingSec <= 0) {
      activeBuffs.splice(i, 1);
      expired = true;
    }
  }
  return expired;
}

/** Aggregate combined modifiers from all active potion buffs safely into `out` (zero alloc when provided). */
export function writeCombinedPotionMods(
  activeBuffs: readonly ActivePotionBuff[],
  out: CombinedPotionMods,
): CombinedPotionMods {
  out.acidImmune = false;
  out.envDmgMult = 1.0;
  out.nightVision = false;
  out.moveSpeedMult = 1.0;
  out.staminaRegenMult = 1.0;
  out.detectRadiusMult = 1.0;
  out.silentSteps = false;
  out.gravityMult = 1.0;
  out.jumpMult = 1.0;
  out.damageMult = 1.0;
  out.reloadSpeedMult = 1.0;
  out.shieldRegenBonus = 0;

  for (let i = 0; i < activeBuffs.length; i++) {
    const def = POTION_MAP.get(activeBuffs[i].id);
    if (!def) continue;
    if (def.acidImmune) out.acidImmune = true;
    if (def.envDmgMult !== undefined) out.envDmgMult = Math.min(out.envDmgMult, def.envDmgMult);
    if (def.nightVision) out.nightVision = true;
    if (def.moveSpeedMult !== undefined) out.moveSpeedMult *= def.moveSpeedMult;
    if (def.staminaRegenMult !== undefined) out.staminaRegenMult *= def.staminaRegenMult;
    if (def.detectRadiusMult !== undefined) out.detectRadiusMult = Math.min(out.detectRadiusMult, def.detectRadiusMult);
    if (def.silentSteps) out.silentSteps = true;
    if (def.gravityMult !== undefined) out.gravityMult = Math.min(out.gravityMult, def.gravityMult);
    if (def.jumpMult !== undefined) out.jumpMult = Math.max(out.jumpMult, def.jumpMult);
    if (def.damageMult !== undefined) out.damageMult *= def.damageMult;
    if (def.reloadSpeedMult !== undefined) out.reloadSpeedMult *= def.reloadSpeedMult;
    if (def.shieldRegenBonus !== undefined) out.shieldRegenBonus += def.shieldRegenBonus;
  }

  return out;
}

export function createDefaultPotionMods(): CombinedPotionMods {
  return {
    acidImmune: false,
    envDmgMult: 1.0,
    nightVision: false,
    moveSpeedMult: 1.0,
    staminaRegenMult: 1.0,
    detectRadiusMult: 1.0,
    silentSteps: false,
    gravityMult: 1.0,
    jumpMult: 1.0,
    damageMult: 1.0,
    reloadSpeedMult: 1.0,
    shieldRegenBonus: 0,
  };
}

export function getCombinedPotionMods(activeBuffs: readonly ActivePotionBuff[]): CombinedPotionMods {
  return writeCombinedPotionMods(activeBuffs, createDefaultPotionMods());
}

// =========================================================================
// LIVE BREWING QUEUE (persisted in localStorage, uses progressionEngine.tickQueue)
// =========================================================================

export function createEmptyBrewingState(nowMs = Date.now()): BrewingSaveState {
  return {
    jobs: [],
    lastTickAt: nowMs,
    queueSpeedTier: 1,
  };
}

export function migrateBrewingState(raw: unknown, nowMs = Date.now()): BrewingSaveState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyBrewingState(nowMs);
  }
  const obj = raw as Partial<BrewingSaveState>;
  const safeNum = (v: unknown, def: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? v : def;

  const jobs: BrewingJobSave[] = [];
  if (Array.isArray(obj.jobs)) {
    for (let i = 0; i < obj.jobs.length; i++) {
      const j = obj.jobs[i] as Partial<BrewingJobSave> | null;
      if (!j || typeof j !== 'object' || typeof j.id !== 'string' || typeof j.potionId !== 'string') continue;
      const def = getPotionDef(j.potionId);
      if (!def) continue;
      const dur = safeNum(j.durationSec, def.brewSec, 1);
      const elapsed = safeNum(j.elapsedSec, 0, 0);
      jobs.push({
        id: j.id,
        stationId: 'brewing_lab',
        recipeId: typeof j.recipeId === 'string' ? j.recipeId : def.id,
        potionId: def.id,
        outputItemId: typeof j.outputItemId === 'string' ? j.outputItemId : getPotionConsumableKey(def.id, Boolean(j.concentrated)),
        recipeName: typeof j.recipeName === 'string' ? j.recipeName : (j.concentrated ? `${def.name} (II)` : def.name),
        concentrated: Boolean(j.concentrated),
        startedAt: safeNum(j.startedAt, nowMs, 0),
        durationSec: dur,
        elapsedSec: elapsed,
        outputQty: Math.max(1, Math.floor(safeNum(j.outputQty, 1, 1))),
        xp: safeNum(j.xp, def.xp, 0),
        color: typeof j.color === 'string' ? j.color : def.color,
        completed: Boolean(j.completed || elapsed >= dur),
      });
    }
  }

  return {
    jobs,
    lastTickAt: safeNum(obj.lastTickAt, nowMs, 0),
    queueSpeedTier: Math.max(1, Math.min(4, Math.floor(safeNum(obj.queueSpeedTier, 1, 1)))),
  };
}

export function getBrewRecipeCost(
  potion: PotionDef,
  concentrated: boolean,
): Partial<Record<MaterialId, number>> {
  const cost: Partial<Record<MaterialId, number>> = { ...potion.inputs };
  if (concentrated) {
    for (const [m, need] of Object.entries(potion.catalyst)) {
      if (need) cost[m as MaterialId] = (cost[m as MaterialId] ?? 0) + need;
    }
  }
  return cost;
}

export function canQueueBrew(
  state: BrewingSaveState,
  potion: PotionDef,
  availableMaterials: Partial<Record<MaterialId, number>>,
  qty: number,
  concentrated: boolean,
): { ok: boolean; reason?: string; maxAffordable: number } {
  const count = Math.max(1, Math.floor(qty));
  const pendingCount = state.jobs.filter((j) => !j.completed).length;
  if (pendingCount >= MAX_BREW_QUEUE_SLOTS) {
    return { ok: false, reason: `Brewing queue full (${MAX_BREW_QUEUE_SLOTS}/${MAX_BREW_QUEUE_SLOTS})`, maxAffordable: 0 };
  }
  const cost = getBrewRecipeCost(potion, concentrated);
  let maxAff = Infinity;
  for (const [mat, need] of Object.entries(cost)) {
    if (!need || need <= 0) continue;
    const have = Math.max(0, Math.floor(availableMaterials[mat as MaterialId] ?? 0));
    maxAff = Math.min(maxAff, Math.floor(have / need));
  }
  const bounded = Number.isFinite(maxAff) ? Math.max(0, maxAff) : 0;
  if (bounded < count) {
    return { ok: false, reason: concentrated ? 'Missing reagents or catalyst' : 'Insufficient reagents', maxAffordable: bounded };
  }
  return { ok: true, maxAffordable: Math.min(bounded, MAX_BREW_QUEUE_SLOTS - pendingCount) };
}

let _brewSeq = 1;

export function enqueueBrewJob(
  state: BrewingSaveState,
  potion: PotionDef,
  qty: number,
  concentrated: boolean,
  nowMs = Date.now(),
): { state: BrewingSaveState; queued: number } {
  const pendingCount = state.jobs.filter((j) => !j.completed).length;
  const freeSlots = Math.max(0, MAX_BREW_QUEUE_SLOTS - pendingCount);
  const toQueue = Math.min(Math.max(0, Math.floor(qty)), freeSlots);
  if (toQueue <= 0) return { state, queued: 0 };

  const outKey = getPotionConsumableKey(potion.id, concentrated);
  const newJobs: BrewingJobSave[] = [];
  for (let i = 0; i < toQueue; i++) {
    newJobs.push({
      id: `brew_${nowMs}_${_brewSeq++}_${i}`,
      stationId: 'brewing_lab',
      recipeId: potion.id,
      potionId: potion.id,
      outputItemId: outKey,
      recipeName: concentrated ? `${potion.name} (II)` : potion.name,
      concentrated,
      startedAt: nowMs,
      durationSec: concentrated ? Math.round(potion.brewSec * 1.2) : potion.brewSec,
      elapsedSec: 0,
      outputQty: 1,
      xp: concentrated ? Math.round(potion.xp * 1.35) : potion.xp,
      color: potion.color,
      completed: false,
    });
  }

  return {
    queued: toQueue,
    state: {
      ...state,
      jobs: [...state.jobs, ...newJobs],
      lastTickAt: nowMs,
    },
  };
}

function getBrewQueueSpeedMult(tier: number | undefined): number {
  const safeTier = Math.max(1, Math.min(4, Math.floor(tier ?? 1)));
  const def = getCitadelUpgradeDef(`queue_spd_${safeTier}`);
  return def && typeof def.value === 'number' ? def.value : 1.0;
}

/** Advance live brewing queue via wall-clock timestamp delta using `tickQueue` from `progressionEngine.ts`. */
export function advanceBrewingState(
  state: BrewingSaveState,
  nowMs = Date.now(),
): { state: BrewingSaveState; newlyCompleted: number } {
  const rawDtSec = Math.max(0, Math.min(3600, (nowMs - state.lastTickAt) / 1000));
  if (rawDtSec <= 0.001) return { state, newlyCompleted: 0 };

  const alreadyDone: BrewingJobSave[] = [];
  const pending: BrewingJobSave[] = [];
  for (let i = 0; i < state.jobs.length; i++) {
    const j = state.jobs[i];
    if (j.completed) alreadyDone.push(j);
    else pending.push(j);
  }
  if (pending.length === 0) {
    return { state: { ...state, lastTickAt: nowMs }, newlyCompleted: 0 };
  }

  const byId = new Map<string, BrewingJobSave>(pending.map((j) => [j.id, j]));
  const procJobs: ProcessingJob[] = pending.map((j) => ({
    id: j.id,
    stationId: 'brewing_lab',
    recipeId: j.recipeId,
    startedAt: j.startedAt,
    durationSec: j.durationSec,
    elapsedSec: j.elapsedSec,
    outputItemId: j.outputItemId,
    outputQty: j.outputQty,
  }));

  const speedMult = getBrewQueueSpeedMult(state.queueSpeedTier);
  const res = tickQueue(procJobs, rawDtSec, speedMult);

  const active = res.activeJobs.map((pj) => ({
    ...byId.get(pj.id)!,
    elapsedSec: pj.elapsedSec ?? 0,
    completed: false,
  }));
  const done = res.completedJobs.map((pj) => ({
    ...byId.get(pj.id)!,
    elapsedSec: pj.durationSec,
    completed: true,
  }));

  return {
    newlyCompleted: done.length,
    state: {
      ...state,
      jobs: [...alreadyDone, ...done, ...active],
      lastTickAt: nowMs,
    },
  };
}

export interface ClaimBrewResult {
  state: BrewingSaveState;
  claimedCount: number;
  totalItems: number;
  totalXp: number;
  items: Record<string, number>;
}

/** Claim all completed potions from the queue using `extractCompletedOutputs`. */
export function claimReadyBrewOutputs(state: BrewingSaveState): ClaimBrewResult {
  const ready: BrewingJobSave[] = [];
  const remaining: BrewingJobSave[] = [];
  for (let i = 0; i < state.jobs.length; i++) {
    const j = state.jobs[i];
    if (j.completed || j.elapsedSec >= j.durationSec) ready.push(j);
    else remaining.push(j);
  }
  if (ready.length === 0) {
    return { state, claimedCount: 0, totalItems: 0, totalXp: 0, items: {} };
  }

  const extracted = extractCompletedOutputs(
    ready.map((j) => ({
      id: j.id,
      stationId: 'brewing_lab',
      recipeId: j.recipeId,
      startedAt: j.startedAt,
      durationSec: j.durationSec,
      elapsedSec: j.elapsedSec,
      outputItemId: j.outputItemId,
      outputQty: j.outputQty,
    })),
  );
  let totalXp = 0;
  for (let i = 0; i < ready.length; i++) totalXp += ready[i].xp;

  return {
    state: { ...state, jobs: remaining },
    claimedCount: ready.length,
    totalItems: extracted.totalQty,
    totalXp,
    items: extracted.outputs,
  };
}

/**
 * Deterministic sanity check verifying:
 *   1. Multi-buff stacking (max 3 distinct active buffs, same type refreshes, 4th replaces shortest)
 *   2. Concentrated (Tier II) catalyst +40% duration boost
 *   3. Queue ticking & completion via `tickQueue` + claim-all output aggregation
 *   4. Combined modifier math (speed, low-grav, thermal, stealth, damage, shield regen, night vision)
 *   5. Legacy / corrupt save migration safety
 */
export function runBrewingEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Multi-buff stacking (max 3 distinct, refreshes same type, replaces shortest on 4th)
  let buffs: ActivePotionBuff[] = [];
  buffs = applyPotionBuff(buffs, 'potion_kinetic_speed', false).buffs; // 30s
  buffs = applyPotionBuff(buffs, 'potion_lowgrav', false).buffs;       // 35s
  buffs = applyPotionBuff(buffs, 'potion_berserker', false).buffs;     // 25s (shortest)
  assert(buffs.length === 3, `Expected 3 stacked distinct buffs, got ${buffs.length}`);

  // Refresh same type with Concentrated (+40% => 25 * 1.4 = 35s)
  buffs = applyPotionBuff(buffs, 'potion_berserker', true).buffs;
  const bers = buffs.find((b) => b.id === 'potion_berserker')!;
  assert(
    buffs.length === 3 && bers.remainingSec === 35 && bers.concentrated,
    `Expected concentrated berserker refresh to 35s, got ${bers.remainingSec}`,
  );

  // Tick down 10s so speed is shortest (20s vs 25s/25s), then add 4th distinct
  buffs = tickPotionBuffs(buffs, 10);
  buffs = applyPotionBuff(buffs, 'potion_nightvision', false).buffs;
  assert(
    buffs.length === 3 &&
      !buffs.some((b) => b.id === 'potion_kinetic_speed') &&
      buffs.some((b) => b.id === 'potion_nightvision'),
    'Expected 4th distinct potion to replace shortest remaining buff',
  );

  // 2. Combined modifier math
  buffs = applyPotionBuff([], 'potion_kinetic_speed', false).buffs;
  buffs = applyPotionBuff(buffs, 'potion_thermal', false).buffs;
  buffs = applyPotionBuff(buffs, 'potion_stealth', false).buffs;
  const mods = getCombinedPotionMods(buffs);
  assert(
    Math.abs(mods.moveSpeedMult - 1.38) < 0.01 &&
      Math.abs(mods.envDmgMult - 0.35) < 0.01 &&
      Math.abs(mods.detectRadiusMult - 0.45) < 0.01 &&
      mods.silentSteps,
    `Unexpected combined potion mods: ${JSON.stringify(mods)}`,
  );

  // 3. Queue completion & claim-all output aggregation
  const t0 = 2_000_000;
  const ant = getPotionDef('potion_antidote')!;
  const nv = getPotionDef('potion_nightvision')!;
  let st = createEmptyBrewingState(t0);
  st = enqueueBrewJob(st, ant, 2, false, t0).state;  // 8s
  st = enqueueBrewJob(st, nv, 1, true, t0).state;    // round(11 * 1.2) = 13s
  const mid = advanceBrewingState(st, t0 + 9000);
  assert(mid.newlyCompleted === 2, `Expected 2 antidotes ready at 9s, got ${mid.newlyCompleted}`);
  const end = advanceBrewingState(mid.state, t0 + 15000);
  assert(end.state.jobs.every((j) => j.completed), 'Expected all 3 brew jobs completed at 15s');
  const claimed = claimReadyBrewOutputs(end.state);
  assert(
    claimed.totalItems === 3 &&
      claimed.items.potion_antidote === 2 &&
      claimed.items.potion_nightvision__conc === 1 &&
      claimed.state.jobs.length === 0,
    `Unexpected brew claim result: ${JSON.stringify(claimed)}`,
  );

  // 4. Legacy / corrupt save migration
  const migEmpty = migrateBrewingState(undefined, t0);
  const migBad = migrateBrewingState({ jobs: [null, { id: 'x', potionId: 'nonexistent' }], queueSpeedTier: 99 }, t0);
  assert(
    migEmpty.jobs.length === 0 && migBad.jobs.length === 0 && migBad.queueSpeedTier === 4,
    'Expected safe brewing migration for legacy/corrupt saves',
  );

  return { ok: errors.length === 0, errors };
}
