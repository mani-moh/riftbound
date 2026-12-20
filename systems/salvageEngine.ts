import type { BiomeDef, MaterialId, Rarity } from '../types';

/**
 * Pure, deterministic Destructible World Props & Multi-Stage Salvage Engine.
 * Supports 6 biome-weighted destructible archetypes with 3-stage fracture progression:
 *   Stage 0 (100–67% HP): Intact
 *   Stage 1 (66–34% HP):  Cracked (tilt punch + first micro-drop pop)
 *   Stage 2 (33–1% HP):   Critical Fracture (deeper tilt + glowing core seam + sparks)
 *   Destroyed (0% HP):    Shatters into debris, full loot table, bonus SFX & XP!
 * Zero React dependency.
 */

export type SalvageArchetypeId =
  | 'supply_crate'
  | 'derelict_chassis'
  | 'cable_conduit'
  | 'fossil_mound'
  | 'timber_stack'
  | 'crystal_geode';

export type SalvageBreakSoundKind = 'wood' | 'metal' | 'shock' | 'stone' | 'crystal';
export type SalvageStage = 0 | 1 | 2 | 3; // 3 = Destroyed

export interface SalvageArchetypeDef {
  id: SalvageArchetypeId;
  name: string;
  baseHp: number;
  radius: number;
  color: string;
  seamColor: string;
  debrisColor: string;
  soundKind: SalvageBreakSoundKind;
  xpReward: number;
  shockBurst?: boolean;
  /** Guaranteed primary material drops when destroyed. */
  primaryDrops: readonly { material: MaterialId; min: number; max: number }[];
  /** Micro-drop popped when first cracking from Stage 0 -> Stage 1. */
  stage1MicroDrop: { material: MaterialId; amount: number };
  /** Rare extra drop rolled on destruction. */
  bonusDropChance: number;
  bonusMaterial: MaterialId;
  highTierBonusMaterial?: MaterialId;
  creditsRange?: readonly [number, number];
  essenceBonus?: number;
  consumableChance?: number;
  consumablePool?: readonly ('bandage_roll' | 'scrap_ammo')[];
}

export const SALVAGE_ARCHETYPES: Readonly<Record<SalvageArchetypeId, SalvageArchetypeDef>> = Object.freeze({
  supply_crate: {
    id: 'supply_crate',
    name: 'Supply Shipping Crate',
    baseHp: 64,
    radius: 1.15,
    color: '#9c6644',
    seamColor: '#fbbf24',
    debrisColor: '#c29258',
    soundKind: 'wood',
    xpReward: 26,
    primaryDrops: [
      { material: 'Wood', min: 2, max: 3 },
      { material: 'Iron', min: 1, max: 2 },
    ],
    stage1MicroDrop: { material: 'Wood', amount: 1 },
    bonusDropChance: 0.45,
    bonusMaterial: 'Copper',
    creditsRange: [35, 95],
    consumableChance: 0.38,
    consumablePool: ['bandage_roll', 'scrap_ammo'],
  },
  derelict_chassis: {
    id: 'derelict_chassis',
    name: 'Derelict Salvage Frame',
    baseHp: 96,
    radius: 1.35,
    color: '#475569',
    seamColor: '#fb923c',
    debrisColor: '#94a3b8',
    soundKind: 'metal',
    xpReward: 38,
    primaryDrops: [
      { material: 'Iron', min: 2, max: 3 },
      { material: 'Copper', min: 1, max: 2 },
      { material: 'Silicon', min: 1, max: 1 },
      { material: 'Coal', min: 1, max: 2 },
    ],
    stage1MicroDrop: { material: 'Iron', amount: 1 },
    bonusDropChance: 0.32,
    bonusMaterial: 'Titanium',
    creditsRange: [25, 70],
  },
  cable_conduit: {
    id: 'cable_conduit',
    name: 'Cable Conduit Box',
    baseHp: 78,
    radius: 1.1,
    color: '#1e3a5f',
    seamColor: '#facc15',
    debrisColor: '#38bdf8',
    soundKind: 'shock',
    xpReward: 34,
    shockBurst: true,
    primaryDrops: [
      { material: 'Copper', min: 2, max: 3 },
      { material: 'Silicon', min: 1, max: 2 },
      { material: 'Gold', min: 1, max: 1 },
    ],
    stage1MicroDrop: { material: 'Copper', amount: 1 },
    bonusDropChance: 0.28,
    bonusMaterial: 'Cobalt',
  },
  fossil_mound: {
    id: 'fossil_mound',
    name: 'Ancient Fossil Mound',
    baseHp: 88,
    radius: 1.3,
    color: '#c9b79c',
    seamColor: '#a3e635',
    debrisColor: '#d6c7ae',
    soundKind: 'stone',
    xpReward: 36,
    primaryDrops: [
      { material: 'Stone', min: 2, max: 4 },
      { material: 'Quartz', min: 1, max: 2 },
      { material: 'Sulfur', min: 1, max: 2 },
    ],
    stage1MicroDrop: { material: 'Stone', amount: 1 },
    bonusDropChance: 0.3,
    bonusMaterial: 'Quartz',
    essenceBonus: 4,
  },
  timber_stack: {
    id: 'timber_stack',
    name: 'Reinforced Timber Stack',
    baseHp: 58,
    radius: 1.25,
    color: '#7c4d2b',
    seamColor: '#f97316',
    debrisColor: '#a47148',
    soundKind: 'wood',
    xpReward: 22,
    primaryDrops: [
      { material: 'Wood', min: 3, max: 5 },
      { material: 'Coal', min: 1, max: 2 },
      { material: 'Stone', min: 1, max: 2 },
    ],
    stage1MicroDrop: { material: 'Wood', amount: 1 },
    bonusDropChance: 0.25,
    bonusMaterial: 'Coal',
  },
  crystal_geode: {
    id: 'crystal_geode',
    name: 'Fractured Crystal Geode',
    baseHp: 112,
    radius: 1.25,
    color: '#5b21b6',
    seamColor: '#c084fc',
    debrisColor: '#e879f9',
    soundKind: 'crystal',
    xpReward: 48,
    primaryDrops: [
      { material: 'Quartz', min: 2, max: 3 },
      { material: 'Cobalt', min: 1, max: 2 },
    ],
    stage1MicroDrop: { material: 'Quartz', amount: 1 },
    bonusDropChance: 0.42,
    bonusMaterial: 'Obsidian',
    highTierBonusMaterial: 'Aether Shard',
    essenceBonus: 6,
  },
});

export const SALVAGE_ARCHETYPE_IDS: readonly SalvageArchetypeId[] = Object.freeze([
  'supply_crate',
  'derelict_chassis',
  'cable_conduit',
  'fossil_mound',
  'timber_stack',
  'crystal_geode',
]);

/** Biome-matched spawn weights across all 12 fractured frontier zones. */
export const BIOME_SALVAGE_WEIGHTS: Readonly<Record<string, ReadonlyArray<readonly [SalvageArchetypeId, number]>>> = Object.freeze({
  shattered_metropolis: [
    ['supply_crate', 26], ['derelict_chassis', 26], ['cable_conduit', 24], ['timber_stack', 14], ['fossil_mound', 5], ['crystal_geode', 5],
  ],
  neon_undercity: [
    ['cable_conduit', 34], ['derelict_chassis', 24], ['supply_crate', 24], ['crystal_geode', 10], ['timber_stack', 5], ['fossil_mound', 3],
  ],
  verdant_canopy: [
    ['timber_stack', 30], ['fossil_mound', 26], ['supply_crate', 22], ['crystal_geode', 12], ['derelict_chassis', 6], ['cable_conduit', 4],
  ],
  sunken_coral_atoll: [
    ['supply_crate', 28], ['fossil_mound', 26], ['timber_stack', 18], ['derelict_chassis', 14], ['crystal_geode', 10], ['cable_conduit', 4],
  ],
  cinder_spire_caldera: [
    ['crystal_geode', 28], ['fossil_mound', 24], ['derelict_chassis', 20], ['cable_conduit', 12], ['supply_crate', 10], ['timber_stack', 6],
  ],
  glacier_drift_station: [
    ['crystal_geode', 30], ['cable_conduit', 22], ['supply_crate', 20], ['derelict_chassis', 18], ['fossil_mound', 6], ['timber_stack', 4],
  ],
  rustbelt_badlands: [
    ['derelict_chassis', 34], ['cable_conduit', 22], ['supply_crate', 20], ['timber_stack', 12], ['fossil_mound', 8], ['crystal_geode', 4],
  ],
  gilded_sand_sea: [
    ['fossil_mound', 34], ['supply_crate', 24], ['timber_stack', 16], ['crystal_geode', 12], ['derelict_chassis', 10], ['cable_conduit', 4],
  ],
  astral_monolith: [
    ['crystal_geode', 38], ['cable_conduit', 24], ['derelict_chassis', 20], ['supply_crate', 10], ['fossil_mound', 6], ['timber_stack', 2],
  ],
  whispering_mire: [
    ['timber_stack', 28], ['fossil_mound', 28], ['supply_crate', 20], ['crystal_geode', 14], ['derelict_chassis', 6], ['cable_conduit', 4],
  ],
  clockwork_citadel: [
    ['derelict_chassis', 30], ['cable_conduit', 28], ['supply_crate', 20], ['timber_stack', 10], ['crystal_geode', 8], ['fossil_mound', 4],
  ],
  the_zero_rift: [
    ['crystal_geode', 42], ['derelict_chassis', 18], ['cable_conduit', 18], ['fossil_mound', 10], ['supply_crate', 8], ['timber_stack', 4],
  ],
});

export interface SalvagePropEntity {
  id: string;
  archetype: SalvageArchetypeId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  hp: number;
  maxHp: number;
  stage: SalvageStage;
  stage1Dropped: boolean;
  alive: boolean;
  biomeIndex: number;
}

export interface SalvageDropItem {
  kind: 'material' | 'credits' | 'essence' | 'consumable';
  material?: MaterialId;
  consumableId?: 'bandage_roll' | 'scrap_ammo';
  label: string;
  amount: number;
  rarity: Rarity;
}

export interface SalvageHitResult {
  damageDealt: number;
  prevStage: SalvageStage;
  nextStage: SalvageStage;
  stageChanged: boolean;
  enteredCritical: boolean;
  destroyed: boolean;
  soundKind: SalvageBreakSoundKind;
  debrisColor: string;
  shockBurst: boolean;
  xpReward: number;
  drops: SalvageDropItem[];
  bonusCredits: number;
  feedbackText: string;
}

/** Deterministic 3-stage fracture state from HP ratio. */
export function getSalvageStage(hp: number, maxHp: number): SalvageStage {
  if (!Number.isFinite(hp) || hp <= 0) return 3;
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 0;
  const pct = (hp / maxHp) * 100;
  if (pct > 66) return 0;
  if (pct > 33) return 1;
  return 2;
}

function pickWeightedArchetype(biomeId: string, roll: number): SalvageArchetypeId {
  const weights = BIOME_SALVAGE_WEIGHTS[biomeId] ?? BIOME_SALVAGE_WEIGHTS.shattered_metropolis;
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i][1];
  const target = Math.max(0, Math.min(0.9999, roll)) * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i][1];
    if (target <= acc) return weights[i][0];
  }
  return weights[0][0];
}

/**
 * Generates 24–32 biome-weighted destructible salvage props cleanly in open space.
 * Caller supplies `pickPosition` (guaranteed away from buildings/water/beacons/spawn).
 */
export function generateBiomeSalvageProps(
  biome: Pick<BiomeDef, 'id' | 'index'>,
  count: number,
  pickPosition: (idx: number) => [number, number] | null,
  rng: () => number = Math.random,
): SalvagePropEntity[] {
  const targetCount = Math.max(0, Math.min(40, Math.floor(count)));
  const out: SalvagePropEntity[] = [];

  for (let i = 0; i < targetCount; i++) {
    const pos = pickPosition(i);
    if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) continue;
    const archId = pickWeightedArchetype(biome.id, rng());
    const def = SALVAGE_ARCHETYPES[archId];
    const hpScale = 1 + Math.max(0, biome.index - 1) * 0.05;
    const maxHp = Math.round(def.baseHp * hpScale);
    out.push({
      id: `salv_${biome.index}_${i}`,
      archetype: archId,
      x: pos[0],
      y: 0,
      z: pos[1],
      rotY: rng() * Math.PI * 2,
      scale: 0.92 + rng() * 0.24,
      hp: maxHp,
      maxHp,
      stage: 0,
      stage1Dropped: false,
      alive: true,
      biomeIndex: biome.index,
    });
  }

  return out;
}

export interface SalvageHitOpts {
  isHarvestTool?: boolean;
  toolTier?: number;
  scavengerBonus?: boolean;
  doubleLoot?: boolean;
  rollFn?: () => number;
}

const MAT_RARITY_FALLBACK: Readonly<Partial<Record<MaterialId, Rarity>>> = Object.freeze({
  Wood: 'Common',
  Stone: 'Common',
  Coal: 'Common',
  Copper: 'Uncommon',
  Iron: 'Uncommon',
  Sulfur: 'Uncommon',
  Gold: 'Rare',
  Silicon: 'Rare',
  Quartz: 'Rare',
  Obsidian: 'Epic',
  Cobalt: 'Epic',
  Titanium: 'Epic',
  Uranium: 'Legendary',
  Mithril: 'Legendary',
  'Aether Shard': 'Rift-Mythic',
  'Rift Core': 'Rift-Mythic',
});

/**
 * Pure deterministic salvage damage & progressive loot resolver.
 * Mutates `prop` in place (safe for zero-GC game-loop refs).
 * - Chrono Multitool / harvest tools deal **2.2x** bonus salvage damage vs gunfire!
 * - Crossing Stage 0 -> Stage 1 pops a micro-drop once.
 * - Reaching 0 HP drops the full loot table scaled by Scavenger Weave 3pc & Double Loot.
 */
export function resolveSalvageHit(
  prop: SalvagePropEntity,
  baseDamage: number,
  opts: SalvageHitOpts = {},
): SalvageHitResult {
  const def = SALVAGE_ARCHETYPES[prop.archetype];
  const rollFn = opts.rollFn ?? Math.random;
  if (!prop.alive) {
    return {
      damageDealt: 0,
      prevStage: 3,
      nextStage: 3,
      stageChanged: false,
      enteredCritical: false,
      destroyed: false,
      soundKind: def.soundKind,
      debrisColor: def.debrisColor,
      shockBurst: false,
      xpReward: 0,
      drops: [],
      bonusCredits: 0,
      feedbackText: '',
    };
  }

  const safeBase = typeof baseDamage === 'number' && Number.isFinite(baseDamage) && baseDamage > 0 ? baseDamage : 10;
  const toolMult = opts.isHarvestTool ? 2.2 * (1 + Math.max(0, (opts.toolTier ?? 1) - 1) * 0.08) : 1.0;
  const damageDealt = Math.max(1, Math.round(safeBase * toolMult));

  const prevStage = prop.stage;
  prop.hp = Math.max(0, prop.hp - damageDealt);
  const nextStage = getSalvageStage(prop.hp, prop.maxHp);
  prop.stage = nextStage;

  const yieldMult = (opts.doubleLoot ? 2 : 1);
  const scavBonus = opts.scavengerBonus ? 1 : 0;
  const drops: SalvageDropItem[] = [];
  let bonusCredits = 0;
  let xpReward = 0;
  const stageChanged = nextStage !== prevStage;
  const enteredCritical = prevStage < 2 && nextStage === 2;
  const destroyed = nextStage === 3;

  // Stage 0 -> 1 first crack pops a micro-drop immediately!
  if (!prop.stage1Dropped && nextStage >= 1 && !destroyed) {
    prop.stage1Dropped = true;
    const microAmt = Math.max(1, def.stage1MicroDrop.amount * yieldMult);
    drops.push({
      kind: 'material',
      material: def.stage1MicroDrop.material,
      label: `${def.stage1MicroDrop.material} +${microAmt}`,
      amount: microAmt,
      rarity: MAT_RARITY_FALLBACK[def.stage1MicroDrop.material] ?? 'Common',
    });
  }

  if (destroyed) {
    prop.alive = false;
    xpReward = def.xpReward + (opts.scavengerBonus ? 8 : 0);

    for (let i = 0; i < def.primaryDrops.length; i++) {
      const pd = def.primaryDrops[i];
      const span = Math.max(0, pd.max - pd.min);
      const rawAmt = pd.min + Math.floor(Math.max(0, Math.min(0.9999, rollFn())) * (span + 1));
      const amt = rawAmt * yieldMult + (i === 0 ? scavBonus : 0);
      drops.push({
        kind: 'material',
        material: pd.material,
        label: `${pd.material} +${amt}`,
        amount: amt,
        rarity: MAT_RARITY_FALLBACK[pd.material] ?? 'Common',
      });
    }

    if (rollFn() < def.bonusDropChance) {
      const highTier = Boolean(def.highTierBonusMaterial && prop.biomeIndex >= 7);
      const bMat = highTier && def.highTierBonusMaterial ? def.highTierBonusMaterial : def.bonusMaterial;
      const amt = yieldMult;
      drops.push({
        kind: 'material',
        material: bMat,
        label: `${bMat} +${amt}`,
        amount: amt,
        rarity: MAT_RARITY_FALLBACK[bMat] ?? 'Rare',
      });
    }

    // Extra Mithril jackpot chance on high-tier Crystal Geodes
    if (prop.archetype === 'crystal_geode' && prop.biomeIndex >= 9 && rollFn() < 0.35) {
      const amt = yieldMult;
      drops.push({
        kind: 'material',
        material: 'Mithril',
        label: `Mithril +${amt}`,
        amount: amt,
        rarity: 'Legendary',
      });
    }

    if (def.creditsRange) {
      const [cMin, cMax] = def.creditsRange;
      bonusCredits = Math.round((cMin + Math.floor(rollFn() * (cMax - cMin + 1))) * yieldMult);
      drops.push({
        kind: 'credits',
        label: `${bonusCredits} CR`,
        amount: bonusCredits,
        rarity: 'Uncommon',
      });
    }

    if (def.essenceBonus && rollFn() < 0.65) {
      const essAmt = def.essenceBonus * yieldMult;
      drops.push({
        kind: 'essence',
        label: `+${essAmt} Essence`,
        amount: essAmt,
        rarity: 'Rare',
      });
    }

    if (def.consumableChance && def.consumablePool && def.consumablePool.length > 0 && rollFn() < def.consumableChance) {
      const cId = def.consumablePool[Math.floor(Math.max(0, Math.min(0.9999, rollFn())) * def.consumablePool.length)];
      drops.push({
        kind: 'consumable',
        consumableId: cId,
        label: cId === 'bandage_roll' ? '+1 Bandage' : '+1 Scrap Ammo',
        amount: 1,
        rarity: 'Uncommon',
      });
    }
  }

  const feedbackText = destroyed
    ? `${def.name.toUpperCase()} SALVAGED!`
    : enteredCritical
      ? 'CRITICAL FRACTURE!'
      : stageChanged
        ? 'CRACKED!'
        : `-${damageDealt}`;

  return {
    damageDealt,
    prevStage,
    nextStage,
    stageChanged,
    enteredCritical,
    destroyed,
    soundKind: def.soundKind,
    debrisColor: def.debrisColor,
    shockBurst: destroyed && Boolean(def.shockBurst),
    xpReward,
    drops,
    bonusCredits,
    feedbackText,
  };
}

/** Deterministic non-destructive reset restoring a list of props cleanly to intact state. */
export function resetSalvageProps(props: SalvagePropEntity[]): void {
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    p.hp = p.maxHp;
    p.stage = 0;
    p.stage1Dropped = false;
    p.alive = true;
  }
}

/**
 * Deterministic sanity check verifying:
 *   1. Exact 3-stage threshold transitions (0 -> 1 -> 2 -> 3 destroyed)
 *   2. 2.2x multitool damage bonus vs standard gunfire
 *   3. Loot table roll bounds, Double Loot & Scavenger Weave 3pc bonus
 *   4. Biome-appropriate prop generation across all 12 biomes
 *   5. Non-destructive reset restoring intact props cleanly
 */
export function runSalvageEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. 3-stage thresholds
  assert(
    getSalvageStage(100, 100) === 0 &&
      getSalvageStage(67, 100) === 0 &&
      getSalvageStage(66, 100) === 1 &&
      getSalvageStage(34, 100) === 1 &&
      getSalvageStage(33, 100) === 2 &&
      getSalvageStage(1, 100) === 2 &&
      getSalvageStage(0, 100) === 3,
    '3-stage fracture threshold mismatch',
  );

  // 2. 2.2x multitool bonus vs gunfire
  const pGun: SalvagePropEntity = {
    id: 't_gun', archetype: 'supply_crate', x: 0, y: 0, z: 0, rotY: 0, scale: 1,
    hp: 100, maxHp: 100, stage: 0, stage1Dropped: false, alive: true, biomeIndex: 1,
  };
  const pTool: SalvagePropEntity = { ...pGun, id: 't_tool' };
  const rGun = resolveSalvageHit(pGun, 20, { isHarvestTool: false, rollFn: () => 0.99 });
  const rTool = resolveSalvageHit(pTool, 20, { isHarvestTool: true, toolTier: 1, rollFn: () => 0.99 });
  assert(
    rGun.damageDealt === 20 && rTool.damageDealt === 44,
    `Expected gunfire=20 and multitool=44 (2.2x), got ${rGun.damageDealt}/${rTool.damageDealt}`,
  );

  // 3. Progressive crack micro-drop + critical + full destroy w/ Scavenger & Double Loot
  assert(rTool.nextStage === 1 && rTool.drops.length === 1 && rTool.drops[0].material === 'Wood', 'Expected Stage 1 micro-drop');
  const rCrit = resolveSalvageHit(pTool, 15, { isHarvestTool: true, toolTier: 1, rollFn: () => 0.99 });
  assert(rCrit.enteredCritical && rCrit.nextStage === 2, `Expected Stage 2 critical fracture, got ${JSON.stringify(rCrit)}`);
  const rBreak = resolveSalvageHit(pTool, 40, { isHarvestTool: true, toolTier: 1, doubleLoot: true, scavengerBonus: true, rollFn: () => 0.05 });
  assert(
    rBreak.destroyed &&
      !pTool.alive &&
      rBreak.xpReward > 0 &&
      rBreak.drops.some((d) => d.kind === 'material' && d.material === 'Wood' && d.amount >= 5) &&
      rBreak.bonusCredits > 0,
    `Unexpected salvage destroy payload: ${JSON.stringify(rBreak)}`,
  );

  // 4. Biome-appropriate prop generation across all 12 biomes
  const biomeIds = Object.keys(BIOME_SALVAGE_WEIGHTS);
  assert(biomeIds.length === 12, `Expected 12 biome salvage tables, got ${biomeIds.length}`);
  const sample = generateBiomeSalvageProps(
    { id: 'astral_monolith', index: 9 },
    28,
    (idx) => [idx * 3, -idx * 2],
    () => 0.1,
  );
  assert(
    sample.length === 28 && sample.every((s) => s.alive && s.stage === 0 && Number.isFinite(s.x) && s.archetype === 'crystal_geode'),
    'Biome-weighted salvage generation check failed',
  );

  // 5. Non-destructive reset
  resetSalvageProps([pTool]);
  assert(pTool.alive && pTool.hp === pTool.maxHp && pTool.stage === 0 && !pTool.stage1Dropped, 'resetSalvageProps failed');

  return { ok: errors.length === 0, errors };
}
