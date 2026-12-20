import { BACKPACK_TIERS, SAFE_POCKET_TIERS } from '../systems/raidLoop';
import type { BuildPieceType, MaterialId, PersistentSaveData } from '../types';
import type { RegistryEntry } from '../types/omni';
import { getExtensionEntry, getExtensionList, registerExtension } from './registry';

export type StationId =
  | 'field_2x2'
  | 'workbench_3x3'
  | 'blast_furnace'
  | 'brewing_lab'
  | 'anvil_reforger'
  | 'arcane_table'
  | 'loom_tailor'
  | 'electronics_bench'
  | 'cooking_pot'
  | 'hydroponics_bay';

export interface ProgressionCost {
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
}

export interface StationDef extends RegistryEntry {
  id: StationId;
  name: string;
  maxTier: number;
  buildPieceId?: BuildPieceType;
  unlockCostPerTier: readonly ProgressionCost[];
  passiveBonusDesc: string;
  supportedCategories: readonly string[];
  queueSlotsPerTier: readonly number[];
}

export type CitadelUpgradeTrack =
  | 'backpack'
  | 'safe_pocket'
  | 'stash'
  | 'hydroponics'
  | 'queue_speed';

export interface CitadelUpgradeDef extends RegistryEntry {
  id: string;
  track: CitadelUpgradeTrack;
  tier: number;
  name: string;
  benefit: string;
  value: number; // slots, plot count, or speed multiplier
  cost: ProgressionCost;
  prereqIds: readonly string[];
}

export interface UnlockNode extends RegistryEntry {
  id: string;
  name: string;
  category: 'station' | 'upgrade' | 'tech';
  description: string;
  prereqIds: readonly string[];
  cost: ProgressionCost;
  targetId?: string;
  targetTier?: number;
}

export interface NodeUnlockCheck {
  ok: boolean;
  missingPrereqs: string[];
  missingCosts: {
    credits: number;
    mats: Partial<Record<MaterialId, number>>;
  };
}

/**
 * Strictly typed Station Registry covering all Phase 2–4 crafting, refining,
 * forging, brewing, enchanting, tailoring, electronics, kitchen & farming stations.
 */
export const STATION_DEFS: readonly StationDef[] = Object.freeze([
  {
    id: 'field_2x2',
    name: 'Field Craft 2x2',
    maxTier: 1,
    unlockCostPerTier: [{ credits: 0, mats: {} }],
    passiveBonusDesc: 'Always-available emergency crafting anywhere in a raid.',
    supportedCategories: ['consumable', 'material', 'meal'],
    queueSlotsPerTier: [1],
  },
  {
    id: 'workbench_3x3',
    name: 'Tactical Workbench',
    maxTier: 4,
    buildPieceId: 'workbench',
    unlockCostPerTier: [
      { credits: 0, mats: { Wood: 4, Iron: 2 } },
      { credits: 320, mats: { Iron: 6, Copper: 4 } },
      { credits: 760, mats: { Titanium: 4, Silicon: 4 } },
      { credits: 1480, mats: { Mithril: 3, Cobalt: 4 } },
    ],
    passiveBonusDesc: '+8% weapon & attachment craft speed per tier; unlocks higher-tier rigs.',
    supportedCategories: ['weapon', 'mod', 'consumable', 'material'],
    queueSlotsPerTier: [1, 2, 3, 4],
  },
  {
    id: 'blast_furnace',
    name: 'Blast Furnace',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 180, mats: { Stone: 8, Coal: 4 } },
      { credits: 460, mats: { Iron: 8, Copper: 6 } },
      { credits: 980, mats: { Obsidian: 4, Titanium: 3 } },
      { credits: 1750, mats: { Uranium: 3, Mithril: 3 } },
    ],
    passiveBonusDesc: 'Refines raw ore into high-value ingots; +10% bonus yield per tier.',
    supportedCategories: ['material'],
    queueSlotsPerTier: [2, 3, 4, 6],
  },
  {
    id: 'brewing_lab',
    name: 'Brewing Lab',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 220, mats: { Quartz: 3, Copper: 4 } },
      { credits: 520, mats: { Silicon: 4, Sulfur: 4 } },
      { credits: 1080, mats: { Cobalt: 3, Gold: 3 } },
      { credits: 1820, mats: { 'Aether Shard': 2, Quartz: 6 } },
    ],
    passiveBonusDesc: 'Synthesizes serums & combat stims; +12% buff duration per tier.',
    supportedCategories: ['consumable', 'meal'],
    queueSlotsPerTier: [1, 2, 3, 4],
  },
  {
    id: 'anvil_reforger',
    name: 'Anvil Reforger',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 260, mats: { Iron: 6, Stone: 6 } },
      { credits: 620, mats: { Titanium: 4, Coal: 6 } },
      { credits: 1240, mats: { Cobalt: 4, Obsidian: 3 } },
      { credits: 2100, mats: { Mithril: 4, 'Rift Core': 1 } },
    ],
    passiveBonusDesc: 'Repairs durability & reforges attachments with lower scrap loss.',
    supportedCategories: ['weapon', 'armor', 'mod'],
    queueSlotsPerTier: [1, 2, 2, 3],
  },
  {
    id: 'arcane_table',
    name: 'Arcane Infusion Table',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 420, mats: { Quartz: 4, Gold: 2 } },
      { credits: 880, mats: { Obsidian: 4, 'Aether Shard': 1 } },
      { credits: 1580, mats: { 'Aether Shard': 3, Mithril: 2 } },
      { credits: 2600, mats: { 'Rift Core': 2, 'Aether Shard': 4 } },
    ],
    passiveBonusDesc: 'Applies & rerolls elemental weapon infusions and relic perks.',
    supportedCategories: ['infusion', 'relic', 'weapon'],
    queueSlotsPerTier: [1, 1, 2, 3],
  },
  {
    id: 'loom_tailor',
    name: 'Loom & Rig Tailor',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 240, mats: { Wood: 6, Copper: 3 } },
      { credits: 560, mats: { Silicon: 4, Iron: 6 } },
      { credits: 1120, mats: { Titanium: 4, Gold: 2 } },
      { credits: 1920, mats: { Mithril: 3, 'Aether Shard': 2 } },
    ],
    passiveBonusDesc: 'Crafts armor rigs, insulated packs, and Safe Pocket liners.',
    supportedCategories: ['armor', 'backpack'],
    queueSlotsPerTier: [1, 2, 3, 4],
  },
  {
    id: 'electronics_bench',
    name: 'Electronics Bench',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 300, mats: { Silicon: 4, Copper: 6 } },
      { credits: 720, mats: { Cobalt: 3, Silicon: 6 } },
      { credits: 1380, mats: { Titanium: 4, Uranium: 2 } },
      { credits: 2250, mats: { 'Rift Core': 1, Cobalt: 6 } },
    ],
    passiveBonusDesc: 'Assembles drone modules, auto-turret cores & contraption parts.',
    supportedCategories: ['contraption_part', 'mod'],
    queueSlotsPerTier: [1, 2, 3, 4],
  },
  {
    id: 'cooking_pot',
    name: 'Campfire & Kitchen',
    maxTier: 3,
    buildPieceId: 'campfire',
    unlockCostPerTier: [
      { credits: 0, mats: { Wood: 2, Coal: 1 } },
      { credits: 280, mats: { Stone: 6, Iron: 4 } },
      { credits: 680, mats: { Gold: 2, Quartz: 3 } },
    ],
    passiveBonusDesc: 'Simmers field rations; higher tiers improve HP/Shield restore.',
    supportedCategories: ['meal'],
    queueSlotsPerTier: [1, 2, 3],
  },
  {
    id: 'hydroponics_bay',
    name: 'Hydroponics Bay',
    maxTier: 4,
    unlockCostPerTier: [
      { credits: 260, mats: { Wood: 6, Quartz: 2 } },
      { credits: 580, mats: { Silicon: 4, Copper: 4 } },
      { credits: 1180, mats: { Cobalt: 3, Gold: 2 } },
      { credits: 1980, mats: { 'Aether Shard': 2, Titanium: 3 } },
    ],
    passiveBonusDesc: 'Cultivates medicinal herbs, spices & bio-fibers between raids.',
    supportedCategories: ['crop', 'material'],
    queueSlotsPerTier: [2, 4, 6, 9],
  },
]);

/**
 * Unified Citadel Upgrades deriving Backpack & Safe Pocket directly from
 * `systems/raidLoop.ts` (single source of truth) plus Stash, Hydroponics & Queue Speed tiers.
 */
export const CITADEL_UPGRADE_DEFS: readonly CitadelUpgradeDef[] = Object.freeze([
  // Backpack Tiers (1–4)
  ...BACKPACK_TIERS.map((t): CitadelUpgradeDef => ({
    id: `bp_${t.tier}`,
    track: 'backpack',
    tier: t.tier,
    name: `Backpack Lv.${t.tier}: ${t.label}`,
    benefit: `${t.slots} Raid Bag slots`,
    value: t.slots,
    cost: { credits: t.credits, mats: t.mats },
    prereqIds: t.tier > 1 ? [`bp_${t.tier - 1}`] : [],
  })),
  // Safe Pocket Tiers (1–3)
  ...SAFE_POCKET_TIERS.map((t): CitadelUpgradeDef => ({
    id: `sp_${t.tier}`,
    track: 'safe_pocket',
    tier: t.tier,
    name: `Safe Pocket Lv.${t.tier}: ${t.label}`,
    benefit: `${t.slots} death-protected slot(s)`,
    value: t.slots,
    cost: { credits: t.credits, mats: t.mats },
    prereqIds: t.tier > 1 ? [`sp_${t.tier - 1}`] : [],
  })),
  // Stash Expansion Tiers (1–4)
  {
    id: 'stash_1',
    track: 'stash',
    tier: 1,
    name: 'Stash Lv.1: Citadel Locker',
    benefit: '128 permanent Stash slots',
    value: 128,
    cost: { credits: 0, mats: {} },
    prereqIds: [],
  },
  {
    id: 'stash_2',
    track: 'stash',
    tier: 2,
    name: 'Stash Lv.2: Reinforced Bay',
    benefit: '192 permanent Stash slots',
    value: 192,
    cost: { credits: 480, mats: { Iron: 8, Wood: 10 } },
    prereqIds: ['stash_1'],
  },
  {
    id: 'stash_3',
    track: 'stash',
    tier: 3,
    name: 'Stash Lv.3: Armored Vault',
    benefit: '288 permanent Stash slots',
    value: 288,
    cost: { credits: 1120, mats: { Titanium: 5, Silicon: 6 } },
    prereqIds: ['stash_2'],
  },
  {
    id: 'stash_4',
    track: 'stash',
    tier: 4,
    name: 'Stash Lv.4: Chrono Archive',
    benefit: '400 permanent Stash slots',
    value: 400,
    cost: { credits: 2150, mats: { Mithril: 4, 'Aether Shard': 2 } },
    prereqIds: ['stash_3'],
  },
  // Hydroponic Plot Expansion Tiers (1–4)
  {
    id: 'hydro_1',
    track: 'hydroponics',
    tier: 1,
    name: 'Hydroponics Lv.1: Dual Planters',
    benefit: '2 active crop plots',
    value: 2,
    cost: { credits: 0, mats: {} },
    prereqIds: [],
  },
  {
    id: 'hydro_2',
    track: 'hydroponics',
    tier: 2,
    name: 'Hydroponics Lv.2: Quad Rack',
    benefit: '4 active crop plots',
    value: 4,
    cost: { credits: 440, mats: { Wood: 8, Quartz: 3 } },
    prereqIds: ['hydro_1'],
  },
  {
    id: 'hydro_3',
    track: 'hydroponics',
    tier: 3,
    name: 'Hydroponics Lv.3: Bio-Terrace',
    benefit: '6 active crop plots',
    value: 6,
    cost: { credits: 980, mats: { Silicon: 5, Gold: 3 } },
    prereqIds: ['hydro_2'],
  },
  {
    id: 'hydro_4',
    track: 'hydroponics',
    tier: 4,
    name: 'Hydroponics Lv.4: Solar Greenhouse',
    benefit: '9 active crop plots',
    value: 9,
    cost: { credits: 1780, mats: { Cobalt: 4, 'Aether Shard': 2 } },
    prereqIds: ['hydro_3'],
  },
  // Crafting Queue Speed Tiers (1–4)
  {
    id: 'queue_spd_1',
    track: 'queue_speed',
    tier: 1,
    name: 'Queue Speed Lv.1: Standard',
    benefit: '1.0x processing speed',
    value: 1.0,
    cost: { credits: 0, mats: {} },
    prereqIds: [],
  },
  {
    id: 'queue_spd_2',
    track: 'queue_speed',
    tier: 2,
    name: 'Queue Speed Lv.2: Overclocked',
    benefit: '1.25x processing speed',
    value: 1.25,
    cost: { credits: 520, mats: { Copper: 6, Silicon: 4 } },
    prereqIds: ['queue_spd_1'],
  },
  {
    id: 'queue_spd_3',
    track: 'queue_speed',
    tier: 3,
    name: 'Queue Speed Lv.3: Servo Lines',
    benefit: '1.55x processing speed',
    value: 1.55,
    cost: { credits: 1180, mats: { Titanium: 4, Cobalt: 4 } },
    prereqIds: ['queue_spd_2'],
  },
  {
    id: 'queue_spd_4',
    track: 'queue_speed',
    tier: 4,
    name: 'Queue Speed Lv.4: Chrono-Forge',
    benefit: '2.0x processing speed',
    value: 2.0,
    cost: { credits: 2240, mats: { 'Rift Core': 1, Mithril: 3 } },
    prereqIds: ['queue_spd_3'],
  },
]);

/** Declarative dependency tree tying stations, storage upgrades, and tech tiers together. */
export const UNLOCK_NODES: readonly UnlockNode[] = Object.freeze([
  {
    id: 'node_workbench_1',
    name: 'Tactical Workbench Online',
    category: 'station',
    description: 'Unlock 3x3 crafting recipes and attachment assembly.',
    prereqIds: [],
    cost: STATION_DEFS[1].unlockCostPerTier[0],
    targetId: 'workbench_3x3',
    targetTier: 1,
  },
  {
    id: 'node_furnace_1',
    name: 'Blast Furnace Online',
    category: 'station',
    description: 'Smelt raw ores into refined ingots automatically.',
    prereqIds: ['node_workbench_1'],
    cost: STATION_DEFS[2].unlockCostPerTier[0],
    targetId: 'blast_furnace',
    targetTier: 1,
  },
  {
    id: 'node_brewing_1',
    name: 'Brewing Lab Online',
    category: 'station',
    description: 'Brew combat serums and extended-duration stims.',
    prereqIds: ['node_workbench_1'],
    cost: STATION_DEFS[3].unlockCostPerTier[0],
    targetId: 'brewing_lab',
    targetTier: 1,
  },
  {
    id: 'node_anvil_1',
    name: 'Anvil Reforger Online',
    category: 'station',
    description: 'Repair gear durability and reforge attachments.',
    prereqIds: ['node_furnace_1'],
    cost: STATION_DEFS[4].unlockCostPerTier[0],
    targetId: 'anvil_reforger',
    targetTier: 1,
  },
  {
    id: 'node_electronics_1',
    name: 'Electronics Bench Online',
    category: 'station',
    description: 'Fabricate contraption parts, drone mods & turret cores.',
    prereqIds: ['node_workbench_1'],
    cost: STATION_DEFS[7].unlockCostPerTier[0],
    targetId: 'electronics_bench',
    targetTier: 1,
  },
  {
    id: 'node_loom_1',
    name: 'Loom & Rig Tailor Online',
    category: 'station',
    description: 'Tailor upgraded armor rigs & reinforced packs.',
    prereqIds: ['node_workbench_1'],
    cost: STATION_DEFS[6].unlockCostPerTier[0],
    targetId: 'loom_tailor',
    targetTier: 1,
  },
  {
    id: 'node_hydro_1',
    name: 'Hydroponics Bay Online',
    category: 'station',
    description: 'Grow herbs and bio-materials inside the Citadel.',
    prereqIds: ['node_brewing_1'],
    cost: STATION_DEFS[9].unlockCostPerTier[0],
    targetId: 'hydroponics_bay',
    targetTier: 1,
  },
  {
    id: 'node_arcane_1',
    name: 'Arcane Infusion Table',
    category: 'station',
    description: 'Infuse weapons with elemental enchantments & rerolls.',
    prereqIds: ['node_anvil_1', 'node_brewing_1'],
    cost: STATION_DEFS[5].unlockCostPerTier[0],
    targetId: 'arcane_table',
    targetTier: 1,
  },
  {
    id: 'node_bp_2',
    name: 'Tactical Rig Expansion',
    category: 'upgrade',
    description: 'Expands Raid Bag capacity to 20 slots.',
    prereqIds: [],
    cost: { credits: BACKPACK_TIERS[1].credits, mats: BACKPACK_TIERS[1].mats },
    targetId: 'bp_2',
    targetTier: 2,
  },
  {
    id: 'node_sp_2',
    name: 'Dual Alpha Safe Case',
    category: 'upgrade',
    description: 'Protects 2 high-value items through death.',
    prereqIds: [],
    cost: { credits: SAFE_POCKET_TIERS[1].credits, mats: SAFE_POCKET_TIERS[1].mats },
    targetId: 'sp_2',
    targetTier: 2,
  },
  {
    id: 'node_queue_fast',
    name: 'Automated Processing Lines',
    category: 'tech',
    description: 'Accelerates all Citadel station crafting queues by 25%.',
    prereqIds: ['node_furnace_1', 'node_electronics_1'],
    cost: { credits: 520, mats: { Copper: 6, Silicon: 4 } },
    targetId: 'queue_spd_2',
    targetTier: 2,
  },
]);

// Register cleanly into data/registry.ts extension hooks (O(1) unified lookup!)
registerExtension('stations', STATION_DEFS);
registerExtension('upgrades', CITADEL_UPGRADE_DEFS);
registerExtension('unlockNodes', UNLOCK_NODES);

export function getStationDef(id: string): StationDef | undefined {
  return getExtensionEntry<StationDef>('stations', id);
}

export function getAllStations(): StationDef[] {
  return getExtensionList<StationDef>('stations');
}

export function getCitadelUpgradeDef(id: string): CitadelUpgradeDef | undefined {
  return getExtensionEntry<CitadelUpgradeDef>('upgrades', id);
}

export function getAllCitadelUpgrades(): CitadelUpgradeDef[] {
  return getExtensionList<CitadelUpgradeDef>('upgrades');
}

export function getUnlockNodeDef(id: string): UnlockNode | undefined {
  return getExtensionEntry<UnlockNode>('unlockNodes', id);
}

export function getAllUnlockNodes(): UnlockNode[] {
  return getExtensionList<UnlockNode>('unlockNodes');
}

/**
 * Declarative dependency & affordability check for any tech-tree / station UnlockNode.
 */
export function canUnlockNode(
  nodeId: string,
  unlockedIds: ReadonlySet<string> | readonly string[],
  save: Pick<PersistentSaveData, 'credits' | 'stash'>,
): NodeUnlockCheck {
  const node = getUnlockNodeDef(nodeId);
  if (!node) {
    return {
      ok: false,
      missingPrereqs: [`unknown_node:${nodeId}`],
      missingCosts: { credits: 0, mats: {} },
    };
  }

  const owned = unlockedIds instanceof Set ? unlockedIds : new Set(unlockedIds);
  const missingPrereqs: string[] = [];
  for (let i = 0; i < node.prereqIds.length; i++) {
    const reqId = node.prereqIds[i];
    if (!owned.has(reqId)) missingPrereqs.push(reqId);
  }

  const missingCredits = Math.max(0, node.cost.credits - Math.max(0, save.credits));
  const missingMats: Partial<Record<MaterialId, number>> = {};
  for (const [mat, need] of Object.entries(node.cost.mats)) {
    const qtyNeed = need ?? 0;
    const have = save.stash[mat as MaterialId] ?? 0;
    if (have < qtyNeed) missingMats[mat as MaterialId] = qtyNeed - have;
  }

  const ok =
    missingPrereqs.length === 0 &&
    missingCredits === 0 &&
    Object.keys(missingMats).length === 0;

  return {
    ok,
    missingPrereqs,
    missingCosts: { credits: missingCredits, mats: missingMats },
  };
}
