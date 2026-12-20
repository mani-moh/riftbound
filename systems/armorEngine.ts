import { registerExtension } from '../data/registry';
import type {
  ArmorSlot,
  EquippedArmorMap,
  MaterialId,
  PersistentSaveData,
  Rarity,
} from '../types';
import type { ItemCategory, RegistryEntry } from '../types/omni';

/**
 * Pure, deterministic 3-Slot Exo-Armor Engine (Helm, Chest, Boots).
 * 5 distinct craftable Exo-Armor Sets (15 total pieces) with elemental resistances,
 * backpack bonuses, and 3-piece Set Bonuses.
 * Zero React dependency.
 */

export const ARMOR_SLOTS: readonly ArmorSlot[] = Object.freeze(['helm', 'chest', 'boots']);

export interface ArmorPieceStats {
  bonusHp: number;
  bonusShield: number;
  armorRating: number;    // 0..0.35 kinetic damage reduction fraction
  hazardResist: number;   // 0..0.60 elemental/cold/fire/acid hazard resistance
  allResist: number;      // 0..0.35 all-damage resistance
  moveSpeedAdd: number;   // e.g. 0.04 -> +4%
  detectionCut: number;   // e.g. 0.07 -> -7% enemy detection range
  bonusBagSlots: number;
}

export interface ArmorPieceDef {
  id: string;
  setId: string;
  slot: ArmorSlot;
  name: string;
  rarity: Rarity;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
  value: number;
  stats: ArmorPieceStats;
}

export interface ArmorSetDef {
  id: string;
  name: string;
  rarity: Rarity;
  primaryColor: string;
  suitColor: string;
  accentColor: string;
  tagline: string;
  setBonusName: string;
  setBonusDesc: string;
  /** Optional bonus flags activated when all 3 pieces (Helm + Chest + Boots) are equipped. */
  setBonusMods: {
    harvestYieldMult?: number;
    reloadSpeedMult?: number;
    shieldRegenMult?: number;
    stormDmgMult?: number;
    critStealthMult?: number;
    cooldownMult?: number;
    extractMultBonus?: number;
  };
  pieces: readonly [ArmorPieceDef, ArmorPieceDef, ArmorPieceDef];
}

export const ARMOR_SETS: readonly ArmorSetDef[] = Object.freeze([
  // 1. Scavenger Weave (Common/Starter — +15 HP, +10 Shield, +2 Bag; 3pc: +10% Harvest & Loot Speed)
  {
    id: 'scavenger_weave',
    name: 'Scavenger Weave',
    rarity: 'Common',
    primaryColor: '#475569',
    suitColor: '#334155',
    accentColor: '#38bdf8',
    tagline: 'Light stitched rig built for nimble salvage runs.',
    setBonusName: 'Scavenger Instinct',
    setBonusDesc: '+10% Harvest & Loot Speed',
    setBonusMods: { harvestYieldMult: 1.1 },
    pieces: [
      {
        id: 'scavenger_weave_helm', setId: 'scavenger_weave', slot: 'helm',
        name: 'Scavenger Hood', rarity: 'Common', credits: 90, mats: { Wood: 3, Iron: 1 }, value: 110,
        stats: { bonusHp: 4, bonusShield: 3, armorRating: 0, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
      {
        id: 'scavenger_weave_chest', setId: 'scavenger_weave', slot: 'chest',
        name: 'Scavenger Harness', rarity: 'Common', credits: 140, mats: { Wood: 4, Iron: 2 }, value: 165,
        stats: { bonusHp: 7, bonusShield: 4, armorRating: 0, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 2 },
      },
      {
        id: 'scavenger_weave_boots', setId: 'scavenger_weave', slot: 'boots',
        name: 'Scavenger Treads', rarity: 'Common', credits: 90, mats: { Wood: 3, Copper: 1 }, value: 110,
        stats: { bonusHp: 4, bonusShield: 3, armorRating: 0, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
    ],
  },

  // 2. Vanguard Composite (Uncommon — +35 HP, +30 Shield, 12% Kinetic Armor; 3pc: +15% Reload & Shield Regen)
  {
    id: 'vanguard_composite',
    name: 'Vanguard Composite',
    rarity: 'Uncommon',
    primaryColor: '#1e3a5f',
    suitColor: '#0f2744',
    accentColor: '#60a5fa',
    tagline: 'Plated frontline armor with integrated servo stabilizers.',
    setBonusName: 'Vanguard Cadence',
    setBonusDesc: '+15% Reload Speed & Shield Regen',
    setBonusMods: { reloadSpeedMult: 1.15, shieldRegenMult: 1.15 },
    pieces: [
      {
        id: 'vanguard_composite_helm', setId: 'vanguard_composite', slot: 'helm',
        name: 'Vanguard Visor', rarity: 'Uncommon', credits: 220, mats: { Iron: 4, Copper: 2 }, value: 260,
        stats: { bonusHp: 10, bonusShield: 8, armorRating: 0.03, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
      {
        id: 'vanguard_composite_chest', setId: 'vanguard_composite', slot: 'chest',
        name: 'Vanguard Carapace', rarity: 'Uncommon', credits: 340, mats: { Iron: 6, Copper: 3, Silicon: 2 }, value: 410,
        stats: { bonusHp: 15, bonusShield: 14, armorRating: 0.06, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
      {
        id: 'vanguard_composite_boots', setId: 'vanguard_composite', slot: 'boots',
        name: 'Vanguard Greaves', rarity: 'Uncommon', credits: 220, mats: { Iron: 4, Coal: 3 }, value: 260,
        stats: { bonusHp: 10, bonusShield: 8, armorRating: 0.03, hazardResist: 0, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
    ],
  },

  // 3. Cryo-Thermal Hazmat (Rare — +45 HP, +40 Shield, 35% Hazard Resist; 3pc: +40% Storm & Env Dmg Reduction)
  {
    id: 'cryo_thermal',
    name: 'Cryo-Thermal Hazmat',
    rarity: 'Rare',
    primaryColor: '#7c2d12',
    suitColor: '#431407',
    accentColor: '#fb923c',
    tagline: 'Sealed ceramic-foil insulation against storms, acid & caldera heat.',
    setBonusName: 'Sealed Containment',
    setBonusDesc: '+40% Storm & Environmental Damage Reduction',
    setBonusMods: { stormDmgMult: 0.6 },
    pieces: [
      {
        id: 'cryo_thermal_helm', setId: 'cryo_thermal', slot: 'helm',
        name: 'Hazmat Respirator', rarity: 'Rare', credits: 380, mats: { Quartz: 3, Silicon: 3 }, value: 440,
        stats: { bonusHp: 12, bonusShield: 12, armorRating: 0.02, hazardResist: 0.1, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
      {
        id: 'cryo_thermal_chest', setId: 'cryo_thermal', slot: 'chest',
        name: 'Hazmat Core Suit', rarity: 'Rare', credits: 560, mats: { Quartz: 4, Sulfur: 4, Iron: 5 }, value: 640,
        stats: { bonusHp: 21, bonusShield: 16, armorRating: 0.04, hazardResist: 0.15, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
      {
        id: 'cryo_thermal_boots', setId: 'cryo_thermal', slot: 'boots',
        name: 'Hazmat Mag-Boots', rarity: 'Rare', credits: 380, mats: { Copper: 4, Sulfur: 3, Silicon: 2 }, value: 440,
        stats: { bonusHp: 12, bonusShield: 12, armorRating: 0.02, hazardResist: 0.1, allResist: 0, moveSpeedAdd: 0, detectionCut: 0, bonusBagSlots: 0 },
      },
    ],
  },

  // 4. Shadow-Weave Recon (Epic — +40 HP, +55 Shield, +12% Move Speed, -20% Detection; 3pc: +25% Crit & Stealth Backstab)
  {
    id: 'shadow_weave',
    name: 'Shadow-Weave Recon',
    rarity: 'Epic',
    primaryColor: '#1e1b4b',
    suitColor: '#0f102e',
    accentColor: '#c084fc',
    tagline: 'Acoustic-dampened carbon weave crafted for silent takedowns.',
    setBonusName: 'Phantom Execution',
    setBonusDesc: '+25% Crit & Stealth Backstab Damage',
    setBonusMods: { critStealthMult: 1.25 },
    pieces: [
      {
        id: 'shadow_weave_helm', setId: 'shadow_weave', slot: 'helm',
        name: 'Shadow Cowl', rarity: 'Epic', credits: 640, mats: { Obsidian: 2, Cobalt: 2, Quartz: 2 }, value: 780,
        stats: { bonusHp: 12, bonusShield: 16, armorRating: 0.02, hazardResist: 0, allResist: 0, moveSpeedAdd: 0.03, detectionCut: 0.07, bonusBagSlots: 0 },
      },
      {
        id: 'shadow_weave_chest', setId: 'shadow_weave', slot: 'chest',
        name: 'Shadow Mantle', rarity: 'Epic', credits: 880, mats: { Obsidian: 3, Cobalt: 3, Titanium: 2 }, value: 1080,
        stats: { bonusHp: 16, bonusShield: 23, armorRating: 0.03, hazardResist: 0, allResist: 0, moveSpeedAdd: 0.04, detectionCut: 0.07, bonusBagSlots: 0 },
      },
      {
        id: 'shadow_weave_boots', setId: 'shadow_weave', slot: 'boots',
        name: 'Shadow Soft-Steps', rarity: 'Epic', credits: 640, mats: { Titanium: 2, Silicon: 4, Obsidian: 1 }, value: 780,
        stats: { bonusHp: 12, bonusShield: 16, armorRating: 0.02, hazardResist: 0, allResist: 0, moveSpeedAdd: 0.05, detectionCut: 0.06, bonusBagSlots: 0 },
      },
    ],
  },

  // 5. Chrono-Aegis Mythic (Rift-Mythic — +80 HP, +90 Shield, 22% All-Resist, +4 Bag; 3pc: -18% Cooldowns & +15% Extract Mult)
  {
    id: 'chrono_aegis',
    name: 'Chrono-Aegis Mythic',
    rarity: 'Rift-Mythic',
    primaryColor: '#312e81',
    suitColor: '#1e1640',
    accentColor: '#fbbf24',
    tagline: 'Endgame sovereign exo-plate woven from stabilized rift shards.',
    setBonusName: 'Chrono Sovereignty',
    setBonusDesc: '-18% Ability Cooldowns & +15% Extract Multiplier',
    setBonusMods: { cooldownMult: 0.82, extractMultBonus: 0.15 },
    pieces: [
      {
        id: 'chrono_aegis_helm', setId: 'chrono_aegis', slot: 'helm',
        name: 'Chrono Crown-Helm', rarity: 'Rift-Mythic', credits: 1280, mats: { Mithril: 2, 'Aether Shard': 2, Gold: 2 }, value: 1650,
        stats: { bonusHp: 24, bonusShield: 26, armorRating: 0, hazardResist: 0, allResist: 0.06, moveSpeedAdd: 0.02, detectionCut: 0, bonusBagSlots: 1 },
      },
      {
        id: 'chrono_aegis_chest', setId: 'chrono_aegis', slot: 'chest',
        name: 'Chrono Aegis-Plate', rarity: 'Rift-Mythic', credits: 1850, mats: { 'Rift Core': 1, Mithril: 3, 'Aether Shard': 2 }, value: 2450,
        stats: { bonusHp: 34, bonusShield: 38, armorRating: 0, hazardResist: 0, allResist: 0.1, moveSpeedAdd: 0.02, detectionCut: 0, bonusBagSlots: 2 },
      },
      {
        id: 'chrono_aegis_boots', setId: 'chrono_aegis', slot: 'boots',
        name: 'Chrono Stride-Boots', rarity: 'Rift-Mythic', credits: 1280, mats: { Mithril: 2, Titanium: 3, 'Aether Shard': 1 }, value: 1650,
        stats: { bonusHp: 22, bonusShield: 26, armorRating: 0, hazardResist: 0, allResist: 0.06, moveSpeedAdd: 0.02, detectionCut: 0, bonusBagSlots: 1 },
      },
    ],
  },
]);

export const ALL_ARMOR_PIECES: readonly ArmorPieceDef[] = Object.freeze(
  ARMOR_SETS.flatMap((s) => s.pieces),
);

const ARMOR_SET_MAP = new Map<string, ArmorSetDef>(ARMOR_SETS.map((s) => [s.id, s]));
const ARMOR_PIECE_MAP = new Map<string, ArmorPieceDef>(ALL_ARMOR_PIECES.map((p) => [p.id, p]));

export const DEFAULT_STARTER_ARMOR_IDS: readonly string[] = Object.freeze(
  ARMOR_SETS[0].pieces.map((p) => p.id),
);

// Register all 15 armor pieces cleanly into central data/registry.ts!
const ARMOR_ITEM_EXTENSIONS: RegistryEntry[] = ALL_ARMOR_PIECES.map((p) => {
  const set = ARMOR_SET_MAP.get(p.setId)!;
  return {
    id: p.id,
    name: p.name,
    category: 'armor' as ItemCategory,
    rarity: p.rarity,
    value: p.value,
    color: set.accentColor,
  };
});
registerExtension('items', ARMOR_ITEM_EXTENSIONS);

export function getArmorSet(setId: string): ArmorSetDef | undefined {
  return ARMOR_SET_MAP.get(setId);
}

export function getArmorPiece(pieceId: string | undefined | null): ArmorPieceDef | undefined {
  if (!pieceId) return undefined;
  return ARMOR_PIECE_MAP.get(pieceId);
}

/** Backwards-compatible migration ensuring starter Scavenger Weave is always available. */
export function migrateCraftedArmor(raw: unknown): string[] {
  const out = new Set<string>(DEFAULT_STARTER_ARMOR_IDS);
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i++) {
      const id = raw[i];
      if (typeof id === 'string' && ARMOR_PIECE_MAP.has(id)) {
        out.add(id);
      }
    }
  }
  return Array.from(out);
}

/** Backwards-compatible migration keeping only valid slot-matching equipped armor pieces. */
export function migrateEquippedArmor(raw: unknown, craftedIds: readonly string[]): EquippedArmorMap {
  const craftedSet = new Set(craftedIds);
  const out: EquippedArmorMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const obj = raw as Record<string, unknown>;
  for (let i = 0; i < ARMOR_SLOTS.length; i++) {
    const slot = ARMOR_SLOTS[i];
    const id = obj[slot];
    if (typeof id !== 'string') continue;
    const piece = ARMOR_PIECE_MAP.get(id);
    if (piece && piece.slot === slot && craftedSet.has(id)) {
      out[slot] = id;
    }
  }
  return out;
}

export interface ComputedArmorStats {
  bonusHp: number;
  bonusShield: number;
  armorRating: number;      // 0..0.45 kinetic resistance
  hazardResist: number;     // 0..0.65 environmental/hazard resistance
  allResist: number;        // 0..0.35 all-damage resistance
  moveSpeedMult: number;    // 1.0+
  detectionMult: number;    // <= 1.0
  cooldownMult: number;     // <= 1.0
  bonusBagSlots: number;
  harvestYieldMult: number;
  reloadSpeedMult: number;
  shieldRegenMult: number;
  stormDmgMult: number;
  critStealthMult: number;
  extractMultBonus: number;
  activeSetBonus: string | null;
  activeSetId: string | null;
  activeSetName: string | null;
  activeSetDesc: string | null;
  setCounts: Record<string, number>;
  primaryColor: string;
  suitColor: string;
  accentColor: string;
}

/** Pure stat calculator summing Helm + Chest + Boots and activating full 3-piece Set Bonuses. */
export function computeArmorStats(equipped?: EquippedArmorMap): ComputedArmorStats {
  let bonusHp = 0;
  let bonusShield = 0;
  let armorRating = 0;
  let hazardResist = 0;
  let allResist = 0;
  let moveSpeedAdd = 0;
  let detectionCut = 0;
  let bonusBagSlots = 0;
  const setCounts: Record<string, number> = {};

  let visualPiece: ArmorPieceDef | null = null;
  for (let i = 0; i < ARMOR_SLOTS.length; i++) {
    const slot = ARMOR_SLOTS[i];
    const piece = getArmorPiece(equipped?.[slot]);
    if (!piece) continue;
    bonusHp += piece.stats.bonusHp;
    bonusShield += piece.stats.bonusShield;
    armorRating += piece.stats.armorRating;
    hazardResist += piece.stats.hazardResist;
    allResist += piece.stats.allResist;
    moveSpeedAdd += piece.stats.moveSpeedAdd;
    detectionCut += piece.stats.detectionCut;
    bonusBagSlots += piece.stats.bonusBagSlots;
    setCounts[piece.setId] = (setCounts[piece.setId] ?? 0) + 1;
    // Prefer Chest piece for visible Exo-Operator silhouette coloring, else Helm/Boots
    if (!visualPiece || slot === 'chest') visualPiece = piece;
  }

  let activeSet: ArmorSetDef | null = null;
  for (const [setId, count] of Object.entries(setCounts)) {
    if (count >= 3) {
      activeSet = ARMOR_SET_MAP.get(setId) ?? null;
      break;
    }
  }

  const bonusMods = activeSet?.setBonusMods;
  const visualSet = visualPiece ? ARMOR_SET_MAP.get(visualPiece.setId) : null;

  return {
    bonusHp,
    bonusShield,
    armorRating: Math.min(0.45, Number(armorRating.toFixed(3))),
    hazardResist: Math.min(0.65, Number(hazardResist.toFixed(3))),
    allResist: Math.min(0.35, Number(allResist.toFixed(3))),
    moveSpeedMult: Number((1 + moveSpeedAdd).toFixed(3)),
    detectionMult: Math.max(0.45, Number((1 - detectionCut).toFixed(3))),
    cooldownMult: bonusMods?.cooldownMult ?? 1.0,
    bonusBagSlots,
    harvestYieldMult: bonusMods?.harvestYieldMult ?? 1.0,
    reloadSpeedMult: bonusMods?.reloadSpeedMult ?? 1.0,
    shieldRegenMult: bonusMods?.shieldRegenMult ?? 1.0,
    stormDmgMult: bonusMods?.stormDmgMult ?? 1.0,
    critStealthMult: bonusMods?.critStealthMult ?? 1.0,
    extractMultBonus: bonusMods?.extractMultBonus ?? 0,
    activeSetBonus: activeSet ? `${activeSet.setBonusName}: ${activeSet.setBonusDesc}` : null,
    activeSetId: activeSet?.id ?? null,
    activeSetName: activeSet?.name ?? null,
    activeSetDesc: activeSet?.setBonusDesc ?? null,
    setCounts,
    primaryColor: visualSet?.primaryColor ?? '#1e293b',
    suitColor: visualSet?.suitColor ?? '#0c4a6e',
    accentColor: visualSet?.accentColor ?? '#38bdf8',
  };
}

export function canCraftArmorPiece(
  pieceId: string,
  save: Pick<PersistentSaveData, 'credits' | 'stash' | 'craftedArmor'>,
): { ok: boolean; reason?: string } {
  const piece = getArmorPiece(pieceId);
  if (!piece) return { ok: false, reason: 'Unknown armor piece' };
  if ((save.craftedArmor ?? []).includes(piece.id)) {
    return { ok: false, reason: 'Already crafted' };
  }
  if (save.credits < piece.credits) {
    return { ok: false, reason: `Need ${piece.credits} CR` };
  }
  for (const [m, need] of Object.entries(piece.mats)) {
    if ((save.stash[m as MaterialId] ?? 0) < (need ?? 0)) {
      return { ok: false, reason: `Need ${need} ${m}` };
    }
  }
  return { ok: true };
}

export function craftArmorPiece(
  save: PersistentSaveData,
  pieceId: string,
): { ok: boolean; reason?: string; piece?: ArmorPieceDef; save: PersistentSaveData } {
  const check = canCraftArmorPiece(pieceId, save);
  const piece = getArmorPiece(pieceId);
  if (!check.ok || !piece) {
    return { ok: false, reason: check.reason, save };
  }
  const nextStash = { ...save.stash };
  for (const [m, need] of Object.entries(piece.mats)) {
    nextStash[m as MaterialId] = Math.max(0, (nextStash[m as MaterialId] ?? 0) - (need ?? 0));
  }
  const nextCrafted = Array.from(new Set([...(save.craftedArmor ?? DEFAULT_STARTER_ARMOR_IDS), piece.id]));
  return {
    ok: true,
    piece,
    save: {
      ...save,
      credits: save.credits - piece.credits,
      stash: nextStash,
      craftedArmor: nextCrafted,
    },
  };
}

export function equipArmorPiece(
  save: PersistentSaveData,
  pieceId: string,
): { ok: boolean; reason?: string; piece?: ArmorPieceDef; save: PersistentSaveData } {
  const piece = getArmorPiece(pieceId);
  if (!piece) return { ok: false, reason: 'Unknown armor piece', save };
  const owned = new Set(save.craftedArmor ?? DEFAULT_STARTER_ARMOR_IDS);
  if (!owned.has(piece.id)) {
    return { ok: false, reason: 'Craft this piece first', save };
  }
  return {
    ok: true,
    piece,
    save: {
      ...save,
      equippedArmor: {
        ...(save.equippedArmor ?? {}),
        [piece.slot]: piece.id,
      },
    },
  };
}

export function unequipArmorSlot(
  save: PersistentSaveData,
  slot: ArmorSlot,
): PersistentSaveData {
  const next: EquippedArmorMap = { ...(save.equippedArmor ?? {}) };
  delete next[slot];
  return { ...save, equippedArmor: next };
}

/**
 * Deterministic sanity check verifying:
 *   1. 3-slot stat summation (Chrono-Aegis total stats + colors)
 *   2. Partial (2/3) vs full (3/3) Set Bonus activation
 *   3. Crafting affordability check & exact Credits/material deduction
 *   4. Equip / unequip safety (blocks unowned pieces)
 *   5. Legacy / corrupt save migration safety
 */
export function runArmorEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Partial (2/3) Chrono-Aegis has NO set bonus
  const partialStats = computeArmorStats({
    helm: 'chrono_aegis_helm',
    chest: 'chrono_aegis_chest',
  });
  assert(
    partialStats.activeSetBonus === null &&
      partialStats.cooldownMult === 1.0 &&
      partialStats.extractMultBonus === 0 &&
      partialStats.bonusHp === 58 &&
      partialStats.bonusShield === 64,
    `Expected partial Chrono-Aegis stats without set bonus, got ${JSON.stringify(partialStats)}`,
  );

  // 2. Full (3/3) Chrono-Aegis activates set bonus & exact summation
  const fullChrono = computeArmorStats({
    helm: 'chrono_aegis_helm',
    chest: 'chrono_aegis_chest',
    boots: 'chrono_aegis_boots',
  });
  assert(
    fullChrono.activeSetId === 'chrono_aegis' &&
      fullChrono.bonusHp === 80 &&
      fullChrono.bonusShield === 90 &&
      Math.abs(fullChrono.allResist - 0.22) < 0.005 &&
      fullChrono.bonusBagSlots === 4 &&
      Math.abs(fullChrono.cooldownMult - 0.82) < 0.005 &&
      Math.abs(fullChrono.extractMultBonus - 0.15) < 0.005,
    `Expected full Chrono-Aegis stats & bonus, got ${JSON.stringify(fullChrono)}`,
  );

  // 3. Shadow-Weave 3pc bonus (+12% move, -20% detect, +25% crit/stealth)
  const fullShadow = computeArmorStats({
    helm: 'shadow_weave_helm',
    chest: 'shadow_weave_chest',
    boots: 'shadow_weave_boots',
  });
  assert(
    fullShadow.activeSetId === 'shadow_weave' &&
      Math.abs(fullShadow.moveSpeedMult - 1.12) < 0.005 &&
      Math.abs(fullShadow.detectionMult - 0.8) < 0.005 &&
      Math.abs(fullShadow.critStealthMult - 1.25) < 0.005,
    `Expected full Shadow-Weave bonus, got ${JSON.stringify(fullShadow)}`,
  );

  // 4. Crafting affordability & deduction + equip/unequip safety
  const mockSave = {
    credits: 500,
    essence: 10,
    stash: {
      Wood: 10, Stone: 10, Coal: 5, Copper: 5, Iron: 6, Gold: 0, Silicon: 0, Sulfur: 0,
      Quartz: 0, Obsidian: 0, Cobalt: 0, Titanium: 0, Uranium: 0, Mithril: 0,
      'Aether Shard': 0, 'Rift Core': 0,
    },
    consumables: {},
    unlockedAbilities: [],
    equippedAbilities: { movement: '', tactical: '', utility: '', ultimate: '' },
    unlockedWeapons: [],
    equippedWeaponId: '',
    insuredWeaponId: '',
    weaponMods: {},
    weaponInfusions: {},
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
    craftedArmor: [...DEFAULT_STARTER_ARMOR_IDS],
    equippedArmor: {},
  } as PersistentSaveData;

  const blockEquip = equipArmorPiece(mockSave, 'vanguard_composite_helm');
  assert(!blockEquip.ok, 'Expected equipping uncrafted piece blocked');

  const craftOk = craftArmorPiece(mockSave, 'vanguard_composite_helm');
  assert(
    craftOk.ok &&
      craftOk.save.credits === 280 &&
      craftOk.save.stash.Iron === 2 &&
      craftOk.save.stash.Copper === 3 &&
      (craftOk.save.craftedArmor ?? []).includes('vanguard_composite_helm'),
    `Craft Vanguard Helm deduction failed: ${JSON.stringify(craftOk)}`,
  );

  const equipOk = equipArmorPiece(craftOk.save, 'vanguard_composite_helm');
  assert(equipOk.ok && equipOk.save.equippedArmor?.helm === 'vanguard_composite_helm', 'Equip crafted helm failed');

  const uneq = unequipArmorSlot(equipOk.save, 'helm');
  assert(uneq.equippedArmor?.helm === undefined, 'Unequip helm failed');

  // 5. Legacy / corrupt save migration safety
  const migCrafted = migrateCraftedArmor(['scavenger_weave_helm', 'invalid_piece', 123]);
  const migEquipped = migrateEquippedArmor({ helm: 'chrono_aegis_helm', chest: 'scavenger_weave_boots', boots: 'scavenger_weave_boots' }, migCrafted);
  assert(
    migCrafted.length === 3 &&
      migEquipped.helm === undefined &&
      migEquipped.chest === undefined &&
      migEquipped.boots === 'scavenger_weave_boots',
    `Unexpected armor migration: ${JSON.stringify({ migCrafted, migEquipped })}`,
  );

  return { ok: errors.length === 0, errors };
}
