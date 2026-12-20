import { ABILITIES, COMPANIONS, SKILL_TRACKS } from './abilities';
import { BIOMES, HOME_CITADEL_BIOME, MUTATORS } from './biomes';
import {
  BUILD_PIECES,
  FISHING_TABLE,
  MATERIALS,
  OUTPOST_PREFABS,
  RECIPES,
} from './crafting';
import { ATTACHMENTS, RARITY_COLOR, WEAPONS } from './weapons';
import { CITADEL_NPCS, CONTRACTS, DAILY_DEALS, FACTIONS } from './worldMeta';
import { BOSS_SIGNATURES } from '../systems/bossBehaviors';
import type {
  AbilityDef,
  AttachmentDef,
  BiomeDef,
  BuildPieceDef,
  ContractDef,
  FishCatchDef,
  MaterialId,
  Rarity,
  RecipeDef,
  WeaponDef,
} from '../types';
import type {
  BossEntry,
  CodexEntry,
  CompanionEntry,
  ContentRegistry,
  CropEntry,
  FactionEntry,
  ItemCategory,
  MutatorEntry,
  NpcEntry,
  PerkEntry,
  RegistryEntry,
} from '../types/omni';

export type ExtensionBucket =
  | 'items'
  | 'recipes'
  | 'enemies'
  | 'contraptionParts'
  | 'crops'
  | 'codex'
  | 'perks'
  | 'quests'
  | 'stations'
  | 'upgrades'
  | 'unlockNodes';

const _factions: FactionEntry[] = FACTIONS.map((f) => ({ id: f, name: f }));
const _companions: CompanionEntry[] = COMPANIONS.map((c) => ({
  id: c.id,
  name: c.id,
  desc: c.desc,
  cost: c.cost,
  color: c.color,
}));
const _npcs: NpcEntry[] = CITADEL_NPCS.map((n, i) => ({
  id: `npc_${i}`,
  name: n.name,
  role: n.role,
}));
const _mutators: MutatorEntry[] = MUTATORS.map((m) => ({
  id: m.id,
  name: m.name,
  desc: m.desc,
  lootMult: m.lootMult,
}));
const _bosses: BossEntry[] = Object.values(BOSS_SIGNATURES).map((def) => ({
  id: def.biomeId,
  name: def.bossName,
  def,
}));

const _crops: CropEntry[] = [];
const _perks: PerkEntry[] = [];
const _codex: CodexEntry[] = [];

const _extensions = new Map<ExtensionBucket, Map<string, RegistryEntry>>();

function ensureBucket(bucket: ExtensionBucket): Map<string, RegistryEntry> {
  let map = _extensions.get(bucket);
  if (!map) {
    map = new Map<string, RegistryEntry>();
    _extensions.set(bucket, map);
  }
  return map;
}

/**
 * Centralized read-only ContentRegistry facade wrapping constants.ts datasets
 * plus extension buckets for future Phases 2–9.
 */
export const REGISTRY: Readonly<ContentRegistry> = Object.freeze({
  biomes: Object.freeze([...BIOMES]),
  weapons: Object.freeze([...WEAPONS]),
  abilities: Object.freeze([...ABILITIES]),
  attachments: Object.freeze([...ATTACHMENTS]),
  buildPieces: Object.freeze([...BUILD_PIECES]),
  recipes: Object.freeze([...RECIPES]),
  contracts: Object.freeze([...CONTRACTS]),
  factions: Object.freeze(_factions),
  companions: Object.freeze(_companions),
  npcs: Object.freeze(_npcs),
  crops: _crops,
  fish: Object.freeze([...FISHING_TABLE]),
  mutators: Object.freeze(_mutators),
  bosses: Object.freeze(_bosses),
  perks: _perks,
  codex: _codex,
  skillTracks: Object.freeze([...SKILL_TRACKS]),
});

export const REGISTRY_EXTRAS = Object.freeze({
  homeCitadel: HOME_CITADEL_BIOME,
  outpostPrefabs: Object.freeze([...OUTPOST_PREFABS]),
  dailyDeals: Object.freeze([...DAILY_DEALS]),
});

// O(1) Map lookup indexes
const _biomeMap = new Map<string, BiomeDef>([
  [HOME_CITADEL_BIOME.id, HOME_CITADEL_BIOME],
  ...BIOMES.map((b): [string, BiomeDef] => [b.id, b]),
]);
const _weaponMap = new Map<string, WeaponDef>(WEAPONS.map((w) => [w.id, w]));
const _abilityMap = new Map<string, AbilityDef>(ABILITIES.map((a) => [a.id, a]));
const _attachmentMap = new Map<string, AttachmentDef>(ATTACHMENTS.map((a) => [a.id, a]));
const _buildPieceMap = new Map<string, BuildPieceDef>(BUILD_PIECES.map((p) => [p.id, p]));
const _recipeMap = new Map<string, RecipeDef>(RECIPES.map((r) => [r.id, r]));
const _contractMap = new Map<string, ContractDef>(CONTRACTS.map((c) => [c.id, c]));
const _fishMap = new Map<string, FishCatchDef>(FISHING_TABLE.map((f) => [f.id, f]));
const _bossMap = new Map<string, BossEntry>(_bosses.map((b) => [b.id, b]));

export function getBiome(id: string): BiomeDef | undefined {
  return _biomeMap.get(id);
}

export function getWeapon(id: string): WeaponDef | undefined {
  return _weaponMap.get(id);
}

export function getAbility(id: string): AbilityDef | undefined {
  return _abilityMap.get(id);
}

export function getAttachment(id: string): AttachmentDef | undefined {
  return _attachmentMap.get(id);
}

export function getBuildPiece(id: string): BuildPieceDef | undefined {
  return _buildPieceMap.get(id);
}

export function getRecipe(id: string): RecipeDef | undefined {
  return _recipeMap.get(id);
}

export function getContract(id: string): ContractDef | undefined {
  return _contractMap.get(id);
}

export function getFish(id: string): FishCatchDef | undefined {
  return _fishMap.get(id);
}

export function getBossEntry(biomeId: string): BossEntry | undefined {
  return _bossMap.get(biomeId);
}

export interface ItemMeta {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  maxStack: number;
  value: number;
  color: string;
}

export function getMaxStackForCategory(category: ItemCategory): number {
  switch (category) {
    case 'material':
    case 'crop':
      return 99;
    case 'consumable':
    case 'meal':
    case 'contraption_part':
      return 20;
    case 'relic':
    case 'fish':
    case 'trophy':
    case 'keycard':
      return 5;
    case 'weapon':
    case 'armor':
    case 'mod':
    case 'blueprint':
    default:
      return 1;
  }
}

const _itemMetaMap = new Map<string, ItemMeta>();

function seedItemMeta() {
  // Materials
  for (const m of Object.values(MATERIALS)) {
    _itemMetaMap.set(m.id, {
      id: m.id,
      name: m.id,
      category: 'material',
      rarity: m.rarity,
      maxStack: getMaxStackForCategory('material'),
      value: m.value,
      color: m.color,
    });
  }

  // Consumables & Cooked Meals
  for (const r of RECIPES) {
    if (r.category !== 'consumable' && r.category !== 'meal') continue;
    let estValue = 40;
    for (const [mat, qty] of Object.entries(r.inputs)) {
      const mDef = MATERIALS[mat as MaterialId];
      if (mDef && qty) estValue += mDef.value * qty;
    }
    const rarity: Rarity = r.id === 'meal_chrono_feast' ? 'Rift-Mythic' : r.category === 'meal' ? 'Uncommon' : 'Common';
    _itemMetaMap.set(r.id, {
      id: r.id,
      name: r.name,
      category: r.category,
      rarity,
      maxStack: getMaxStackForCategory(r.category),
      value: Math.round(estValue * 1.15),
      color: r.category === 'meal' ? '#fbbf24' : '#4ade80',
    });
  }

  // Weapons
  for (const w of WEAPONS) {
    _itemMetaMap.set(w.id, {
      id: w.id,
      name: w.name,
      category: 'weapon',
      rarity: w.rarity,
      maxStack: getMaxStackForCategory('weapon'),
      value: w.cost > 0 ? w.cost : 120,
      color: RARITY_COLOR[w.rarity],
    });
  }

  // Attachments / Mods
  for (const a of ATTACHMENTS) {
    _itemMetaMap.set(a.id, {
      id: a.id,
      name: a.name,
      category: 'mod',
      rarity: a.slot === 'ammo' ? 'Rare' : 'Uncommon',
      maxStack: getMaxStackForCategory('mod'),
      value: a.slot === 'optic' ? 220 : 180,
      color: a.color,
    });
  }

  // Rare Fish
  for (const f of FISHING_TABLE) {
    _itemMetaMap.set(f.id, {
      id: f.id,
      name: f.name,
      category: 'fish',
      rarity: f.rarity,
      maxStack: getMaxStackForCategory('fish'),
      value: f.credits,
      color: f.color,
    });
    if (f.trophy) {
      _itemMetaMap.set(f.trophy, {
        id: f.trophy,
        name: f.trophy,
        category: 'trophy',
        rarity: f.rarity,
        maxStack: getMaxStackForCategory('trophy'),
        value: Math.round(f.credits * 0.65),
        color: f.color,
      });
    }
  }

  // Boss Trophy Relics
  for (const b of Object.values(BOSS_SIGNATURES)) {
    _itemMetaMap.set(b.trophyName, {
      id: b.trophyName,
      name: b.trophyName,
      category: 'trophy',
      rarity: 'Rift-Mythic',
      maxStack: getMaxStackForCategory('trophy'),
      value: b.trophyValue,
      color: RARITY_COLOR['Rift-Mythic'],
    });
  }

  // Relics & Keycards
  _itemMetaMap.set('Vault Data Core', {
    id: 'Vault Data Core',
    name: 'Vault Data Core',
    category: 'relic',
    rarity: 'Legendary',
    maxStack: getMaxStackForCategory('relic'),
    value: 520,
    color: RARITY_COLOR.Legendary,
  });
  _itemMetaMap.set('keycard_vault', {
    id: 'keycard_vault',
    name: 'Vault Keycard',
    category: 'keycard',
    rarity: 'Rare',
    maxStack: getMaxStackForCategory('keycard'),
    value: 300,
    color: RARITY_COLOR.Rare,
  });
  _itemMetaMap.set('credits', {
    id: 'credits',
    name: 'Credits',
    category: 'relic',
    rarity: 'Uncommon',
    maxStack: 999999,
    value: 1,
    color: '#fbbf24',
  });
}

seedItemMeta();

/** Lightweight O(1) metadata lookup covering materials, gear, meals, relics, keycards, fish & trophies. */
export function getItemMeta(itemId: string): ItemMeta {
  const known = _itemMetaMap.get(itemId);
  if (known) return known;

  const ext = _extensions.get('items')?.get(itemId);
  if (ext) {
    const cat = (typeof ext.category === 'string' ? ext.category : 'material') as ItemCategory;
    const rarity = (typeof ext.rarity === 'string' ? ext.rarity : 'Common') as Rarity;
    return {
      id: ext.id,
      name: typeof ext.name === 'string' ? ext.name : ext.id,
      category: cat,
      rarity,
      maxStack: typeof ext.maxStack === 'number' ? ext.maxStack : getMaxStackForCategory(cat),
      value: typeof ext.value === 'number' ? ext.value : 0,
      color: typeof ext.color === 'string' ? ext.color : RARITY_COLOR[rarity] ?? '#cbd5e1',
    };
  }

  return {
    id: itemId,
    name: itemId,
    category: 'material',
    rarity: 'Common',
    maxStack: getMaxStackForCategory('material'),
    value: 10,
    color: '#cbd5e1',
  };
}

/**
 * Safe extension registration hook for Phases 2–9 modular `data/` files.
 * Prevents silently clobbering core IDs unless `overwrite` is explicitly true.
 */
export function registerExtension<T extends RegistryEntry>(
  bucket: ExtensionBucket,
  entries: readonly T[],
  overwrite = false,
): number {
  const map = ensureBucket(bucket);
  let added = 0;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || typeof entry.id !== 'string' || !entry.id) continue;
    if (!overwrite && map.has(entry.id)) continue;
    map.set(entry.id, entry);
    added += 1;

    if (bucket === 'crops' && !_crops.some((c) => c.id === entry.id)) {
      _crops.push(entry as unknown as CropEntry);
    } else if (bucket === 'perks' && !_perks.some((p) => p.id === entry.id)) {
      _perks.push(entry as unknown as PerkEntry);
    } else if (bucket === 'codex' && !_codex.some((c) => c.id === entry.id)) {
      _codex.push(entry as unknown as CodexEntry);
    }
  }
  return added;
}

export function getExtensionEntry<T extends RegistryEntry = RegistryEntry>(
  bucket: ExtensionBucket,
  id: string,
): T | undefined {
  return _extensions.get(bucket)?.get(id) as T | undefined;
}

export function getExtensionList<T extends RegistryEntry = RegistryEntry>(
  bucket: ExtensionBucket,
): T[] {
  const map = _extensions.get(bucket);
  return map ? (Array.from(map.values()) as T[]) : [];
}

export function getRegistryCounts(): Record<string, number> {
  return {
    biomes: REGISTRY.biomes.length,
    weapons: REGISTRY.weapons.length,
    abilities: REGISTRY.abilities.length,
    attachments: REGISTRY.attachments.length,
    buildPieces: REGISTRY.buildPieces.length,
    recipes: REGISTRY.recipes.length,
    contracts: REGISTRY.contracts.length,
    factions: REGISTRY.factions.length,
    companions: REGISTRY.companions.length,
    npcs: REGISTRY.npcs.length,
    crops: REGISTRY.crops.length,
    fish: REGISTRY.fish.length,
    mutators: REGISTRY.mutators.length,
    bosses: REGISTRY.bosses.length,
    perks: REGISTRY.perks.length,
    codex: REGISTRY.codex.length,
    extItems: _extensions.get('items')?.size ?? 0,
    extRecipes: _extensions.get('recipes')?.size ?? 0,
    extEnemies: _extensions.get('enemies')?.size ?? 0,
    extContraptionParts: _extensions.get('contraptionParts')?.size ?? 0,
    extQuests: _extensions.get('quests')?.size ?? 0,
    stations: _extensions.get('stations')?.size ?? 0,
    upgrades: _extensions.get('upgrades')?.size ?? 0,
    unlockNodes: _extensions.get('unlockNodes')?.size ?? 0,
  };
}
