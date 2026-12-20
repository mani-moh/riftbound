import type { MaterialId, Rarity } from '../types';

/**
 * Pure, deterministic Tiered Multitool Harvesting & Ore Hardness Engine.
 * Minecraft-inspired 6-tier progression gating, damage/speed scaling, Auto-Smelt
 * conversion bonuses, and rare vein gem/essence drops.
 */

export interface MultitoolTierDef {
  tier: number;
  id: string;
  name: string;
  shortName: string;
  rarity: Rarity;
  color: string;
  accent: string;
  trimColor: string;
  yieldBonusMult: number; // e.g. 1.0 -> 1.5 at Tier 6
  swingSpeedMult: number; // e.g. 1.0 -> 2.0 at Tier 6
  damageMult: number;     // e.g. 1.0 -> 2.35 at Tier 6
  maxNodeTierLabel: string;
  unlockedMaterials: readonly string[];
}

export const MAX_TOOL_TIER = 6;
export const MIN_TOOL_TIER = 1;

export const MULTITOOL_TIERS: readonly MultitoolTierDef[] = Object.freeze([
  {
    tier: 1,
    id: 'tool_t1',
    name: 'Timber Hatchet-Pick',
    shortName: 'Timber',
    rarity: 'Common',
    color: '#8b5a2b',
    accent: '#d6a36c',
    trimColor: '#475569',
    yieldBonusMult: 1.0,
    swingSpeedMult: 1.0,
    damageMult: 1.0,
    maxNodeTierLabel: 'T1–T2 Nodes',
    unlockedMaterials: ['Wood', 'Stone', 'Coal', 'Copper', 'Herb'],
  },
  {
    tier: 2,
    id: 'tool_t2',
    name: 'Stone-Edge Extractor',
    shortName: 'Stone-Edge',
    rarity: 'Uncommon',
    color: '#64748b',
    accent: '#cbd5e1',
    trimColor: '#334155',
    yieldBonusMult: 1.0,
    swingSpeedMult: 1.15,
    damageMult: 1.22,
    maxNodeTierLabel: 'Unlocks T3',
    unlockedMaterials: ['Iron', 'Silicon', 'Sulfur', 'Quartz'],
  },
  {
    tier: 3,
    id: 'tool_t3',
    name: 'Forged Iron Multitool',
    shortName: 'Forged Iron',
    rarity: 'Rare',
    color: '#94a3b8',
    accent: '#f59e0b',
    trimColor: '#1e293b',
    yieldBonusMult: 1.1,
    swingSpeedMult: 1.32,
    damageMult: 1.48,
    maxNodeTierLabel: 'Unlocks T4',
    unlockedMaterials: ['Gold', 'Obsidian', 'Cobalt'],
  },
  {
    tier: 4,
    id: 'tool_t4',
    name: 'Titanium Bore-Pick',
    shortName: 'Titanium',
    rarity: 'Epic',
    color: '#334155',
    accent: '#38bdf8',
    trimColor: '#94a3b8',
    yieldBonusMult: 1.2,
    swingSpeedMult: 1.52,
    damageMult: 1.75,
    maxNodeTierLabel: 'Unlocks T5',
    unlockedMaterials: ['Titanium', 'Uranium'],
  },
  {
    tier: 5,
    id: 'tool_t5',
    name: 'Plasma Cutter-Drill',
    shortName: 'Plasma',
    rarity: 'Legendary',
    color: '#312e81',
    accent: '#c084fc',
    trimColor: '#e2e8f0',
    yieldBonusMult: 1.35,
    swingSpeedMult: 1.74,
    damageMult: 2.05,
    maxNodeTierLabel: 'Unlocks T6',
    unlockedMaterials: ['Mithril', 'Aether Shard'],
  },
  {
    tier: 6,
    id: 'tool_t6',
    name: 'Chrono-Mythic Omni-Tool',
    shortName: 'Chrono-Mythic',
    rarity: 'Rift-Mythic',
    color: '#1e1b4b',
    accent: '#fb7185',
    trimColor: '#fbbf24',
    yieldBonusMult: 1.5,
    swingSpeedMult: 2.0,
    damageMult: 2.35,
    maxNodeTierLabel: 'ALL Nodes + Rift Core',
    unlockedMaterials: ['Rift Core'],
  },
]);

/** Required multitool tier for every harvestable material/vein. */
export const NODE_REQUIRED_TOOL_TIER: Readonly<Record<string, number>> = Object.freeze({
  // Tier 1 Tool (Wood/Starter) harvests T1–T2 nodes
  Wood: 1,
  Stone: 1,
  Coal: 1,
  Copper: 1,
  Herb: 1,
  // Tier 2 Tool (Stone-Edge) unlocks T3
  Iron: 2,
  Silicon: 2,
  Sulfur: 2,
  Quartz: 2,
  // Tier 3 Tool (Forged Iron) unlocks T4
  Gold: 3,
  Obsidian: 3,
  Cobalt: 3,
  // Tier 4 Tool (Titanium Bore) unlocks T5
  Titanium: 4,
  Uranium: 4,
  // Tier 5 Tool (Plasma Cutter) unlocks T6
  Mithril: 5,
  'Aether Shard': 5,
  // Tier 6 Tool (Chrono-Mythic) unlocks Rift Core
  'Rift Core': 6,
});

/** Auto-Smelt conversion table for smelting raw ores/materials into refined bonus yields. */
const AUTO_SMELT_MAP: Readonly<Partial<Record<MaterialId, { output: MaterialId; bonusQty: number }>>> = Object.freeze({
  Stone: { output: 'Iron', bonusQty: 1 },
  Coal: { output: 'Sulfur', bonusQty: 1 },
  Copper: { output: 'Silicon', bonusQty: 1 },
  Iron: { output: 'Titanium', bonusQty: 1 },
  Cobalt: { output: 'Titanium', bonusQty: 1 },
  Quartz: { output: 'Aether Shard', bonusQty: 1 },
  Obsidian: { output: 'Aether Shard', bonusQty: 1 },
});

/** Rare vein bonus gems dropped by high-tier veins when mined with a qualifying tool. */
const RARE_VEIN_BONUS_MAP: Readonly<Partial<Record<MaterialId, MaterialId>>> = Object.freeze({
  Gold: 'Quartz',
  Obsidian: 'Gold',
  Cobalt: 'Silicon',
  Titanium: 'Cobalt',
  Uranium: 'Titanium',
  Mithril: 'Aether Shard',
  'Aether Shard': 'Mithril',
  'Rift Core': 'Aether Shard',
});

export interface ToolUpgradeSpec {
  fromTier: number;
  toTier: number;
  name: string;
  rarity: Rarity;
  color: string;
  accent: string;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
  previewYieldPct: number;
  previewSpeedMult: number;
  unlocksLabel: string;
}

const TOOL_UPGRADE_COSTS: ReadonlyArray<{ credits: number; mats: Partial<Record<MaterialId, number>> }> = Object.freeze([
  // 1 -> 2 (Stone-Edge)
  { credits: 160, mats: { Wood: 6, Stone: 6, Copper: 2 } },
  // 2 -> 3 (Forged Iron)
  { credits: 380, mats: { Iron: 6, Coal: 4, Silicon: 2 } },
  // 3 -> 4 (Titanium Bore)
  { credits: 780, mats: { Gold: 4, Cobalt: 3, Quartz: 4 } },
  // 4 -> 5 (Plasma Cutter)
  { credits: 1420, mats: { Titanium: 5, Obsidian: 4, Uranium: 2 } },
  // 5 -> 6 (Chrono-Mythic Omni-Tool)
  { credits: 2450, mats: { Mithril: 4, 'Aether Shard': 3, Gold: 4 } },
]);

export function clampToolTier(tier: number | undefined): number {
  if (typeof tier !== 'number' || !Number.isFinite(tier)) return MIN_TOOL_TIER;
  return Math.max(MIN_TOOL_TIER, Math.min(MAX_TOOL_TIER, Math.floor(tier)));
}

export function getMultitoolTierDef(tier: number | undefined): MultitoolTierDef {
  return MULTITOOL_TIERS[clampToolTier(tier) - 1];
}

export function getRequiredToolTier(nodeMaterial: string): number {
  return NODE_REQUIRED_TOOL_TIER[nodeMaterial] ?? 1;
}

/**
 * Returns exact material/credit upgrade costs and next-tier preview stats,
 * or `null` if already at Tier 6 (Chrono-Mythic Omni-Tool).
 */
export function getToolUpgradeSpec(currentTier: number): ToolUpgradeSpec | null {
  const cur = clampToolTier(currentTier);
  if (cur >= MAX_TOOL_TIER) return null;
  const nextDef = MULTITOOL_TIERS[cur]; // cur is 1-based, so index `cur` is tier `cur + 1`
  const cost = TOOL_UPGRADE_COSTS[cur - 1];
  return {
    fromTier: cur,
    toTier: nextDef.tier,
    name: nextDef.name,
    rarity: nextDef.rarity,
    color: nextDef.color,
    accent: nextDef.accent,
    credits: cost.credits,
    mats: { ...cost.mats },
    previewYieldPct: Math.round((nextDef.yieldBonusMult - 1) * 100),
    previewSpeedMult: nextDef.swingSpeedMult,
    unlocksLabel: nextDef.unlockedMaterials.join(', '),
  };
}

export interface HarvestDrop {
  material: MaterialId;
  amount: number;
  isBonus?: boolean;
  isSmelted?: boolean;
}

export interface HarvestHitResult {
  canHarvest: boolean;
  requiredTier: number;
  toolTier: number;
  damageDealt: number;
  swingSpeedMult: number;
  drops: HarvestDrop[];
  bonusEssence: number;
  autoSmelted: boolean;
  veinBonus: boolean;
  feedbackText: string;
  feedbackKind: 'blocked' | 'normal' | 'bonus';
}

/**
 * Pure deterministic harvest-hit resolver.
 * - If `toolTier < requiredTier`, returns `canHarvest = false` with `"REQUIRES TIER X TOOL"` feedback
 *   and deals minimal chip damage clamped so it will never destroy the node.
 * - When `canHarvest === true`, scales damage smoothly with tool tier advantage and computes
 *   primary material drop, Tier 6 +50% yield, Fortune bonus, Double Loot, Auto-Smelt conversion,
 *   and rare gem/essence vein bonuses.
 */
export function resolveHarvestHit(
  toolTier: number,
  nodeMaterial: MaterialId,
  baseDamage: number,
  hasAutoSmelt = false,
  hasFortune = false,
  doubleLoot = false,
  nodeHp?: number,
  rollFn: () => number = Math.random,
): HarvestHitResult {
  const safeTier = clampToolTier(toolTier);
  const tierDef = getMultitoolTierDef(safeTier);
  const requiredTier = getRequiredToolTier(nodeMaterial);
  const safeBaseDmg = typeof baseDamage === 'number' && Number.isFinite(baseDamage) && baseDamage > 0 ? baseDamage : 10;

  if (safeTier < requiredTier) {
    const rawChip = Math.max(1, Math.round(safeBaseDmg * 0.1));
    const clampedChip =
      typeof nodeHp === 'number' && Number.isFinite(nodeHp)
        ? Math.max(0, Math.min(rawChip, Math.max(0, Math.ceil(nodeHp) - 1)))
        : rawChip;
    return {
      canHarvest: false,
      requiredTier,
      toolTier: safeTier,
      damageDealt: clampedChip,
      swingSpeedMult: tierDef.swingSpeedMult,
      drops: [],
      bonusEssence: 0,
      autoSmelted: false,
      veinBonus: false,
      feedbackText: `REQUIRES TIER ${requiredTier} TOOL`,
      feedbackKind: 'blocked',
    };
  }

  // Smooth damage scaling with tool tier and advantage over node hardness
  const tierAdv = Math.max(0, safeTier - requiredTier);
  const scaledDmg = Math.max(1, Math.round(safeBaseDmg * tierDef.damageMult * (1 + tierAdv * 0.18)));

  // Primary yield calculation (base 2 -> Tier 6 +50% => 3, x2 on doubleLoot, +1 on Fortune)
  let primaryAmt = Math.max(1, Math.round(2 * tierDef.yieldBonusMult));
  if (hasFortune && (safeTier >= 3 || rollFn() < 0.65)) {
    primaryAmt += safeTier >= 5 ? 2 : 1;
  }
  if (doubleLoot) {
    primaryAmt *= 2;
  }

  const drops: HarvestDrop[] = [{ material: nodeMaterial, amount: primaryAmt }];
  let autoSmelted = false;
  let veinBonus = false;
  let bonusEssence = requiredTier >= 4 ? requiredTier - 2 : 0;

  // Auto-Smelt infusion conversion bonus
  if (hasAutoSmelt) {
    const smelt = AUTO_SMELT_MAP[nodeMaterial];
    if (smelt) {
      const amt = doubleLoot ? smelt.bonusQty * 2 : smelt.bonusQty;
      drops.push({ material: smelt.output, amount: amt, isSmelted: true, isBonus: true });
      autoSmelted = true;
    } else {
      // Even non-ore nodes gain +1 bonus material when Auto-Smelt is active
      drops[0].amount += doubleLoot ? 2 : 1;
      autoSmelted = true;
    }
  }

  // Rare bonus gem / essence chance on higher-tier veins (Tier 3+)
  const rareGem = RARE_VEIN_BONUS_MAP[nodeMaterial];
  if (rareGem && requiredTier >= 3) {
    const bonusChance = Math.min(0.65, 0.18 + (safeTier - requiredTier) * 0.08 + (hasFortune ? 0.16 : 0));
    if (rollFn() < bonusChance) {
      drops.push({ material: rareGem, amount: doubleLoot ? 2 : 1, isBonus: true });
      bonusEssence += hasFortune ? 3 : 2;
      veinBonus = true;
    }
  }

  const upper = nodeMaterial.toUpperCase();
  const feedbackText = veinBonus
    ? `+${drops[0].amount} ${upper} · VEIN BONUS!`
    : autoSmelted
      ? `+${drops[0].amount} ${upper} · SMELTED!`
      : `+${drops[0].amount} ${upper}`;

  return {
    canHarvest: true,
    requiredTier,
    toolTier: safeTier,
    damageDealt: scaledDmg,
    swingSpeedMult: tierDef.swingSpeedMult,
    drops,
    bonusEssence,
    autoSmelted,
    veinBonus,
    feedbackText,
    feedbackKind: veinBonus || autoSmelted ? 'bonus' : 'normal',
  };
}

/**
 * Deterministic sanity check verifying hardness gating, non-lethal chip damage,
 * tier damage/speed scaling, Auto-Smelt conversion bonus, Tier 6 yield bonus, and max-tier bounds.
 */
export function runHarvestingEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Hardness gating & non-lethal chip damage
  const blocked = resolveHarvestHit(1, 'Iron', 50, false, false, false, 10);
  assert(
    !blocked.canHarvest &&
      blocked.requiredTier === 2 &&
      blocked.drops.length === 0 &&
      blocked.feedbackText === 'REQUIRES TIER 2 TOOL' &&
      blocked.damageDealt < 10,
    `Expected Tier 1 blocked on Iron, got ${JSON.stringify(blocked)}`,
  );
  const blockedAt1 = resolveHarvestHit(1, 'Rift Core', 100, false, false, false, 1);
  assert(!blockedAt1.canHarvest && blockedAt1.damageDealt === 0, 'Expected chip damage clamped to 0 when nodeHp=1');

  // 2. Tier 1 harvests Wood/Copper, Tier 5 harvests Mithril/Aether Shard, Tier 6 harvests Rift Core
  assert(resolveHarvestHit(1, 'Wood', 40).canHarvest, 'Tier 1 must harvest Wood');
  assert(resolveHarvestHit(1, 'Copper', 40).canHarvest, 'Tier 1 must harvest Copper');
  assert(!resolveHarvestHit(4, 'Mithril', 40).canHarvest, 'Tier 4 must not harvest Mithril');
  assert(resolveHarvestHit(5, 'Mithril', 40).canHarvest, 'Tier 5 must harvest Mithril');
  assert(!resolveHarvestHit(5, 'Rift Core', 40).canHarvest, 'Tier 5 must not harvest Rift Core');
  const t6Core = resolveHarvestHit(6, 'Rift Core', 40, false, false, false, 100, () => 0.99);
  assert(
    t6Core.canHarvest &&
      t6Core.swingSpeedMult === 2.0 &&
      t6Core.drops[0].amount === 3,
    `Expected Tier 6 +50% yield (3) & 2x speed on Rift Core, got ${JSON.stringify(t6Core)}`,
  );

  // 3. Damage scales smoothly with tier advantage
  const dLow = resolveHarvestHit(2, 'Iron', 40).damageDealt;
  const dHigh = resolveHarvestHit(6, 'Iron', 40).damageDealt;
  assert(dHigh > dLow * 2, `Expected Tier 6 damage (${dHigh}) > 2x Tier 2 (${dLow}) on Iron`);

  // 4. Auto-Smelt conversion bonus & rare vein bonus gem drop
  const smelt = resolveHarvestHit(3, 'Iron', 40, true, false, false, 100, () => 0.99);
  assert(
    smelt.autoSmelted && smelt.drops.some((d) => d.isSmelted && d.material === 'Titanium'),
    `Expected Auto-Smelt Iron -> Titanium bonus, got ${JSON.stringify(smelt.drops)}`,
  );
  const vein = resolveHarvestHit(5, 'Mithril', 40, false, true, true, 100, () => 0.01);
  assert(
    vein.veinBonus && vein.drops.some((d) => d.isBonus && d.material === 'Aether Shard') && vein.bonusEssence > 0,
    `Expected rare vein gem + essence bonus, got ${JSON.stringify(vein)}`,
  );

  // 5. Upgrade specs & max-tier bounds
  const u1 = getToolUpgradeSpec(1);
  const u5 = getToolUpgradeSpec(5);
  const u6 = getToolUpgradeSpec(6);
  assert(u1 !== null && u1.toTier === 2 && u1.credits > 0, 'Expected valid upgrade spec for T1->T2');
  assert(u5 !== null && u5.toTier === 6 && u5.previewSpeedMult === 2.0, 'Expected valid upgrade spec for T5->T6');
  assert(u6 === null, 'Expected null upgrade spec at max Tier 6');
  assert(clampToolTier(99) === 6 && clampToolTier(-4) === 1 && clampToolTier(Number.NaN) === 1, 'Expected clampToolTier bounds');

  return { ok: errors.length === 0, errors };
}
