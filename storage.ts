import { FACTIONS, MATERIAL_LIST, SKILL_TRACKS } from './constants';
import { DEFAULT_STARTER_ARMOR_IDS } from './systems/armorEngine';
import { createEmptyBrewingState } from './systems/brewingEngine';
import {
  createSaveBackup,
  createSaveEnvelope,
  CURRENT_SCHEMA_VERSION,
  hasSaveBackup,
  readSaveEnvelope,
  writeSaveEnvelope,
} from './systems/saveSchema';
import { createEmptySmeltingState } from './systems/smeltingEngine';
import type { FactionId, MaterialId, PersistentSaveData, SkillTrack } from './types';
import type { SaveSchemaMeta } from './types/omni';

let _currentMeta: Partial<SaveSchemaMeta> | undefined;

export function createDefaultSave(): PersistentSaveData {
  const stash = {} as Record<MaterialId, number>;
  for (const m of MATERIAL_LIST) stash[m.id] = 0;
  stash.Wood = 24;
  stash.Stone = 18;
  stash.Coal = 8;
  stash.Copper = 10;
  stash.Iron = 10;
  stash.Sulfur = 4;
  stash.Silicon = 4;
  stash.Quartz = 2;

  const skills = {} as Record<SkillTrack, { level: number; xp: number }>;
  for (const s of SKILL_TRACKS) skills[s] = { level: 1, xp: 0 };

  const factionRep = {} as Record<FactionId, number>;
  for (const f of FACTIONS) factionRep[f] = 0;

  return {
    credits: 850,
    essence: 24,
    stash,
    consumables: { medkit: 5, shield_cell: 4, speed_serum: 2, meal_rift_stew: 2 },
    unlockedAbilities: ['phase_blink', 'void_vortex', 'recon_pulse', 'orbital_strike'],
    equippedAbilities: {
      movement: 'phase_blink',
      tactical: 'void_vortex',
      utility: 'recon_pulse',
      ultimate: 'orbital_strike',
    },
    unlockedWeapons: ['ar_vanguard', 'sg_breach', 'pistol_volt', 'tool_chrono'],
    equippedWeaponId: 'ar_vanguard',
    insuredWeaponId: 'ar_vanguard',
    weaponMods: {},
    weaponInfusions: {},
    weaponEnchantLevels: {},
    enchantRollCounts: {},
    skills,
    factionRep,
    npcs: ['Vex (Armorer)', 'Kora (Chef)'],
    companion: 'Robo-Dog',
    trophies: [],
    blueprints: ['Field Medkit', 'Auto-Turret'],
    citadelBuilds: [],
    bestExtractValue: 0,
    totalExtractions: 0,
    totalKills: 0,
    bossKills: 0,
    backpackTier: 1,
    safePocketTier: 1,
    toolTier: 1,
    safePocket: [],
    pinnedGoalId: null,
    smelting: createEmptySmeltingState(),
    weaponDurability: {},
    brewing: createEmptyBrewingState(),
    craftedArmor: [...DEFAULT_STARTER_ARMOR_IDS],
    equippedArmor: {
      helm: DEFAULT_STARTER_ARMOR_IDS[0],
      chest: DEFAULT_STARTER_ARMOR_IDS[1],
      boots: DEFAULT_STARTER_ARMOR_IDS[2],
    },
    droneInventory: {},
    customBlueprints: [],
  };
}

export function loadSaveData(): PersistentSaveData {
  const envelope = readSaveEnvelope(createDefaultSave);
  _currentMeta = envelope.meta;
  return envelope.data;
}

export function persistSaveData(data: PersistentSaveData): void {
  const envelope = createSaveEnvelope(data, {
    ..._currentMeta,
    raidCount: Math.max(_currentMeta?.raidCount ?? 0, data.totalExtractions),
  });
  _currentMeta = envelope.meta;
  writeSaveEnvelope(envelope);
}

export function backupSaveData(data?: PersistentSaveData): boolean {
  return createSaveBackup(data);
}

export interface SaveInspectorInfo {
  schemaVersion: number;
  lastMigratedAt: string;
  playTimeSec: number;
  raidCount: number;
  hasBackup: boolean;
}

export function getSaveInspectorInfo(): SaveInspectorInfo {
  return {
    schemaVersion: _currentMeta?.schemaVersion ?? CURRENT_SCHEMA_VERSION,
    lastMigratedAt: _currentMeta?.lastMigratedAt ?? '',
    playTimeSec: _currentMeta?.playTimeSec ?? 0,
    raidCount: _currentMeta?.raidCount ?? 0,
    hasBackup: hasSaveBackup(),
  };
}

export function addSkillXp(
  save: PersistentSaveData,
  track: SkillTrack,
  amount: number,
): PersistentSaveData {
  const prev = save.skills[track] ?? { level: 1, xp: 0 };
  let xp = prev.xp + Math.round(amount);
  let level = prev.level;
  let need = level * 140;
  while (xp >= need) {
    xp -= need;
    level += 1;
    need = level * 140;
  }
  return {
    ...save,
    skills: {
      ...save.skills,
      [track]: { level, xp },
    },
  };
}
