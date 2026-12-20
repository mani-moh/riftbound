import type {
  AbilityDef,
  AttachmentDef,
  BiomeDef,
  BuildPieceDef,
  CompanionType,
  ContractDef,
  ElementType,
  ExtractBeaconType,
  FactionId,
  FishCatchDef,
  MaterialId,
  MutatorId,
  PerfTier,
  Rarity,
  RecipeDef,
  SkillTrack,
  WeaponDef,
} from '../types';
import type { BossAttackId, BossSignatureDef } from '../systems/bossBehaviors';

/** Forward-compatible canonical item identifier across all Omni-Expansion phases. */
export type OmniItemId = string;

export type ItemCategory =
  | 'material'
  | 'weapon'
  | 'armor'
  | 'consumable'
  | 'meal'
  | 'relic'
  | 'blueprint'
  | 'fish'
  | 'crop'
  | 'mod'
  | 'keycard'
  | 'contraption_part'
  | 'trophy';

export interface ItemStack {
  id: OmniItemId;
  qty: number;
  rarity: Rarity;
  category?: ItemCategory;
  durability?: number;
  maxDurability?: number;
  meta?: Record<string, string | number | boolean>;
}

export interface InventoryContainer {
  id: string;
  label: string;
  capacity: number;
  atRisk: boolean;
  items: ItemStack[];
}

/** Base metadata interface shared by every registry entry and future extension record. */
export interface RegistryEntry {
  id: string;
  name?: string;
  label?: string;
  category?: string;
  tags?: string[];
  [key: string]: unknown;
}

export interface CropEntry extends RegistryEntry {
  id: string;
  name: string;
  growthSec: number;
  yieldMaterial?: MaterialId;
  yieldQty?: number;
  rarity: Rarity;
}

export interface PerkEntry extends RegistryEntry {
  id: string;
  name: string;
  source: 'trophy' | 'skill' | 'faction' | 'armor' | 'codex';
  description: string;
  statKey: string;
  value: number;
}

export interface CodexEntry extends RegistryEntry {
  id: string;
  title: string;
  section: 'biomes' | 'bosses' | 'enemies' | 'weapons' | 'materials' | 'lore' | 'fish' | 'recipes';
  summary: string;
  unlocked?: boolean;
}

export interface FactionEntry extends RegistryEntry {
  id: FactionId;
  name: FactionId;
}

export interface CompanionEntry extends RegistryEntry {
  id: CompanionType;
  name: CompanionType;
  desc: string;
  cost: number;
  color: string;
}

export interface NpcEntry extends RegistryEntry {
  id: string;
  name: string;
  role: string;
}

export interface MutatorEntry extends RegistryEntry {
  id: MutatorId;
  name: string;
  desc: string;
  lootMult: number;
}

export interface BossEntry extends RegistryEntry {
  id: string;
  name: string;
  def: BossSignatureDef;
}

export interface ContentRegistry {
  biomes: readonly BiomeDef[];
  weapons: readonly WeaponDef[];
  abilities: readonly AbilityDef[];
  attachments: readonly AttachmentDef[];
  buildPieces: readonly BuildPieceDef[];
  recipes: readonly RecipeDef[];
  contracts: readonly ContractDef[];
  factions: readonly FactionEntry[];
  companions: readonly CompanionEntry[];
  npcs: readonly NpcEntry[];
  crops: readonly CropEntry[];
  fish: readonly FishCatchDef[];
  mutators: readonly MutatorEntry[];
  bosses: readonly BossEntry[];
  perks: readonly PerkEntry[];
  codex: readonly CodexEntry[];
  skillTracks: readonly SkillTrack[];
}

export interface SaveSchemaMeta {
  schemaVersion: 2;
  lastMigratedAt: string;
  playTimeSec: number;
  raidCount: number;
}

/** Strongly typed event payloads for systems/eventBus.ts. */
export interface GameEventMap {
  'raid:start': { biomeId: string; isCitadel: boolean; difficulty: string; mutators: MutatorId[] };
  'raid:end': { biomeId: string; extracted: boolean; peakHeat: number; durationSec: number; bankedValue?: number; lostValue?: number };
  'combat:hit': { enemyId: string; damage: number; element: ElementType; crit: boolean; weakpoint: boolean; shieldBroken: boolean };
  'combat:shield_break': { enemyId: string; enemyName: string; element: ElementType; damage: number };
  'combat:reaction': { enemyId: string; reactionName: string; bonusDamage: number; primedElement: ElementType; triggerElement: ElementType };
  'combat:enemy_kill': { enemyId: string; enemyName: string; kind: string; faction: string; isBoss: boolean; biomeId: string; streak: number; heatLevel: number };
  'combat:player_death': { biomeId: string; peakHeat: number; duringExtract: boolean; timeInRaid: number };
  'boss:intro': { biomeId: string; bossName: string; maxPhase: number };
  'boss:phase': { biomeId: string; bossName: string; phase: number; maxPhase: number; hpRatio: number };
  'boss:attack': { biomeId: string; bossName: string; attackId: BossAttackId; phase: number };
  'heat:change': { previousLevel: number; level: number; label: string; score: number };
  'loot:collected': { kind: string; label: string; amount: number; value: number; material?: MaterialId; atRisk: boolean };
  'harvest:hit': { nodeId: string; material: MaterialId; toolTier: number; requiredTier: number; canHarvest: boolean; damage: number; destroyed: boolean; autoSmelted: boolean; veinBonus: boolean };
  'salvage:broken': { propId: string; archetype: string; biomeId: string; stage: number; dropsCount: number; bonusCredits: number; shockBurst: boolean; xp: number };
  'vault:hacked': { vaultId: string; biomeId: string; heatLevel: number };
  'craft:complete': { recipeId: string; recipeName: string; station: string; category: string; gridSize?: 2 | 3; qty?: number; source?: 'citadel' | 'raid' };
  'smelt:fuel_added': { fuelId: string; burnSec: number; speedMult: number; highTemp: boolean };
  'smelt:queued': { recipeId: string; recipeName: string; qty: number; fuelId: string | null; source: 'citadel' | 'raid' };
  'smelt:claimed': { totalItems: number; items: Record<string, number>; source: 'citadel' | 'raid'; xp: number };
  'anvil:repair': { weaponId: string; amount: number; costCredits: number; bulk?: boolean };
  'anvil:temper': { weaponId: string; fromTier: number; toTier: number; credits: number };
  'brew:queued': { recipeId: string; potionName: string; qty: number; concentrated: boolean; source: 'citadel' | 'raid' };
  'brew:claimed': { totalItems: number; items: Record<string, number>; source: 'citadel' | 'raid'; xp: number };
  'potion:drunk': { potionId: string; potionName: string; concentrated: boolean; durationSec: number; activeCount: number };
  'enchant:applied': { weaponId: string; infusionId: string; level: number; bonusInfusion?: string; essenceCost: number; tier: string };
  'enchant:upgraded': { weaponId: string; infusionId: string; fromLevel: number; toLevel: number; essenceCost: number };
  'enchant:rerolled': { weaponId: string; rollCount: number; essenceCost: number };
  'enchant:disenchanted': { weaponId: string; infusionId: string; level: number; refundEssence: number };
  'armor:crafted': { pieceId: string; setId: string; slot: string; name: string; credits: number };
  'armor:equipped': { pieceId: string | null; slot: string; setBonusActive: string | null };
  'drone:crafted': { itemId: string; name: string; kind: 'drone' | 'gadget'; credits: number };
  'drone:deployed': { droneId: string; tierId: string; name: string; batterySec: number; activeCount: number };
  'drone:harvested': { droneId: string; tierId: string; targetKind: 'node' | 'salvage' | 'vault_ping'; material?: MaterialId; amount?: number };
  'drone:expired': { droneId: string; tierId: string; name: string };
  'gadget:used': { gadgetId: string; name: string; biomeId: string };
  'build:placed': { buildId: string; type: string; theme: string; x: number; y: number; z: number; isCitadel: boolean };
  'build:upgraded': { buildId: string; type: string; fromTheme: string; toTheme: string; action: 'upgrade' | 'repair' | 'repaint'; newMaxHp: number; isCitadel: boolean };
  'build:dismantled': { buildId: string; type: string; isCitadel: boolean; collapsedCount: number; refundCount: number };
  'build:collapsed': { rootBuildId: string; collapsedCount: number; biomeId: string };
  'build:door_toggle': { buildId: string; open: boolean; isCitadel: boolean };
  'build:zipline': { fromId: string; toId: string; dist: number; isCitadel: boolean };
  'blueprint:captured': { id: string; name: string; pieceCount: number; footprint: [number, number]; isCitadel: boolean };
  'blueprint:stamped': { id: string; name: string; pieceCount: number; x: number; y: number; z: number; isCitadel: boolean };
  'power:grid_changed': { networkCount: number; generatedW: number; consumedW: number; status: 'overclocked' | 'brownout' | 'offline'; linkCount: number; isCitadel: boolean };
  'contraption:mounted': { seatId: string; pieceCount: number; mass: number; wheels: number; thrusters: number; batteryCapacity: number; isCitadel: boolean };
  'contraption:dismounted': { seatId: string; x: number; y: number; z: number; batteryLeft: number; isCitadel: boolean };
  'contraption:ram_hit': { targetKind: 'enemy' | 'salvage'; targetId: string; speedMs: number; damage: number; hasBumper: boolean; boosting: boolean; biomeId: string };
  'contraption:turret_fired': { turretCount: number; damage: number; batteryCost: number; hitEnemyId: string | null; biomeId: string };
  'contraption:drill_harvest': { targetKind: 'node' | 'salvage'; targetId: string; effectiveTier: number; damage: number; destroyed: boolean; biomeId: string };
  'contraption:garage_action': { action: 'repair' | 'repaint' | 'recall' | 'save_blueprint'; seatId: string; role: string; pieceCount: number; theme?: string; isCitadel: boolean };
  'extract:started': { biomeId: string; beaconType: ExtractBeaconType; holdSeconds: number; fortified: boolean };
  'extract:complete': { biomeId: string; beaconType: ExtractBeaconType; fortified: boolean; heatLevel: number; timeInRaid: number };
  'quest:progress': { contractId: string; objectiveType: string; progress: number; target: number; completed: boolean };
  'fishing:catch': { fishId: string; fishName: string; rarity: Rarity; perfect: boolean; biomeId: string };
  'cooking:complete': { recipeId: string; recipeName: string; eatenNow: boolean };
  'inventory:add': { containerId: string; itemId: string; qty: number; overflow: number };
  'inventory:remove': { containerId: string; itemId: string; qty: number };
  'inventory:transfer': { srcId: string; dstId: string; itemId: string; qty: number; overflow: number };
  'progression:evaluated': { nodeId: string; kind: 'station' | 'upgrade' | 'node' | 'goal'; ok: boolean; missingCredits: number; missingMatCount: number };
  'progression:unlocked': { nodeId: string; kind: 'station' | 'upgrade' | 'node' | 'goal'; title: string; tier?: number };
  'interaction:trigger': { id: string; kind: string; label: string; biomeId: string; locked?: boolean };
  'save:loaded': { schemaVersion: number; migratedFrom: number | null; usedBackup: boolean };
  'save:written': { schemaVersion: number; byteSize: number; timestamp: number };
}

export interface PerfTelemetry {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  activeEnemies: number;
  activeVfx: number;
  activeProjectiles: number;
  pooledReuseHits: number;
  biomeId: string;
  qualityTier: PerfTier;
}
