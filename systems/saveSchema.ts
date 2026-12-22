import { getWeapon } from '../data/registry';
import type { PersistentSaveData } from '../types';
import type { SaveSchemaMeta } from '../types/omni';
import { migrateCraftedArmor, migrateEquippedArmor } from './armorEngine';
import { migrateCustomBlueprints } from './blueprintEngine';
import { migrateBrewingState } from './brewingEngine';
import { migrateDroneInventory } from './droneEngine';
import { migrateWeaponDurability } from './durabilityEngine';
import { migrateRollCounts, migrateWeaponEnchantLevels } from './enchantingEngine';
import { eventBus } from './eventBus';
import { migrateSmeltingState } from './smeltingEngine';

export const CURRENT_SCHEMA_VERSION = 2;
export const SAVE_KEY = 'riftbound_omni_extraction_save_v1';
export const BACKUP_SAVE_KEY = 'riftbound_save_backup';

export interface SaveEnvelope {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  meta: SaveSchemaMeta;
  data: PersistentSaveData;
}

export interface MigrationResult {
  envelope: SaveEnvelope;
  migratedFrom: number | null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeParseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function safeStringify(value: unknown): string | null {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

function mergePersistentData(
  rawData: Record<string, unknown>,
  fallback: PersistentSaveData,
): PersistentSaveData {
  const parsed = rawData as Partial<PersistentSaveData>;
  const safeNum = (v: unknown, def: number, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? v : def;

  const totalExtractions = safeNum(parsed.totalExtractions, fallback.totalExtractions, 0);
  const totalKills = safeNum(parsed.totalKills, fallback.totalKills, 0);
  const bossKills = safeNum(parsed.bossKills, fallback.bossKills, 0);
  // Migrate missing toolTier generously for progressed returning saves, Tier 1 for fresh saves.
  const inferredToolTier =
    totalExtractions >= 3 || totalKills >= 25 || bossKills >= 1
      ? 3
      : totalExtractions >= 1 || totalKills >= 8
        ? 2
        : 1;
  const toolTier =
    typeof parsed.toolTier === 'number' && Number.isFinite(parsed.toolTier)
      ? Math.max(1, Math.min(6, Math.floor(parsed.toolTier)))
      : inferredToolTier;

  const craftedArmor = migrateCraftedArmor(parsed.craftedArmor);
  const equippedArmor = migrateEquippedArmor(parsed.equippedArmor, craftedArmor);

  return {
    ...fallback,
    ...parsed,
    credits: safeNum(parsed.credits, fallback.credits, 0),
    essence: safeNum(parsed.essence, fallback.essence, 0),
    bestExtractValue: safeNum(parsed.bestExtractValue, fallback.bestExtractValue, 0),
    totalExtractions,
    totalKills,
    bossKills,
    stash: { ...fallback.stash, ...(isPlainObject(parsed.stash) ? parsed.stash : {}) },
    consumables: {
      ...fallback.consumables,
      ...(isPlainObject(parsed.consumables) ? parsed.consumables : {}),
    },
    unlockedAbilities: Array.isArray(parsed.unlockedAbilities) && parsed.unlockedAbilities.length > 0
      ? parsed.unlockedAbilities
      : fallback.unlockedAbilities,
    equippedAbilities: {
      ...fallback.equippedAbilities,
      ...(isPlainObject(parsed.equippedAbilities) ? parsed.equippedAbilities : {}),
    },
    unlockedWeapons: Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
      ? parsed.unlockedWeapons
      : fallback.unlockedWeapons,
    equippedWeaponId: typeof parsed.equippedWeaponId === 'string' && parsed.equippedWeaponId
      ? parsed.equippedWeaponId
      : fallback.equippedWeaponId,
    insuredWeaponId: typeof parsed.insuredWeaponId === 'string' && parsed.insuredWeaponId
      ? parsed.insuredWeaponId
      : fallback.insuredWeaponId,
    weaponMods: isPlainObject(parsed.weaponMods) ? (parsed.weaponMods as PersistentSaveData['weaponMods']) : {},
    weaponInfusions: isPlainObject(parsed.weaponInfusions)
      ? (parsed.weaponInfusions as PersistentSaveData['weaponInfusions'])
      : {},
    weaponEnchantLevels: migrateWeaponEnchantLevels(
      parsed.weaponEnchantLevels,
      parsed.weaponInfusions,
    ),
    enchantRollCounts: migrateRollCounts(parsed.enchantRollCounts),
    skills: { ...fallback.skills, ...(isPlainObject(parsed.skills) ? parsed.skills : {}) },
    factionRep: { ...fallback.factionRep, ...(isPlainObject(parsed.factionRep) ? parsed.factionRep : {}) },
    npcs: Array.isArray(parsed.npcs) ? parsed.npcs : fallback.npcs,
    companion: typeof parsed.companion === 'string' ? (parsed.companion as PersistentSaveData['companion']) : fallback.companion,
    trophies: Array.isArray(parsed.trophies) ? parsed.trophies : fallback.trophies,
    blueprints: Array.isArray(parsed.blueprints) ? parsed.blueprints : fallback.blueprints,
    citadelBuilds: Array.isArray(parsed.citadelBuilds) ? parsed.citadelBuilds : [],
    backpackTier: safeNum(parsed.backpackTier, 1, 1),
    safePocketTier: safeNum(parsed.safePocketTier, 1, 1),
    toolTier,
    safePocket: Array.isArray(parsed.safePocket) ? parsed.safePocket : [],
    pinnedGoalId: typeof parsed.pinnedGoalId === 'string' ? parsed.pinnedGoalId : null,
    smelting: migrateSmeltingState(parsed.smelting),
    weaponDurability: migrateWeaponDurability(
      parsed.weaponDurability,
      (id) => getWeapon(id)?.rarity,
    ),
    brewing: migrateBrewingState(parsed.brewing),
    craftedArmor,
    equippedArmor,
    droneInventory: migrateDroneInventory(parsed.droneInventory),
    customBlueprints: migrateCustomBlueprints(parsed.customBlueprints),
  };
}

export function createSaveEnvelope(
  data: PersistentSaveData,
  prevMeta?: Partial<SaveSchemaMeta>,
): SaveEnvelope {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    meta: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastMigratedAt: prevMeta?.lastMigratedAt ?? new Date().toISOString(),
      playTimeSec: typeof prevMeta?.playTimeSec === 'number' && Number.isFinite(prevMeta.playTimeSec) ? prevMeta.playTimeSec : 0,
      raidCount: typeof prevMeta?.raidCount === 'number' && Number.isFinite(prevMeta.raidCount) ? prevMeta.raidCount : data.totalExtractions,
    },
    data,
  };
}

/**
 * Deterministic save migrator: upgrades v0/v1 raw objects OR older schema envelopes
 * into the v2 SaveEnvelope without discarding any existing player progress.
 */
export function migrateSave(
  raw: unknown,
  defaultFactory: () => PersistentSaveData,
): MigrationResult {
  const fallback = defaultFactory();
  const nowIso = new Date().toISOString();

  if (!isPlainObject(raw)) {
    return {
      envelope: createSaveEnvelope(fallback, { lastMigratedAt: nowIso, playTimeSec: 0, raidCount: 0 }),
      migratedFrom: null,
    };
  }

  // Case A: Already a versioned envelope (schemaVersion >= 1)
  if (typeof raw.schemaVersion === 'number' && isPlainObject(raw.data)) {
    const srcVer = raw.schemaVersion;
    const rawMeta = isPlainObject(raw.meta) ? (raw.meta as Partial<SaveSchemaMeta>) : undefined;
    const mergedData = mergePersistentData(raw.data, fallback);
    return {
      envelope: createSaveEnvelope(mergedData, {
        lastMigratedAt: srcVer < CURRENT_SCHEMA_VERSION ? nowIso : (rawMeta?.lastMigratedAt ?? nowIso),
        playTimeSec: rawMeta?.playTimeSec ?? 0,
        raidCount: Math.max(rawMeta?.raidCount ?? 0, mergedData.totalExtractions),
      }),
      migratedFrom: srcVer < CURRENT_SCHEMA_VERSION ? srcVer : null,
    };
  }

  // Case B: Legacy v0/v1 flat PersistentSaveData object
  const mergedData = mergePersistentData(raw, fallback);
  const detectedVersion = typeof raw.backpackTier === 'number' ? 1 : 0;
  return {
    envelope: createSaveEnvelope(mergedData, {
      lastMigratedAt: nowIso,
      playTimeSec: 0,
      raidCount: mergedData.totalExtractions,
    }),
    migratedFrom: detectedVersion,
  };
}

function getLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Quota-safe write helper with optional rolling backup snapshot. */
function safeWriteRaw(key: string, serialized: string): boolean {
  const ls = getLocalStorage();
  if (!ls) return false;
  try {
    ls.setItem(key, serialized);
    return true;
  } catch {
    // Attempt cleanup of non-critical backup key on quota pressure before retrying primary key.
    if (key === SAVE_KEY) {
      try {
        ls.removeItem(BACKUP_SAVE_KEY);
        ls.setItem(key, serialized);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

/** Read-only check indicating whether a backup snapshot exists in localStorage. */
export function hasSaveBackup(): boolean {
  const ls = getLocalStorage();
  if (!ls) return false;
  try {
    return Boolean(ls.getItem(BACKUP_SAVE_KEY));
  } catch {
    return false;
  }
}

/** Store a clean backup snapshot of the current primary save under `riftbound_save_backup`. */
export function createSaveBackup(data?: PersistentSaveData): boolean {
  const ls = getLocalStorage();
  if (!ls) return false;
  if (data) {
    const serialized = safeStringify(createSaveEnvelope(data));
    return serialized ? safeWriteRaw(BACKUP_SAVE_KEY, serialized) : false;
  }
  try {
    const existing = ls.getItem(SAVE_KEY);
    if (!existing) return false;
    return safeWriteRaw(BACKUP_SAVE_KEY, existing);
  } catch {
    return false;
  }
}

/** Load and migrate the backup snapshot if primary save is missing or corrupted. */
export function restoreSaveBackup(defaultFactory: () => PersistentSaveData): SaveEnvelope | null {
  const ls = getLocalStorage();
  if (!ls) return null;
  try {
    const parsed = safeParseJson(ls.getItem(BACKUP_SAVE_KEY));
    if (!parsed) return null;
    return migrateSave(parsed, defaultFactory).envelope;
  } catch {
    return null;
  }
}

/** Read, parse, migrate, and (when upgraded) persist the v2 save envelope safely. */
export function readSaveEnvelope(defaultFactory: () => PersistentSaveData): SaveEnvelope {
  const ls = getLocalStorage();
  if (!ls) {
    return createSaveEnvelope(defaultFactory());
  }

  let usedBackup = false;
  let migratedFrom: number | null = null;
  let rawStr: string | null = null;

  try {
    rawStr = ls.getItem(SAVE_KEY);
  } catch {
    rawStr = null;
  }

  const parsedPrimary = safeParseJson(rawStr);
  let envelope: SaveEnvelope;

  if (parsedPrimary) {
    const result = migrateSave(parsedPrimary, defaultFactory);
    envelope = result.envelope;
    migratedFrom = result.migratedFrom;
    if (migratedFrom !== null && rawStr) {
      // Preserve pre-migration raw string in backup before upgrading primary save.
      safeWriteRaw(BACKUP_SAVE_KEY, rawStr);
      writeSaveEnvelope(envelope);
    }
  } else {
    const backup = rawStr ? restoreSaveBackup(defaultFactory) : null;
    if (backup) {
      envelope = backup;
      usedBackup = true;
    } else {
      envelope = createSaveEnvelope(defaultFactory());
    }
  }

  eventBus.emit('save:loaded', {
    schemaVersion: envelope.schemaVersion,
    migratedFrom,
    usedBackup,
  });

  return envelope;
}

export function writeSaveEnvelopeKeepingBackup(envelope: SaveEnvelope): boolean {
  const serialized = safeStringify(envelope);
  const ls = getLocalStorage();
  if (!serialized || !ls) return false;
  try {
    ls.setItem(SAVE_KEY, serialized);
    eventBus.emit('save:written', {
      schemaVersion: envelope.schemaVersion,
      byteSize: serialized.length,
      timestamp: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

/** Persist a v2 SaveEnvelope safely with quota protection and event emission. */
export function writeSaveEnvelope(envelope: SaveEnvelope): boolean {
  const serialized = safeStringify(envelope);
  if (!serialized) return false;
  const ok = safeWriteRaw(SAVE_KEY, serialized);
  if (ok) {
    eventBus.emit('save:written', {
      schemaVersion: envelope.schemaVersion,
      byteSize: serialized.length,
      timestamp: Date.now(),
    });
  }
  return ok;
}
