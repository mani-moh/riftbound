import type {
  InfusionId,
  MaterialId,
  PersistentSaveData,
  Rarity,
  WeaponDef,
} from '../types';

/**
 * Pure, deterministic Arcane Enchanting Engine (Lv I -> II -> III across all 11 Infusions).
 * Backwards-compatible with legacy `save.weaponInfusions`.
 * Zero React dependency.
 */

export type EnchantLevel = 1 | 2 | 3;
export type WeaponEnchantMap = Partial<Record<InfusionId, EnchantLevel>>;
export type WeaponEnchantLevels = Record<string, WeaponEnchantMap>;
export type OfferTierId = 'apprentice' | 'runesmith' | 'mythic';

export const MAX_ENCHANTS_PER_WEAPON = 3;
export const MAX_ENCHANT_LEVEL: EnchantLevel = 3;
export const ESSENCE_REROLL_COST = 4;

export const ENCHANT_TIER_COLOR: Readonly<Record<0 | EnchantLevel, string>> = Object.freeze({
  0: '#94a3b8',
  1: '#38bdf8', // Cyan arcane shimmer (Lv I)
  2: '#c084fc', // Violet arcane shimmer (Lv II)
  3: '#fbbf24', // Gold mythic shimmer (Lv III)
});

export function toRomanLevel(level: number): string {
  if (level === 1) return 'I';
  if (level === 2) return 'II';
  if (level >= 3) return 'III';
  return '';
}

export interface EnchantDef {
  id: InfusionId;
  color: string;
  shortDesc: string;
  levelDescriptions: readonly [string, string, string];
  baseEssenceValue: number; // reference Essence value for disenchant refunds
}

export const ALL_ENCHANT_IDS: readonly InfusionId[] = Object.freeze([
  'Vampiric',
  'Chain Lightning',
  'Frostbite',
  'Explosive Rounds',
  'Auto-Smelt',
  'Featherfall',
  'Swiftness',
  'Magnet',
  'Unbreaking',
  'Overcharge',
  'Soulbound',
]);

export const ENCHANT_DEFS: Readonly<Record<InfusionId, EnchantDef>> = Object.freeze({
  Vampiric: {
    id: 'Vampiric',
    color: '#fb7185',
    shortDesc: 'Lifesteal on hit',
    levelDescriptions: ['8% lifesteal on hit', '12% lifesteal on hit', '16% lifesteal on hit'],
    baseEssenceValue: 8,
  },
  'Chain Lightning': {
    id: 'Chain Lightning',
    color: '#facc15',
    shortDesc: 'Arc shock jumps between foes',
    levelDescriptions: ['1 jump · 45% arc DMG', '2 jumps · 55% arc DMG', '3 jumps · 65% arc DMG'],
    baseEssenceValue: 8,
  },
  Frostbite: {
    id: 'Frostbite',
    color: '#38bdf8',
    shortDesc: 'Slow + cryo prime',
    levelDescriptions: ['25% slow + cryo prime', '40% slow + cryo prime', '55% slow + cryo prime'],
    baseEssenceValue: 6,
  },
  'Explosive Rounds': {
    id: 'Explosive Rounds',
    color: '#fb923c',
    shortDesc: 'Splash blast damage',
    levelDescriptions: ['4.5m splash · 45% DMG', '6.5m splash · 60% DMG', '8.5m splash · 75% DMG'],
    baseEssenceValue: 8,
  },
  'Auto-Smelt': {
    id: 'Auto-Smelt',
    color: '#f59e0b',
    shortDesc: 'Bonus refined ingot on harvest',
    levelDescriptions: ['+1 smelted yield', '+2 smelted yield', '+3 smelted yield'],
    baseEssenceValue: 6,
  },
  Featherfall: {
    id: 'Featherfall',
    color: '#7dd3fc',
    shortDesc: 'Glide buoyancy & soft landing',
    levelDescriptions: ['20% buoyancy / soft land', '35% buoyancy / soft land', '50% buoyancy / soft land'],
    baseEssenceValue: 6,
  },
  Swiftness: {
    id: 'Swiftness',
    color: '#34d399',
    shortDesc: 'Move speed while held',
    levelDescriptions: ['+6% move speed', '+12% move speed', '+18% move speed'],
    baseEssenceValue: 6,
  },
  Magnet: {
    id: 'Magnet',
    color: '#c084fc',
    shortDesc: 'Loot vacuum radius',
    levelDescriptions: ['+3m loot vacuum', '+6m loot vacuum', '+10m loot vacuum'],
    baseEssenceValue: 6,
  },
  Unbreaking: {
    id: 'Unbreaking',
    color: '#94a3b8',
    shortDesc: 'Reduces durability wear',
    levelDescriptions: ['-60% wear', '-75% wear', '-88% wear'],
    baseEssenceValue: 6,
  },
  Overcharge: {
    id: 'Overcharge',
    color: '#e879f9',
    shortDesc: 'Crit & reaction damage',
    levelDescriptions: ['+10% crit & reaction', '+18% crit & reaction', '+28% crit & reaction'],
    baseEssenceValue: 10,
  },
  Soulbound: {
    id: 'Soulbound',
    color: '#fbbf24',
    shortDesc: 'Protected + bonus XP',
    levelDescriptions: ['Protected · +5% XP', 'Protected · +10% XP', 'Protected · +15% XP'],
    baseEssenceValue: 10,
  },
});

export interface EnchantModifiers {
  active: WeaponEnchantMap;
  highestTier: 0 | EnchantLevel;
  count: number;
  vampiricPct: number;        // 0 | 0.08 | 0.12 | 0.16
  chainJumps: number;         // 0 | 1 | 2 | 3
  chainDmgMult: number;       // 0 | 0.45 | 0.55 | 0.65
  frostSlowPct: number;       // 0 | 0.25 | 0.40 | 0.55
  hasFrostbite: boolean;
  explosiveRadius: number;    // 0 | 4.5 | 6.5 | 8.5
  explosiveDmgMult: number;   // 0 | 0.45 | 0.60 | 0.75
  hasAutoSmelt: boolean;
  autoSmeltBonusYield: number;// 0 | 1 | 2 | 3
  featherfallPct: number;     // 0 | 0.20 | 0.35 | 0.50
  swiftnessMult: number;      // 1 | 1.06 | 1.12 | 1.18
  magnetBonusM: number;       // 0 | 3 | 6 | 10
  unbreakingLevel: 0 | EnchantLevel;
  unbreakingWearMult: number; // 1.0 | 0.40 | 0.25 | 0.12
  overchargeBonus: number;    // 0 | 0.10 | 0.18 | 0.28
  soulboundLevel: 0 | EnchantLevel;
  soulboundXpMult: number;    // 1.0 | 1.05 | 1.10 | 1.15
  isSoulbound: boolean;
}

export interface EnchantCost {
  essence: number;
  mats: Partial<Record<MaterialId, number>>;
}

export interface EnchantOffer {
  tierId: OfferTierId;
  title: string;
  tierRangeLabel: string;
  cost: EnchantCost;
  primaryId: InfusionId;
  primaryLevel: EnchantLevel;
  bonusId?: InfusionId;
  bonusLevel?: EnchantLevel;
  bonusChancePct: number;
  accent: string;
  rarity: Rarity;
}

function clampEnchantLevel(lvl: unknown): EnchantLevel {
  if (typeof lvl !== 'number' || !Number.isFinite(lvl)) return 1;
  if (lvl >= 3) return 3;
  if (lvl >= 2) return 2;
  return 1;
}

function isValidInfusionId(val: unknown): val is InfusionId {
  return typeof val === 'string' && val in ENCHANT_DEFS;
}

/** Deterministic seeded RNG (Mulberry32) so 3-tier previews stay stable until rerolled. */
function seededRng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/**
 * Backwards-compatible migration converting legacy `weaponInfusions` entries into Lv I
 * inside `weaponEnchantLevels` without discarding any existing enchantments.
 */
export function migrateWeaponEnchantLevels(
  rawLevels: unknown,
  legacyInfusions: unknown,
): WeaponEnchantLevels {
  const out: WeaponEnchantLevels = {};

  if (rawLevels && typeof rawLevels === 'object' && !Array.isArray(rawLevels)) {
    for (const [weaponId, rawMap] of Object.entries(rawLevels as Record<string, unknown>)) {
      if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) continue;
      const clean: WeaponEnchantMap = {};
      let added = 0;
      for (const [infId, rawLvl] of Object.entries(rawMap as Record<string, unknown>)) {
        if (!isValidInfusionId(infId)) continue;
        if (added >= MAX_ENCHANTS_PER_WEAPON) break;
        clean[infId] = clampEnchantLevel(rawLvl);
        added += 1;
      }
      if (added > 0) out[weaponId] = clean;
    }
  }

  // Merge legacy flat infusion arrays as Level I if missing
  if (legacyInfusions && typeof legacyInfusions === 'object' && !Array.isArray(legacyInfusions)) {
    for (const [weaponId, list] of Object.entries(legacyInfusions as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const target = out[weaponId] ?? {};
      let count = Object.keys(target).length;
      for (let i = 0; i < list.length; i++) {
        const infId = list[i];
        if (!isValidInfusionId(infId)) continue;
        if (target[infId] !== undefined) continue;
        if (count >= MAX_ENCHANTS_PER_WEAPON) break;
        target[infId] = 1;
        count += 1;
      }
      if (count > 0) out[weaponId] = target;
    }
  }

  return out;
}

export function migrateRollCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[id] = Math.floor(v);
    }
  }
  return out;
}

/**
 * Resolve active enchantment map (up to 3) combining explicit levels, legacy saved infusions,
 * and optional innate weapon infusions.
 */
export function getWeaponEnchants(
  weaponId: string,
  save: Pick<PersistentSaveData, 'weaponInfusions' | 'weaponEnchantLevels'>,
  baseInfusions?: readonly InfusionId[],
): WeaponEnchantMap {
  const out: WeaponEnchantMap = {};
  let count = 0;

  // Saved explicit levels take highest precedence
  const explicit = save.weaponEnchantLevels?.[weaponId];
  if (explicit) {
    for (const [k, v] of Object.entries(explicit)) {
      if (isValidInfusionId(k) && v && count < MAX_ENCHANTS_PER_WEAPON) {
        out[k] = clampEnchantLevel(v);
        count += 1;
      }
    }
  }

  // Legacy saved infusions default to Level I if not yet migrated
  const legacy = save.weaponInfusions?.[weaponId];
  if (legacy) {
    for (let i = 0; i < legacy.length; i++) {
      const id = legacy[i];
      if (isValidInfusionId(id) && out[id] === undefined && count < MAX_ENCHANTS_PER_WEAPON) {
        out[id] = 1;
        count += 1;
      }
    }
  }

  // Innate weapon infusions default to Level I if room remains
  if (baseInfusions) {
    for (let i = 0; i < baseInfusions.length; i++) {
      const id = baseInfusions[i];
      if (isValidInfusionId(id) && out[id] === undefined && count < MAX_ENCHANTS_PER_WEAPON) {
        out[id] = 1;
        count += 1;
      }
    }
  }

  return out;
}

/** Strongly-typed Lv I / II / III modifier calculator for any weapon. */
export function getEnchantModifiers(
  weaponId: string,
  save: Pick<PersistentSaveData, 'weaponInfusions' | 'weaponEnchantLevels'>,
  baseInfusions?: readonly InfusionId[],
): EnchantModifiers {
  const active = getWeaponEnchants(weaponId, save, baseInfusions);
  const lv = (id: InfusionId): 0 | EnchantLevel => active[id] ?? 0;

  let highestTier: 0 | EnchantLevel = 0;
  let count = 0;
  for (const val of Object.values(active)) {
    if (val) {
      count += 1;
      if (val > highestTier) highestTier = val;
    }
  }

  const vLv = lv('Vampiric');
  const cLv = lv('Chain Lightning');
  const fLv = lv('Frostbite');
  const eLv = lv('Explosive Rounds');
  const aLv = lv('Auto-Smelt');
  const ffLv = lv('Featherfall');
  const swLv = lv('Swiftness');
  const mLv = lv('Magnet');
  const uLv = lv('Unbreaking');
  const oLv = lv('Overcharge');
  const sLv = lv('Soulbound');

  return {
    active,
    highestTier,
    count,
    vampiricPct: vLv === 3 ? 0.16 : vLv === 2 ? 0.12 : vLv === 1 ? 0.08 : 0,
    chainJumps: cLv,
    chainDmgMult: cLv === 3 ? 0.65 : cLv === 2 ? 0.55 : cLv === 1 ? 0.45 : 0,
    frostSlowPct: fLv === 3 ? 0.55 : fLv === 2 ? 0.4 : fLv === 1 ? 0.25 : 0,
    hasFrostbite: fLv > 0,
    explosiveRadius: eLv === 3 ? 8.5 : eLv === 2 ? 6.5 : eLv === 1 ? 4.5 : 0,
    explosiveDmgMult: eLv === 3 ? 0.75 : eLv === 2 ? 0.6 : eLv === 1 ? 0.45 : 0,
    hasAutoSmelt: aLv > 0,
    autoSmeltBonusYield: aLv,
    featherfallPct: ffLv === 3 ? 0.5 : ffLv === 2 ? 0.35 : ffLv === 1 ? 0.2 : 0,
    swiftnessMult: swLv === 3 ? 1.18 : swLv === 2 ? 1.12 : swLv === 1 ? 1.06 : 1.0,
    magnetBonusM: mLv === 3 ? 10 : mLv === 2 ? 6 : mLv === 1 ? 3 : 0,
    unbreakingLevel: uLv,
    unbreakingWearMult: uLv === 3 ? 0.12 : uLv === 2 ? 0.25 : uLv === 1 ? 0.4 : 1.0,
    overchargeBonus: oLv === 3 ? 0.28 : oLv === 2 ? 0.18 : oLv === 1 ? 0.1 : 0,
    soulboundLevel: sLv,
    soulboundXpMult: sLv === 3 ? 1.15 : sLv === 2 ? 1.1 : sLv === 1 ? 1.05 : 1.0,
    isSoulbound: sLv > 0,
  };
}

export function canAffordEnchantCost(
  cost: EnchantCost,
  save: Pick<PersistentSaveData, 'essence' | 'stash'>,
): boolean {
  if ((save.essence ?? 0) < cost.essence) return false;
  for (const [mat, need] of Object.entries(cost.mats)) {
    if ((save.stash[mat as MaterialId] ?? 0) < (need ?? 0)) return false;
  }
  return true;
}

/** Upgrade cost for leveling an existing enchantment I -> II -> III. */
export function getUpgradeEnchantCost(currentLevel: EnchantLevel): EnchantCost | null {
  if (currentLevel === 1) {
    return { essence: 10, mats: { Quartz: 1 } };
  }
  if (currentLevel === 2) {
    return { essence: 18, mats: { 'Aether Shard': 1 } };
  }
  return null;
}

/** 50% Rift Essence refund when disenchanting an active enchantment. */
export function getDisenchantRefund(infusionId: InfusionId, level: EnchantLevel): number {
  const def = ENCHANT_DEFS[infusionId];
  const invested =
    def.baseEssenceValue + (level >= 2 ? 10 : 0) + (level >= 3 ? 18 : 0);
  return Math.max(2, Math.floor(invested * 0.5));
}

/**
 * Deterministic 3-tier Minecraft-style offer generator seeded by weapon ID & rollCount:
 *   1. Apprentice (Tier I)
 *   2. Runesmith  (Tier I–II)
 *   3. Mythic Rift (Tier II–III + chance of bonus 2nd enchantment!)
 */
export function generateEnchantOffers(
  weaponId: string,
  rollCount: number,
  save: Pick<PersistentSaveData, 'weaponInfusions' | 'weaponEnchantLevels'>,
  baseInfusions?: readonly InfusionId[],
): [EnchantOffer, EnchantOffer, EnchantOffer] {
  const rng = seededRng(hashString(`${weaponId}:${rollCount}`) + 977);
  const current = getWeaponEnchants(weaponId, save, baseInfusions);
  const missingPool = ALL_ENCHANT_IDS.filter((id) => current[id] === undefined);
  const upgradablePool = ALL_ENCHANT_IDS.filter((id) => (current[id] ?? 0) > 0 && (current[id] ?? 0) < 3);

  const pool = missingPool.length > 0 ? [...missingPool] : upgradablePool.length > 0 ? [...upgradablePool] : [...ALL_ENCHANT_IDS];
  const pickUnique = (exclude: InfusionId[]): InfusionId => {
    const cands = pool.filter((id) => !exclude.includes(id));
    const src = cands.length > 0 ? cands : ALL_ENCHANT_IDS.filter((id) => !exclude.includes(id));
    return src[Math.floor(rng() * src.length) % src.length];
  };

  const p1 = pickUnique([]);
  const p2 = pickUnique([p1]);
  const p3 = pickUnique([p1, p2]);
  const lvl2: EnchantLevel = rng() < 0.55 ? 2 : 1;
  const lvl3: EnchantLevel = rng() < 0.55 ? 3 : 2;
  const hasBonus = rng() < 0.65 && missingPool.length >= 2;
  const b3 = hasBonus ? pickUnique([p1, p2, p3]) : undefined;
  const b3Lvl: EnchantLevel | undefined = hasBonus ? (rng() < 0.4 ? 2 : 1) : undefined;

  return [
    {
      tierId: 'apprentice',
      title: 'Apprentice Rune',
      tierRangeLabel: 'TIER I',
      cost: { essence: 6, mats: {} },
      primaryId: p1,
      primaryLevel: 1,
      bonusChancePct: 0,
      accent: '#38bdf8',
      rarity: 'Uncommon',
    },
    {
      tierId: 'runesmith',
      title: 'Runesmith Sigil',
      tierRangeLabel: 'TIER I–II',
      cost: { essence: 12, mats: { Quartz: 1 } },
      primaryId: p2,
      primaryLevel: lvl2,
      bonusChancePct: 0,
      accent: '#c084fc',
      rarity: 'Epic',
    },
    {
      tierId: 'mythic',
      title: 'Mythic Rift Seal',
      tierRangeLabel: 'TIER II–III',
      cost: { essence: 22, mats: { 'Aether Shard': 1 } },
      primaryId: p3,
      primaryLevel: lvl3,
      bonusId: b3,
      bonusLevel: b3Lvl,
      bonusChancePct: 65,
      accent: '#fbbf24',
      rarity: 'Rift-Mythic',
    },
  ];
}

function syncLegacyList(map: WeaponEnchantMap): InfusionId[] {
  return Object.keys(map).filter((k): k is InfusionId => isValidInfusionId(k) && Boolean(map[k as InfusionId]));
}

export interface EnchantActionResult {
  ok: boolean;
  reason?: string;
  save: PersistentSaveData;
  appliedId?: InfusionId;
  appliedLevel?: EnchantLevel;
  bonusId?: InfusionId;
  refundEssence?: number;
}

/** Pure transition applying one of the 3 enchanting offers (respects MAX_ENCHANTS_PER_WEAPON = 3). */
export function applyEnchantOffer(
  save: PersistentSaveData,
  weapon: Pick<WeaponDef, 'id' | 'infusions'>,
  offer: EnchantOffer,
): EnchantActionResult {
  if (!canAffordEnchantCost(offer.cost, save)) {
    return { ok: false, reason: 'Missing Rift Essence or catalyst', save };
  }

  const currentMap: WeaponEnchantMap = { ...getWeaponEnchants(weapon.id, save, weapon.infusions) };
  const hasPrimary = currentMap[offer.primaryId] !== undefined;
  if (!hasPrimary && Object.keys(currentMap).length >= MAX_ENCHANTS_PER_WEAPON) {
    return { ok: false, reason: 'Max 3 enchantments — disenchant one first', save };
  }

  if (hasPrimary && (currentMap[offer.primaryId] ?? 1) >= offer.primaryLevel) {
    // If offer hits an existing enchantment at <= level, boost it by +1 if below III
    const boosted = Math.min(MAX_ENCHANT_LEVEL, (currentMap[offer.primaryId] ?? 1) + 1) as EnchantLevel;
    currentMap[offer.primaryId] = boosted;
  } else {
    currentMap[offer.primaryId] = offer.primaryLevel;
  }

  let appliedBonus: InfusionId | undefined;
  if (offer.bonusId && offer.bonusLevel && currentMap[offer.bonusId] === undefined && Object.keys(currentMap).length < MAX_ENCHANTS_PER_WEAPON) {
    currentMap[offer.bonusId] = offer.bonusLevel;
    appliedBonus = offer.bonusId;
  }

  const nextStash = { ...save.stash };
  for (const [m, need] of Object.entries(offer.cost.mats)) {
    nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - (need ?? 0));
  }

  const nextLevels: WeaponEnchantLevels = {
    ...(save.weaponEnchantLevels ?? {}),
    [weapon.id]: currentMap,
  };
  const nextLegacy: Record<string, InfusionId[]> = {
    ...save.weaponInfusions,
    [weapon.id]: syncLegacyList(currentMap),
  };
  const nextRolls = {
    ...(save.enchantRollCounts ?? {}),
    [weapon.id]: (save.enchantRollCounts?.[weapon.id] ?? 0) + 1,
  };

  return {
    ok: true,
    appliedId: offer.primaryId,
    appliedLevel: currentMap[offer.primaryId],
    bonusId: appliedBonus,
    save: {
      ...save,
      essence: Math.max(0, save.essence - offer.cost.essence),
      stash: nextStash,
      weaponEnchantLevels: nextLevels,
      weaponInfusions: nextLegacy,
      enchantRollCounts: nextRolls,
    },
  };
}

/** Pure transition upgrading an existing enchantment Lv I -> II or Lv II -> III. */
export function upgradeWeaponEnchant(
  save: PersistentSaveData,
  weapon: Pick<WeaponDef, 'id' | 'infusions'>,
  infusionId: InfusionId,
): EnchantActionResult {
  const currentMap: WeaponEnchantMap = { ...getWeaponEnchants(weapon.id, save, weapon.infusions) };
  const curLv = currentMap[infusionId];
  if (!curLv) return { ok: false, reason: 'Enchantment not present', save };
  if (curLv >= MAX_ENCHANT_LEVEL) return { ok: false, reason: 'Already Level III', save };

  const cost = getUpgradeEnchantCost(curLv);
  if (!cost) return { ok: false, reason: 'Already max level', save };
  if (!canAffordEnchantCost(cost, save)) {
    return { ok: false, reason: 'Missing Rift Essence or catalyst', save };
  }

  const nextLv = (curLv + 1) as EnchantLevel;
  currentMap[infusionId] = nextLv;

  const nextStash = { ...save.stash };
  for (const [m, need] of Object.entries(cost.mats)) {
    nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - (need ?? 0));
  }

  return {
    ok: true,
    appliedId: infusionId,
    appliedLevel: nextLv,
    save: {
      ...save,
      essence: Math.max(0, save.essence - cost.essence),
      stash: nextStash,
      weaponEnchantLevels: {
        ...(save.weaponEnchantLevels ?? {}),
        [weapon.id]: currentMap,
      },
      weaponInfusions: {
        ...save.weaponInfusions,
        [weapon.id]: syncLegacyList(currentMap),
      },
    },
  };
}

/** Pure transition stripping an enchantment for a 50% Essence refund. */
export function disenchantWeaponEnchant(
  save: PersistentSaveData,
  weapon: Pick<WeaponDef, 'id' | 'infusions'>,
  infusionId: InfusionId,
): EnchantActionResult {
  const currentMap: WeaponEnchantMap = { ...getWeaponEnchants(weapon.id, save, weapon.infusions) };
  const curLv = currentMap[infusionId];
  if (!curLv) return { ok: false, reason: 'Enchantment not found', save };

  const refund = getDisenchantRefund(infusionId, curLv);
  delete currentMap[infusionId];

  return {
    ok: true,
    appliedId: infusionId,
    refundEssence: refund,
    save: {
      ...save,
      essence: save.essence + refund,
      weaponEnchantLevels: {
        ...(save.weaponEnchantLevels ?? {}),
        [weapon.id]: currentMap,
      },
      weaponInfusions: {
        ...save.weaponInfusions,
        [weapon.id]: syncLegacyList(currentMap),
      },
    },
  };
}

/**
 * Deterministic sanity check verifying:
 *   1. Legacy infusion migration to Lv I
 *   2. Lv I -> II -> III modifier scaling across all core enchantments
 *   3. Deterministic 3-offer generation (stable per seed, changes on reroll)
 *   4. Max-3 cap enforcement + 50% Essence disenchant refund
 *   5. Essence & catalyst affordability gating
 */
export function runEnchantingEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Legacy migration -> Lv I
  const migrated = migrateWeaponEnchantLevels(
    { bad_w: { Overcharge: 99, FakeEnchant: 2 } },
    { ar_vanguard: ['Vampiric', 'Swiftness'] },
  );
  assert(
    migrated.ar_vanguard?.Vampiric === 1 &&
      migrated.ar_vanguard?.Swiftness === 1 &&
      migrated.bad_w?.Overcharge === 3 &&
      !('FakeEnchant' in (migrated.bad_w ?? {})),
    `Legacy enchant migration failed: ${JSON.stringify(migrated)}`,
  );

  // 2. Lv I -> II -> III modifier scaling
  const baseSave = {
    credits: 500,
    essence: 100,
    stash: {
      Wood: 10, Stone: 10, Coal: 5, Copper: 5, Iron: 5, Gold: 5, Silicon: 5, Sulfur: 5,
      Quartz: 5, Obsidian: 5, Cobalt: 5, Titanium: 5, Uranium: 5, Mithril: 5,
      'Aether Shard': 5, 'Rift Core': 2,
    },
    consumables: {},
    unlockedAbilities: [],
    equippedAbilities: { movement: '', tactical: '', utility: '', ultimate: '' },
    unlockedWeapons: ['ar_vanguard'],
    equippedWeaponId: 'ar_vanguard',
    insuredWeaponId: 'ar_vanguard',
    weaponMods: {},
    weaponInfusions: {},
    weaponEnchantLevels: {
      ar_vanguard: { Vampiric: 3 as EnchantLevel, 'Chain Lightning': 2 as EnchantLevel, Unbreaking: 3 as EnchantLevel },
    },
    skills: { Combat: { level: 1, xp: 0 }, Survival: { level: 1, xp: 0 }, Crafting: { level: 1, xp: 0 }, Engineering: { level: 1, xp: 0 }, Tech: { level: 1, xp: 0 }, Exploration: { level: 1, xp: 0 } },
    factionRep: { Vanguard: 0, 'Synth-Guild': 0, Wildkeepers: 0, 'Black Market': 0, 'Chrono-Order': 0 },
    npcs: [],
    companion: 'None',
    trophies: [],
    blueprints: [],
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
  } as PersistentSaveData;

  const mods = getEnchantModifiers('ar_vanguard', baseSave);
  assert(
    mods.highestTier === 3 &&
      Math.abs(mods.vampiricPct - 0.16) < 0.001 &&
      mods.chainJumps === 2 &&
      Math.abs(mods.chainDmgMult - 0.55) < 0.001 &&
      Math.abs(mods.unbreakingWearMult - 0.12) < 0.001,
    `Lv I-III modifier scaling mismatch: ${JSON.stringify(mods)}`,
  );

  // 3. Deterministic 3-offer generation
  const emptySave: PersistentSaveData = { ...baseSave, weaponEnchantLevels: {}, weaponInfusions: {} };
  const offersA = generateEnchantOffers('ar_vanguard', 0, emptySave);
  const offersB = generateEnchantOffers('ar_vanguard', 0, emptySave);
  const offersReroll = generateEnchantOffers('ar_vanguard', 1, emptySave);
  assert(
    offersA.length === 3 &&
      offersA[0].primaryId === offersB[0].primaryId &&
      offersA[2].primaryLevel >= 2 &&
      (offersA[0].primaryId !== offersReroll[0].primaryId || offersA[1].primaryId !== offersReroll[1].primaryId || offersA[2].primaryId !== offersReroll[2].primaryId),
    'Deterministic 3-offer generation check failed',
  );

  // 4. Max-3 cap & disenchant 50% refund
  const wDef = { id: 'ar_vanguard', infusions: [] as InfusionId[] };
  const cappedRes = applyEnchantOffer(baseSave, wDef, {
    tierId: 'apprentice',
    title: 'Test',
    tierRangeLabel: 'TIER I',
    cost: { essence: 6, mats: {} },
    primaryId: 'Magnet',
    primaryLevel: 1,
    bonusChancePct: 0,
    accent: '#38bdf8',
    rarity: 'Uncommon',
  });
  assert(!cappedRes.ok, 'Expected 4th distinct enchantment blocked by max-3 cap');

  const disRes = disenchantWeaponEnchant(baseSave, wDef, 'Vampiric');
  assert(
    disRes.ok &&
      (disRes.refundEssence ?? 0) === getDisenchantRefund('Vampiric', 3) &&
      disRes.save.essence === 100 + getDisenchantRefund('Vampiric', 3) &&
      disRes.save.weaponEnchantLevels?.ar_vanguard?.Vampiric === undefined,
    'Disenchant refund or removal mismatch',
  );

  // 5. Essence affordability gating
  const brokeSave: PersistentSaveData = { ...emptySave, essence: 2 };
  const brokeRes = applyEnchantOffer(brokeSave, wDef, offersA[0]);
  assert(!brokeRes.ok && brokeRes.save.essence === 2, 'Expected insufficient Essence to block enchanting');

  return { ok: errors.length === 0, errors };
}
