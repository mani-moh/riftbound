import { getCitadelUpgradeDef } from '../data/progressionRegistry';
import { registerExtension } from '../data/registry';
import type {
  MaterialId,
  Rarity,
  SmeltingJobSave,
  SmeltingSaveState,
} from '../types';
import type { ItemCategory, RegistryEntry } from '../types/omni';
import {
  extractCompletedOutputs,
  type ProcessingJob,
  tickQueue,
} from './progressionEngine';

/**
 * Pure, deterministic Blast Furnace & Live Smelting Queue Engine.
 * Powered directly by Phase 1's `tickQueue` & `extractCompletedOutputs` in `systems/progressionEngine.ts`.
 * Supports 4 fuel tiers (Wood → Coal → Sulfur → Uranium/Rift Core high-temp),
 * 10 ore/alloy recipes, real-timestamp offline/in-raid catch-up, and Citadel Queue Speed scaling.
 */

export const MAX_SMELT_QUEUE_SLOTS = 8;

export interface FuelDef {
  id: MaterialId;
  tier: 1 | 2 | 3 | 4;
  name: string;
  burnSec: number;
  speedMult: number;
  highTemp: boolean;
  color: string;
}

export const FUEL_DEFS: readonly FuelDef[] = Object.freeze([
  { id: 'Wood', tier: 1, name: 'Timber Fuel', burnSec: 15, speedMult: 1.0, highTemp: false, color: '#9c6644' },
  { id: 'Coal', tier: 2, name: 'Coal Coke', burnSec: 35, speedMult: 1.25, highTemp: false, color: '#94a3b8' },
  { id: 'Sulfur', tier: 3, name: 'Sulfur Charge', burnSec: 45, speedMult: 1.55, highTemp: false, color: '#facc15' },
  { id: 'Uranium', tier: 4, name: 'Uranium Cell', burnSec: 90, speedMult: 2.25, highTemp: true, color: '#84cc16' },
  { id: 'Rift Core', tier: 4, name: 'Rift Core Fuel', burnSec: 90, speedMult: 2.25, highTemp: true, color: '#fb7185' },
]);

const FUEL_MAP = new Map<MaterialId, FuelDef>(FUEL_DEFS.map((f) => [f.id, f]));

export function getFuelDef(fuelId: MaterialId | null | undefined): FuelDef | undefined {
  if (!fuelId) return undefined;
  return FUEL_MAP.get(fuelId);
}

export interface SmeltRecipeDef {
  id: string;
  name: string;
  category: 'ore' | 'alloy';
  rarity: Rarity;
  inputs: Partial<Record<MaterialId, number>>;
  outputItemId: string;
  outputLabel: string;
  outputQty: number;
  outputKind: 'material' | 'ingot';
  /** Present when refining directly produces a base `MaterialId` stack. */
  materialId?: MaterialId;
  durationSec: number;
  requiresHighTemp?: boolean;
  value: number;
  xp: number;
  color: string;
  desc: string;
}

export const SMELT_RECIPES: readonly SmeltRecipeDef[] = Object.freeze([
  {
    id: 'smelt_copper_ingot',
    name: 'Copper Ingot',
    category: 'ore',
    rarity: 'Uncommon',
    inputs: { Copper: 1 },
    outputItemId: 'Copper',
    outputLabel: '+2 Copper',
    outputQty: 2,
    outputKind: 'material',
    materialId: 'Copper',
    durationSec: 6,
    value: 80,
    xp: 22,
    color: '#d97706',
    desc: 'Refined copper bar doubling usable conductor stock.',
  },
  {
    id: 'smelt_iron_bar',
    name: 'Forged Iron Bar',
    category: 'ore',
    rarity: 'Uncommon',
    inputs: { Iron: 1, Coal: 1 },
    outputItemId: 'Iron',
    outputLabel: '+2 Iron',
    outputQty: 2,
    outputKind: 'material',
    materialId: 'Iron',
    durationSec: 8,
    value: 110,
    xp: 28,
    color: '#cbd5e1',
    desc: 'Blast-forged iron bar with improved purity & yield.',
  },
  {
    id: 'smelt_steel_alloy',
    name: 'Tempered Steel Alloy',
    category: 'alloy',
    rarity: 'Rare',
    inputs: { Iron: 2, Silicon: 1, Coal: 1 },
    outputItemId: 'tempered_steel_alloy',
    outputLabel: 'Steel Alloy ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 12,
    value: 260,
    xp: 48,
    color: '#94a3b8',
    desc: 'High-tensile structural alloy for heavy armor & rigs.',
  },
  {
    id: 'smelt_gold_wire',
    name: 'Conductive Gold Wire',
    category: 'alloy',
    rarity: 'Rare',
    inputs: { Gold: 1, Copper: 1 },
    outputItemId: 'conductive_gold_wire',
    outputLabel: 'Gold Wire ×2',
    outputQty: 2,
    outputKind: 'ingot',
    durationSec: 10,
    value: 195,
    xp: 42,
    color: '#facc15',
    desc: 'Ultra-low resistance wiring for advanced optics & sensors.',
  },
  {
    id: 'smelt_silicon_wafer',
    name: 'Silicon Wafer',
    category: 'alloy',
    rarity: 'Rare',
    inputs: { Quartz: 1, Silicon: 1 },
    outputItemId: 'silicon_wafer',
    outputLabel: 'Silicon Wafer ×2',
    outputQty: 2,
    outputKind: 'ingot',
    durationSec: 11,
    value: 225,
    xp: 45,
    color: '#60a5fa',
    desc: 'Etched crystal substrate powering drones & cyberdecks.',
  },
  {
    id: 'smelt_obsidian_glass',
    name: 'Volcanic Obsidian Glass',
    category: 'alloy',
    rarity: 'Epic',
    inputs: { Obsidian: 1, Quartz: 1 },
    outputItemId: 'volcanic_obsidian_glass',
    outputLabel: 'Obsidian Glass ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 14,
    value: 320,
    xp: 60,
    color: '#a855f7',
    desc: 'Shatterproof thermal viewport lens fused in volcanic heat.',
  },
  {
    id: 'smelt_cobalt_ti_plate',
    name: 'Cobalt-Titanium Plate',
    category: 'alloy',
    rarity: 'Epic',
    inputs: { Cobalt: 1, Titanium: 1 },
    outputItemId: 'cobalt_titanium_plate',
    outputLabel: 'Co-Ti Plate ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 16,
    value: 390,
    xp: 72,
    color: '#38bdf8',
    desc: 'Aerospace-grade laminate plate for skiffs & mechs.',
  },
  {
    id: 'smelt_uranium_rod',
    name: 'Enriched Uranium Rod',
    category: 'alloy',
    rarity: 'Legendary',
    inputs: { Uranium: 1, Sulfur: 1 },
    outputItemId: 'enriched_uranium_rod',
    outputLabel: 'Uranium Rod ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 18,
    value: 460,
    xp: 86,
    color: '#84cc16',
    desc: 'Stabilized fission rod for reactor cores & plasma arms.',
  },
  {
    id: 'smelt_mithril_aether',
    name: 'Mithril-Aether Bar',
    category: 'alloy',
    rarity: 'Legendary',
    inputs: { Mithril: 1, 'Aether Shard': 1 },
    outputItemId: 'mithril_aether_bar',
    outputLabel: 'Mithril-Aether ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 22,
    value: 740,
    xp: 115,
    color: '#22d3ee',
    desc: 'Resonant star-forged ingot humming with void conductivity.',
  },
  {
    id: 'smelt_rift_ingot',
    name: 'Stabilized Rift Ingot',
    category: 'alloy',
    rarity: 'Rift-Mythic',
    inputs: { 'Rift Core': 1, Mithril: 1 },
    outputItemId: 'stabilized_rift_ingot',
    outputLabel: 'Rift Ingot ×1',
    outputQty: 1,
    outputKind: 'ingot',
    durationSec: 26,
    requiresHighTemp: true,
    value: 1280,
    xp: 180,
    color: '#fb7185',
    desc: 'Mythic singularity ingot — requires High-Temp Fuel (Uranium / Rift Core)!',
  },
]);

const SMELT_RECIPE_MAP = new Map<string, SmeltRecipeDef>(SMELT_RECIPES.map((r) => [r.id, r]));

export function getSmeltRecipe(id: string): SmeltRecipeDef | undefined {
  return SMELT_RECIPE_MAP.get(id);
}

// Register refined alloy outputs cleanly into central data/registry.ts!
const SMELTED_ITEM_EXTENSIONS: RegistryEntry[] = SMELT_RECIPES.filter((r) => r.outputKind === 'ingot').map((r) => ({
  id: r.outputItemId,
  name: r.name,
  category: 'material' as ItemCategory,
  rarity: r.rarity,
  value: r.value,
  color: r.color,
}));
registerExtension('items', SMELTED_ITEM_EXTENSIONS);

/** Create a clean empty smelting state safe for fresh saves and migrations. */
export function createEmptySmeltingState(nowMs = Date.now()): SmeltingSaveState {
  return {
    activeFuelId: null,
    fuelBurnLeftSec: 0,
    fuelMaxBurnSec: 0,
    fuelSpeedMult: 1.0,
    fuelHighTemp: false,
    jobs: [],
    lastTickAt: nowMs,
    queueSpeedTier: 1,
  };
}

/** Deterministically sanitize/migrate legacy or missing smelting save data. */
export function migrateSmeltingState(raw: unknown, nowMs = Date.now()): SmeltingSaveState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptySmeltingState(nowMs);
  }
  const obj = raw as Partial<SmeltingSaveState>;
  const safeNum = (v: unknown, def: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? v : def;

  const jobs: SmeltingJobSave[] = [];
  if (Array.isArray(obj.jobs)) {
    for (let i = 0; i < obj.jobs.length; i++) {
      const j = obj.jobs[i] as Partial<SmeltingJobSave> | null;
      if (!j || typeof j !== 'object' || typeof j.id !== 'string' || typeof j.outputItemId !== 'string') continue;
      jobs.push({
        id: j.id,
        stationId: 'blast_furnace',
        recipeId: typeof j.recipeId === 'string' ? j.recipeId : 'smelt_iron_bar',
        recipeName: typeof j.recipeName === 'string' ? j.recipeName : j.outputItemId,
        startedAt: safeNum(j.startedAt, nowMs, 0),
        durationSec: safeNum(j.durationSec, 8, 0.5),
        elapsedSec: safeNum(j.elapsedSec, 0, 0),
        outputItemId: j.outputItemId,
        outputLabel: typeof j.outputLabel === 'string' ? j.outputLabel : j.outputItemId,
        outputQty: Math.max(1, Math.floor(safeNum(j.outputQty, 1, 1))),
        outputKind: j.outputKind === 'material' ? 'material' : 'ingot',
        materialId: j.materialId,
        xp: safeNum(j.xp, 25, 0),
        color: typeof j.color === 'string' ? j.color : '#cbd5e1',
        completed: Boolean(j.completed || safeNum(j.elapsedSec, 0, 0) >= safeNum(j.durationSec, 8, 0.5)),
      });
    }
  }

  const activeFuel = getFuelDef(obj.activeFuelId ?? null);
  const burnLeft = safeNum(obj.fuelBurnLeftSec, 0, 0);
  return {
    activeFuelId: activeFuel && burnLeft > 0 ? activeFuel.id : null,
    fuelBurnLeftSec: burnLeft,
    fuelMaxBurnSec: activeFuel ? Math.max(activeFuel.burnSec, safeNum(obj.fuelMaxBurnSec, activeFuel.burnSec, 0)) : 0,
    fuelSpeedMult: activeFuel ? activeFuel.speedMult : 1.0,
    fuelHighTemp: Boolean(activeFuel && burnLeft > 0 && activeFuel.highTemp),
    jobs,
    lastTickAt: safeNum(obj.lastTickAt, nowMs, 0),
    queueSpeedTier: Math.max(1, Math.min(4, Math.floor(safeNum(obj.queueSpeedTier, 1, 1)))),
  };
}

/** Resolve Citadel queue-speed multiplier from `data/progressionRegistry.ts` (`queue_spd_*`). */
export function getQueueSpeedMultiplier(queueSpeedTier: number | undefined): number {
  const tier = Math.max(1, Math.min(4, Math.floor(queueSpeedTier ?? 1)));
  const def = getCitadelUpgradeDef(`queue_spd_${tier}`);
  return def && typeof def.value === 'number' ? def.value : 1.0;
}

/** Feed 1 unit of fuel into the furnace, topping up burn time & updating speed/temp tier. */
export function addFuelToFurnace(
  state: SmeltingSaveState,
  fuelId: MaterialId,
  nowMs = Date.now(),
): { state: SmeltingSaveState; ok: boolean; fuel?: FuelDef } {
  const fuel = getFuelDef(fuelId);
  if (!fuel) return { state, ok: false };
  const isSame = state.activeFuelId === fuel.id && state.fuelBurnLeftSec > 0;
  const nextBurn = isSame ? state.fuelBurnLeftSec + fuel.burnSec : fuel.burnSec;
  return {
    ok: true,
    fuel,
    state: {
      ...state,
      activeFuelId: fuel.id,
      fuelBurnLeftSec: Math.min(600, nextBurn),
      fuelMaxBurnSec: Math.max(fuel.burnSec, isSame ? state.fuelMaxBurnSec : fuel.burnSec),
      fuelSpeedMult: fuel.speedMult,
      fuelHighTemp: fuel.highTemp,
      lastTickAt: nowMs,
    },
  };
}

/** Validate whether a recipe can be queued given current fuel temperature and available materials. */
export function canQueueSmelt(
  state: SmeltingSaveState,
  recipe: SmeltRecipeDef,
  availableMaterials: Partial<Record<MaterialId, number>>,
  qty: number,
): { ok: boolean; reason?: string; maxAffordable: number } {
  const count = Math.max(1, Math.floor(qty));
  if (recipe.requiresHighTemp && !(state.fuelBurnLeftSec > 0 && state.fuelHighTemp)) {
    return { ok: false, reason: 'Needs High-Temp Fuel (Uranium / Rift Core)', maxAffordable: 0 };
  }
  const pendingCount = state.jobs.filter((j) => !j.completed).length;
  if (pendingCount >= MAX_SMELT_QUEUE_SLOTS) {
    return { ok: false, reason: 'Smelting queue full (8/8)', maxAffordable: 0 };
  }
  let maxAff = Infinity;
  for (const [mat, need] of Object.entries(recipe.inputs)) {
    if (!need || need <= 0) continue;
    const have = Math.max(0, Math.floor(availableMaterials[mat as MaterialId] ?? 0));
    maxAff = Math.min(maxAff, Math.floor(have / need));
  }
  const boundedAff = Number.isFinite(maxAff) ? Math.max(0, maxAff) : 0;
  if (boundedAff < count) {
    return { ok: false, reason: 'Insufficient ore/materials', maxAffordable: boundedAff };
  }
  return { ok: true, maxAffordable: Math.min(boundedAff, MAX_SMELT_QUEUE_SLOTS - pendingCount) };
}

let _jobSeq = 1;

/** Add `qty` copies of a smelting recipe into the live queue. */
export function enqueueSmeltJob(
  state: SmeltingSaveState,
  recipe: SmeltRecipeDef,
  qty: number,
  nowMs = Date.now(),
): { state: SmeltingSaveState; queued: number } {
  const pendingCount = state.jobs.filter((j) => !j.completed).length;
  const freeSlots = Math.max(0, MAX_SMELT_QUEUE_SLOTS - pendingCount);
  const toQueue = Math.min(Math.max(0, Math.floor(qty)), freeSlots);
  if (toQueue <= 0) return { state, queued: 0 };

  const newJobs: SmeltingJobSave[] = [];
  for (let i = 0; i < toQueue; i++) {
    newJobs.push({
      id: `smelt_${nowMs}_${_jobSeq++}_${i}`,
      stationId: 'blast_furnace',
      recipeId: recipe.id,
      recipeName: recipe.name,
      startedAt: nowMs,
      durationSec: recipe.durationSec,
      elapsedSec: 0,
      outputItemId: recipe.outputItemId,
      outputLabel: recipe.outputLabel,
      outputQty: recipe.outputQty,
      outputKind: recipe.outputKind,
      materialId: recipe.materialId,
      xp: recipe.xp,
      color: recipe.color,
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

/**
 * Advance the live smelting queue using real elapsed wall-clock timestamp delta
 * (so ingots keep smelting while the player is out on a raid!).
 * Delegates ticking strictly to `tickQueue` from `systems/progressionEngine.ts`.
 */
export function advanceSmeltingState(
  state: SmeltingSaveState,
  nowMs = Date.now(),
  extraSpeedMult = 1.0,
): { state: SmeltingSaveState; newlyCompleted: number } {
  const rawDtSec = Math.max(0, Math.min(3600, (nowMs - state.lastTickAt) / 1000));
  if (rawDtSec <= 0.001) {
    return { state, newlyCompleted: 0 };
  }

  const alreadyDone: SmeltingJobSave[] = [];
  const pending: SmeltingJobSave[] = [];
  for (let i = 0; i < state.jobs.length; i++) {
    const j = state.jobs[i];
    if (j.completed) alreadyDone.push(j);
    else pending.push(j);
  }

  // Nothing waiting to smelt: just decay timestamp cleanly (don't waste fuel unnecessarily).
  if (pending.length === 0) {
    return {
      state: { ...state, lastTickAt: nowMs },
      newlyCompleted: 0,
    };
  }

  // Even if no fuel is loaded, allow slow residual warmth (0.5x) for low-temp ores; fuel drives full speed!
  const burnUsed = Math.min(state.fuelBurnLeftSec, rawDtSec);
  const unburnDt = Math.max(0, rawDtSec - burnUsed);
  const nextFuelLeft = Math.max(0, state.fuelBurnLeftSec - burnUsed);
  const qSpeed = getQueueSpeedMultiplier(state.queueSpeedTier) * Math.max(0.5, extraSpeedMult);

  let currentPending: SmeltingJobSave[] = pending;
  let newlyDone: SmeltingJobSave[] = [];

  const tickWithMeta = (jobs: SmeltingJobSave[], dtSec: number, mult: number) => {
    if (jobs.length === 0 || dtSec <= 0) return { active: jobs, done: [] as SmeltingJobSave[] };
    const byId = new Map<string, SmeltingJobSave>(jobs.map((j) => [j.id, j]));
    const procJobs: ProcessingJob[] = jobs.map((j) => ({
      id: j.id,
      stationId: 'blast_furnace',
      recipeId: j.recipeId,
      startedAt: j.startedAt,
      durationSec: j.durationSec,
      elapsedSec: j.elapsedSec,
      outputItemId: j.outputItemId,
      outputQty: j.outputQty,
    }));
    const res = tickQueue(procJobs, dtSec, mult);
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
    return { active, done };
  };

  if (burnUsed > 0) {
    const r1 = tickWithMeta(currentPending, burnUsed, state.fuelSpeedMult * qSpeed);
    currentPending = r1.active;
    newlyDone = newlyDone.concat(r1.done);
  }
  if (unburnDt > 0 && currentPending.length > 0) {
    // Low-temp ores simmer slowly without fuel; high-temp recipes pause until high-temp fuel is loaded.
    const highTempHold: SmeltingJobSave[] = [];
    const simmerJobs: SmeltingJobSave[] = [];
    for (let i = 0; i < currentPending.length; i++) {
      const rec = getSmeltRecipe(currentPending[i].recipeId);
      if (rec?.requiresHighTemp) highTempHold.push(currentPending[i]);
      else simmerJobs.push(currentPending[i]);
    }
    const r2 = tickWithMeta(simmerJobs, unburnDt, 0.55 * qSpeed);
    currentPending = [...r2.active, ...highTempHold];
    newlyDone = newlyDone.concat(r2.done);
  }

  return {
    newlyCompleted: newlyDone.length,
    state: {
      ...state,
      activeFuelId: nextFuelLeft > 0 ? state.activeFuelId : null,
      fuelBurnLeftSec: nextFuelLeft,
      fuelSpeedMult: nextFuelLeft > 0 ? state.fuelSpeedMult : 1.0,
      fuelHighTemp: nextFuelLeft > 0 ? state.fuelHighTemp : false,
      jobs: [...alreadyDone, ...newlyDone, ...currentPending],
      lastTickAt: nowMs,
    },
  };
}

export interface ClaimSmeltResult {
  state: SmeltingSaveState;
  claimedCount: number;
  totalItems: number;
  totalXp: number;
  materials: Partial<Record<MaterialId, number>>;
  ingots: Record<string, number>;
  allOutputs: Record<string, number>;
}

/**
 * Claim every completed job from the queue using `extractCompletedOutputs` from `systems/progressionEngine.ts`.
 */
export function claimReadySmeltOutputs(state: SmeltingSaveState): ClaimSmeltResult {
  const ready: SmeltingJobSave[] = [];
  const remaining: SmeltingJobSave[] = [];
  for (let i = 0; i < state.jobs.length; i++) {
    const j = state.jobs[i];
    if (j.completed || j.elapsedSec >= j.durationSec) ready.push(j);
    else remaining.push(j);
  }

  if (ready.length === 0) {
    return {
      state,
      claimedCount: 0,
      totalItems: 0,
      totalXp: 0,
      materials: {},
      ingots: {},
      allOutputs: {},
    };
  }

  const extracted = extractCompletedOutputs(
    ready.map((j) => ({
      id: j.id,
      stationId: 'blast_furnace',
      recipeId: j.recipeId,
      startedAt: j.startedAt,
      durationSec: j.durationSec,
      elapsedSec: j.elapsedSec,
      outputItemId: j.outputItemId,
      outputQty: j.outputQty,
    })),
  );

  const materials: Partial<Record<MaterialId, number>> = {};
  const ingots: Record<string, number> = {};
  let totalXp = 0;
  for (let i = 0; i < ready.length; i++) {
    const j = ready[i];
    totalXp += j.xp;
    if (j.outputKind === 'material' && j.materialId) {
      materials[j.materialId] = (materials[j.materialId] ?? 0) + j.outputQty;
    } else {
      ingots[j.outputItemId] = (ingots[j.outputItemId] ?? 0) + j.outputQty;
    }
  }

  return {
    state: { ...state, jobs: remaining },
    claimedCount: ready.length,
    totalItems: extracted.totalQty,
    totalXp,
    materials,
    ingots,
    allOutputs: extracted.outputs,
  };
}

/**
 * Deterministic sanity check verifying:
 *   1. Fuel speed scaling across all 4 tiers (Wood < Coal < Sulfur < Uranium/Rift Core)
 *   2. High-temp fuel gating for Stabilized Rift Ingot
 *   3. Real-timestamp delta queue ticking & completion (via tickQueue)
 *   4. Claim-all output payout aggregation & queue cleanup
 *   5. Backwards-compatible empty/legacy migration safety
 */
export function runSmeltingEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Fuel speed scaling
  const fWood = getFuelDef('Wood')!;
  const fCoal = getFuelDef('Coal')!;
  const fSulfur = getFuelDef('Sulfur')!;
  const fUranium = getFuelDef('Uranium')!;
  const fRift = getFuelDef('Rift Core')!;
  assert(
    fWood.speedMult === 1.0 &&
      fCoal.speedMult > fWood.speedMult &&
      fSulfur.speedMult > fCoal.speedMult &&
      fUranium.speedMult > fSulfur.speedMult &&
      fRift.highTemp &&
      fUranium.highTemp &&
      !fCoal.highTemp,
    'Fuel tier speed scaling or high-temp flag mismatch',
  );

  // 2. High-temp gating
  const baseMs = 1_000_000;
  const riftRec = getSmeltRecipe('smelt_rift_ingot')!;
  const ironRec = getSmeltRecipe('smelt_iron_bar')!;
  let st = createEmptySmeltingState(baseMs);
  st = addFuelToFurnace(st, 'Coal', baseMs).state;
  const blocked = canQueueSmelt(st, riftRec, { 'Rift Core': 2, Mithril: 2 }, 1);
  assert(!blocked.ok, 'Expected Stabilized Rift Ingot blocked on Coal fuel');

  st = addFuelToFurnace(st, 'Uranium', baseMs).state;
  const allowed = canQueueSmelt(st, riftRec, { 'Rift Core': 2, Mithril: 2 }, 1);
  assert(allowed.ok, 'Expected Stabilized Rift Ingot allowed with Uranium high-temp fuel');

  // 3. Queue ticking & real-time delta completion (Uranium 2.25x speeds up 26s Rift Ingot to ~11.6s!)
  const q1 = enqueueSmeltJob(st, riftRec, 1, baseMs);
  const q2 = enqueueSmeltJob(q1.state, ironRec, 2, baseMs);
  assert(q2.queued === 2 && q2.state.jobs.length === 3, `Expected 3 queued jobs, got ${q2.state.jobs.length}`);

  const mid = advanceSmeltingState(q2.state, baseMs + 6000); // 6s * 2.25 = 13.5s -> iron bars (8s) DONE, rift ingot (26s) active!
  assert(
    mid.newlyCompleted === 2 && mid.state.jobs.filter((j) => j.completed).length === 2,
    `Expected 2 iron bars done at 6s w/ Uranium, got ${mid.newlyCompleted}`,
  );

  const end = advanceSmeltingState(mid.state, baseMs + 16000); // +10s * 2.25 = +22.5s -> rift ingot DONE!
  assert(end.state.jobs.every((j) => j.completed), 'Expected all 3 jobs completed after 16s w/ Uranium');

  // 4. Claim-all output payout
  const claimed = claimReadySmeltOutputs(end.state);
  assert(
    claimed.claimedCount === 3 &&
      claimed.materials.Iron === 4 &&
      claimed.ingots.stabilized_rift_ingot === 1 &&
      claimed.totalItems === 5 &&
      claimed.state.jobs.length === 0,
    `Unexpected claim result: ${JSON.stringify(claimed)}`,
  );

  // 5. Backwards-compatible migration from undefined/corrupt values
  const migEmpty = migrateSmeltingState(undefined, baseMs);
  const migBad = migrateSmeltingState({ jobs: [null, { id: 123 }], fuelBurnLeftSec: Number.NaN }, baseMs);
  assert(migEmpty.jobs.length === 0 && migBad.jobs.length === 0 && migBad.fuelBurnLeftSec === 0, 'Expected safe migration for legacy/corrupt smelting state');

  return { ok: errors.length === 0, errors };
}
