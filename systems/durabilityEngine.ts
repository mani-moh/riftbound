import type { MaterialId, Rarity, WeaponDef, WeaponDurabilityEntry } from '../types';

/**
 * Pure, deterministic Durability, Anvil Reforging & Weapon/Tool Tempering Engine.
 * Designed as a rewarding sink for Blast Furnace ingots/alloys WITHOUT ever
 * permanently breaking or deleting a player's gear.
 */

export const MAX_TEMPER_LEVEL = 5;

export type DurabilityCondition = 'PRISTINE' | 'SCUFFED' | 'WORN';

const BASE_MAX_DURABILITY: Readonly<Record<Rarity, number>> = Object.freeze({
  Common: 120,
  Uncommon: 150,
  Rare: 185,
  Epic: 225,
  Legendary: 280,
  'Rift-Mythic': 360,
});

export interface TemperBonus {
  level: number;
  damageMult: number;        // +7% per level
  fireRateMult: number;      // +4% per level
  maxDurabilityBonus: number;// +25 per level
  critBonus: number;         // +1% (0.01) per level
}

export interface TemperUpgradeSpec {
  fromTier: number;
  toTier: number;
  credits: number;
  /** Primary cost using Blast Furnace refined ingots/alloys stored in `save.consumables`. */
  ingots: Record<string, number>;
  /** Optional fallback raw materials if the player hasn't smelted the alloy yet. */
  rawFallback: Partial<Record<MaterialId, number>>;
  previewDamageMult: number;
  previewFireRateMult: number;
  previewMaxDurability: number;
  previewCritPct: number;
}

interface TemperSpecDef {
  credits: number;
  ingots: Record<string, number>;
  rawFallback: Partial<Record<MaterialId, number>>;
}

const TEMPER_SPECS: readonly TemperSpecDef[] = [
  // +0 -> +1
  {
    credits: 180,
    ingots: { tempered_steel_alloy: 1 },
    rawFallback: { Iron: 4, Coal: 2 },
  },
  // +1 -> +2
  {
    credits: 340,
    ingots: { conductive_gold_wire: 2 },
    rawFallback: { Gold: 2, Copper: 4 },
  },
  // +2 -> +3
  {
    credits: 620,
    ingots: { cobalt_titanium_plate: 2 },
    rawFallback: { Cobalt: 3, Titanium: 3 },
  },
  // +3 -> +4
  {
    credits: 1050,
    ingots: { mithril_aether_bar: 2 },
    rawFallback: { Mithril: 3, 'Aether Shard': 2 },
  },
  // +4 -> +5 (Masterwork!)
  {
    credits: 1680,
    ingots: { stabilized_rift_ingot: 1, mithril_aether_bar: 1 },
    rawFallback: { 'Rift Core': 1, Mithril: 4, 'Aether Shard': 2 },
  },
];

export function clampTemper(temper: number | undefined): number {
  if (typeof temper !== 'number' || !Number.isFinite(temper)) return 0;
  return Math.max(0, Math.min(MAX_TEMPER_LEVEL, Math.floor(temper)));
}

export function getBaseMaxDurability(rarity: Rarity): number {
  return BASE_MAX_DURABILITY[rarity] ?? 120;
}

export function getMaxDurability(rarity: Rarity, temper = 0): number {
  return getBaseMaxDurability(rarity) + clampTemper(temper) * 25;
}

export function createDefaultWeaponDurability(rarity: Rarity, temper = 0): WeaponDurabilityEntry {
  const max = getMaxDurability(rarity, temper);
  return { cur: max, max, temper: clampTemper(temper) };
}

/** Normalize any raw durability entry safely (never NaN, never negative, never > max). */
export function ensureWeaponDurability(
  entry: Partial<WeaponDurabilityEntry> | undefined,
  rarity: Rarity,
): WeaponDurabilityEntry {
  const temper = clampTemper(entry?.temper);
  const max = getMaxDurability(rarity, temper);
  const rawCur = typeof entry?.cur === 'number' && Number.isFinite(entry.cur) ? entry.cur : max;
  const cur = Math.max(0, Math.min(max, Number(rawCur.toFixed(2))));
  return { cur, max, temper };
}

/** Backwards-compatible migration for `save.weaponDurability`. */
export function migrateWeaponDurability(
  raw: unknown,
  rarityLookup?: (weaponId: string) => Rarity | undefined,
): Record<string, WeaponDurabilityEntry> {
  const out: Record<string, WeaponDurabilityEntry> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const v = val as Partial<WeaponDurabilityEntry>;
    const rar = rarityLookup?.(id) ?? 'Common';
    const temper = clampTemper(v.temper);
    const max =
      rarityLookup?.(id) !== undefined
        ? getMaxDurability(rar, temper)
        : typeof v.max === 'number' && Number.isFinite(v.max) && v.max >= 50
          ? Math.round(v.max)
          : getMaxDurability('Common', temper);
    const rawCur = typeof v.cur === 'number' && Number.isFinite(v.cur) ? v.cur : max;
    out[id] = {
      cur: Math.max(0, Math.min(max, Number(rawCur.toFixed(2)))),
      max,
      temper,
    };
  }
  return out;
}

/** Fractional durability wear per shot/swing (reduced by 60% / 75% / 88% with `'Unbreaking'` Lv I/II/III!). */
export function getWearPerUse(
  weapon: Pick<WeaponDef, 'cls' | 'isMelee' | 'isHarvestTool'>,
  hasUnbreaking: boolean,
  unbreakingLevel: 0 | 1 | 2 | 3 = hasUnbreaking ? 1 : 0,
): number {
  let base = 0.5;
  if (weapon.isHarvestTool || weapon.isMelee) base = 0.65;
  else if (weapon.cls === 'SMG' || weapon.cls === 'LMG') base = 0.35;
  else if (weapon.cls === 'Sniper' || weapon.cls === 'Launcher' || weapon.cls === 'Shotgun') base = 0.95;
  else if (weapon.cls === 'Energy') base = 0.55;
  else if (weapon.cls === 'Pistol' || weapon.cls === 'Bow') base = 0.45;
  const mult =
    unbreakingLevel === 3
      ? 0.12
      : unbreakingLevel === 2
        ? 0.25
        : unbreakingLevel === 1 || hasUnbreaking
          ? 0.4
          : 1.0;
  return Number((base * mult).toFixed(3));
}

/** Drain durability non-destructively (clamped to floor 0 — weapons NEVER vanish or break!). */
export function applyWeaponWear(
  entry: Partial<WeaponDurabilityEntry> | undefined,
  rarity: Rarity,
  wearAmount: number,
): WeaponDurabilityEntry {
  const safe = ensureWeaponDurability(entry, rarity);
  const drain = typeof wearAmount === 'number' && Number.isFinite(wearAmount) && wearAmount > 0 ? wearAmount : 0;
  return {
    cur: Math.max(0, Number((safe.cur - drain).toFixed(2))),
    max: safe.max,
    temper: safe.temper,
  };
}

export function getDurabilityPct(cur: number, max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 100;
  if (!Number.isFinite(cur)) return 100;
  return Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
}

export function getDurabilityCondition(cur: number, max: number): DurabilityCondition {
  const pct = getDurabilityPct(cur, max);
  if (pct >= 50) return 'PRISTINE';
  if (pct >= 20) return 'SCUFFED';
  return 'WORN';
}

/** Effective damage multiplier driven by current durability condition (never drops below 0.82!). */
export function getEffectiveDurabilityMult(cur: number, max: number): number {
  const cond = getDurabilityCondition(cur, max);
  if (cond === 'PRISTINE') return 1.0;
  if (cond === 'SCUFFED') return 0.94;
  return 0.82;
}

/** Per-level Masterwork Temper bonuses (+0 -> +5). */
export function getTemperBonusMult(temper: number | undefined): TemperBonus {
  const level = clampTemper(temper);
  return {
    level,
    damageMult: Number((1 + level * 0.07).toFixed(3)),
    fireRateMult: Number((1 + level * 0.04).toFixed(3)),
    maxDurabilityBonus: level * 25,
    critBonus: Number((level * 0.01).toFixed(3)),
  };
}

export interface RepairCost {
  missing: number;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
}

/** Fair Credit + minor material cost scaling linearly with missing durability. */
export function repairWeaponCost(
  entry: Partial<WeaponDurabilityEntry> | undefined,
  rarity: Rarity,
): RepairCost {
  const safe = ensureWeaponDurability(entry, rarity);
  const missing = Math.max(0, safe.max - safe.cur);
  if (missing < 0.5) {
    return { missing: 0, credits: 0, mats: {} };
  }
  const rarityFactor =
    rarity === 'Rift-Mythic'
      ? 1.5
      : rarity === 'Legendary'
        ? 1.3
        : rarity === 'Epic'
          ? 1.15
          : 1.0;
  const credits = Math.max(10, Math.ceil(missing * 0.65 * rarityFactor));
  const mats: Partial<Record<MaterialId, number>> = {};
  if (missing >= 12) {
    if (rarity === 'Common' || rarity === 'Uncommon') mats.Iron = Math.max(1, Math.floor(missing / 65));
    else if (rarity === 'Rare' || rarity === 'Epic') mats.Copper = Math.max(1, Math.floor(missing / 60));
    else mats.Silicon = Math.max(1, Math.floor(missing / 85));
  }
  return { missing: Math.round(missing), credits, mats };
}

export interface RepairAllCostResult {
  damagedCount: number;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
  weaponIds: string[];
}

export function repairAllCost(
  entries: Record<string, WeaponDurabilityEntry> | undefined,
  weapons: readonly Pick<WeaponDef, 'id' | 'rarity'>[],
): RepairAllCostResult {
  let credits = 0;
  let damagedCount = 0;
  const mats: Partial<Record<MaterialId, number>> = {};
  const weaponIds: string[] = [];

  for (let i = 0; i < weapons.length; i++) {
    const w = weapons[i];
    const rc = repairWeaponCost(entries?.[w.id], w.rarity);
    if (rc.missing <= 0) continue;
    damagedCount += 1;
    credits += rc.credits;
    weaponIds.push(w.id);
    for (const [m, amt] of Object.entries(rc.mats)) {
      if (amt) mats[m as MaterialId] = (mats[m as MaterialId] ?? 0) + amt;
    }
  }
  return { damagedCount, credits, mats, weaponIds };
}

export function applyRepair(
  entry: Partial<WeaponDurabilityEntry> | undefined,
  rarity: Rarity,
): WeaponDurabilityEntry {
  const safe = ensureWeaponDurability(entry, rarity);
  return { cur: safe.max, max: safe.max, temper: safe.temper };
}

export function getTemperUpgradeSpec(
  currentTemper: number | undefined,
  rarity: Rarity,
): TemperUpgradeSpec | null {
  const cur = clampTemper(currentTemper);
  if (cur >= MAX_TEMPER_LEVEL) return null;
  const spec = TEMPER_SPECS[cur];
  const nextBonus = getTemperBonusMult(cur + 1);
  return {
    fromTier: cur,
    toTier: cur + 1,
    credits: spec.credits,
    ingots: { ...spec.ingots },
    rawFallback: { ...spec.rawFallback },
    previewDamageMult: nextBonus.damageMult,
    previewFireRateMult: nextBonus.fireRateMult,
    previewMaxDurability: getMaxDurability(rarity, cur + 1),
    previewCritPct: Math.round(nextBonus.critBonus * 100),
  };
}

export function applyTemper(
  entry: Partial<WeaponDurabilityEntry> | undefined,
  rarity: Rarity,
): WeaponDurabilityEntry {
  const safe = ensureWeaponDurability(entry, rarity);
  if (safe.temper >= MAX_TEMPER_LEVEL) return safe;
  const nextTemper = safe.temper + 1;
  const nextMax = getMaxDurability(rarity, nextTemper);
  return {
    cur: Math.min(nextMax, safe.cur + 25),
    max: nextMax,
    temper: nextTemper,
  };
}

/**
 * Deterministic sanity check verifying:
 *   1. Unbreaking reduces wear by 60%
 *   2. Non-destructive Worn floor (never < 0, accurate condition multipliers)
 *   3. Repair cost scaling by missing wear & rarity
 *   4. +0 -> +5 Temper stacking bonuses & max-level clamp
 *   5. Legacy/corrupt save migration safety
 */
export function runDurabilityEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Unbreaking 60% wear reduction
  const wearNorm = getWearPerUse({ cls: 'Rifle', isMelee: false }, false);
  const wearUnb = getWearPerUse({ cls: 'Rifle', isMelee: false }, true);
  assert(
    Math.abs(wearUnb - wearNorm * 0.4) < 0.005,
    `Expected Unbreaking wear (${wearUnb}) to be 40% of normal (${wearNorm})`,
  );

  // 2. Non-destructive Worn floor + condition thresholds
  let e = createDefaultWeaponDurability('Common', 0);
  assert(e.max === 120 && e.cur === 120, 'Expected Common +0 max durability 120');
  e = applyWeaponWear(e, 'Common', 999);
  assert(e.cur === 0 && getDurabilityCondition(e.cur, e.max) === 'WORN', 'Expected non-destructive floor at 0 / WORN');
  assert(getEffectiveDurabilityMult(0, 120) === 0.82, 'Expected 0.82 mult at WORN');
  assert(getEffectiveDurabilityMult(40, 120) === 0.94, 'Expected 0.94 mult at SCUFFED');
  assert(getEffectiveDurabilityMult(90, 120) === 1.0, 'Expected 1.0 mult at PRISTINE');

  // 3. Repair cost scaling + full repair restore
  const rcZero = repairWeaponCost({ cur: 120, max: 120, temper: 0 }, 'Common');
  const rcCommon = repairWeaponCost({ cur: 20, max: 120, temper: 0 }, 'Common');
  const rcMythic = repairWeaponCost({ cur: 260, max: 360, temper: 0 }, 'Rift-Mythic');
  assert(rcZero.credits === 0 && rcCommon.credits > 0 && rcMythic.credits > rcCommon.credits, 'Repair cost scaling mismatch');
  const rep = applyRepair({ cur: 10, max: 120, temper: 0 }, 'Common');
  assert(rep.cur === 120 && rep.max === 120, 'Expected applyRepair to restore full durability');

  // 4. +0 -> +5 Temper stacking & clamp
  let tw = createDefaultWeaponDurability('Rare', 0);
  for (let lv = 1; lv <= 5; lv++) {
    tw = applyTemper(tw, 'Rare');
    assert(tw.temper === lv && tw.max === 185 + lv * 25, `Expected temper ${lv} max=${185 + lv * 25}, got ${tw.temper}/${tw.max}`);
  }
  const twCap = applyTemper(tw, 'Rare');
  assert(twCap.temper === 5 && getTemperUpgradeSpec(5, 'Rare') === null, 'Expected temper capped at +5');
  const b5 = getTemperBonusMult(5);
  assert(
    Math.abs(b5.damageMult - 1.35) < 0.005 &&
      Math.abs(b5.fireRateMult - 1.2) < 0.005 &&
      b5.maxDurabilityBonus === 125 &&
      Math.abs(b5.critBonus - 0.05) < 0.005,
    `Unexpected +5 temper bonus: ${JSON.stringify(b5)}`,
  );

  // 5. Legacy/corrupt save migration safety
  const migEmpty = migrateWeaponDurability(undefined);
  const migBad = migrateWeaponDurability(
    { ar_vanguard: { cur: Number.NaN, max: -10, temper: 99 }, bad: null },
    (id) => (id === 'ar_vanguard' ? 'Common' : undefined),
  );
  assert(
    Object.keys(migEmpty).length === 0 &&
      migBad.ar_vanguard.temper === 5 &&
      migBad.ar_vanguard.max === 245 &&
      migBad.ar_vanguard.cur === 245 &&
      !('bad' in migBad),
    `Unexpected durability migration: ${JSON.stringify(migBad)}`,
  );

  return { ok: errors.length === 0, errors };
}
