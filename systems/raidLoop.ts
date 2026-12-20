import { ABILITIES, MATERIALS, WEAPONS } from '../constants';
import type {
  ExtractBeaconType,
  MaterialId,
  PersistentSaveData,
  RaidBagState,
  RaidRelicItem,
  RaidStats,
  SafePocketItem,
} from '../types';
import { getToolUpgradeSpec } from './harvestingEngine';

export interface CapacityTier {
  tier: number;
  slots: number;
  label: string;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
}

export const BACKPACK_TIERS: CapacityTier[] = [
  { tier: 1, slots: 12, label: 'Scout Pack', credits: 0, mats: {} },
  { tier: 2, slots: 20, label: 'Tactical Rig', credits: 420, mats: { Iron: 6, Copper: 4 } },
  { tier: 3, slots: 30, label: 'Exo-Hauler', credits: 960, mats: { Titanium: 4, Cobalt: 4 } },
  { tier: 4, slots: 44, label: 'Void Vault Pack', credits: 1850, mats: { Mithril: 3, 'Aether Shard': 2 } },
];

export const SAFE_POCKET_TIERS: CapacityTier[] = [
  { tier: 1, slots: 1, label: 'Single Pouch', credits: 0, mats: {} },
  { tier: 2, slots: 2, label: 'Dual Alpha Case', credits: 650, mats: { Silicon: 4, Gold: 2 } },
  { tier: 3, slots: 3, label: 'Gamma Lockbox', credits: 1450, mats: { Cobalt: 3, Obsidian: 2 } },
];

export const EXTRACT_BEACON_META: Record<
  ExtractBeaconType,
  { name: string; short: string; holdSeconds: number; color: string; desc: string; waveRate: number; bonusMult: number }
> = {
  loud: {
    name: 'Helipad Flare (Fast & Loud)',
    short: 'FAST',
    holdSeconds: 10,
    color: '#10b981',
    desc: '10s hold · Heavy waves & huge flare',
    waveRate: 4.5,
    bonusMult: 0,
  },
  stealth: {
    name: 'Side Tunnel (Stealth)',
    short: 'QUIET',
    holdSeconds: 20,
    color: '#38bdf8',
    desc: '20s hold · Quiet & smaller waves',
    waveRate: 9.5,
    bonusMult: 0.15,
  },
  rift: {
    name: 'Rift Portal (High-Value)',
    short: 'RIFT',
    holdSeconds: 14,
    color: '#c084fc',
    desc: 'Needs Vault Core or Boss KO · +0.5x payout',
    waveRate: 6.2,
    bonusMult: 0.5,
  },
};

export function getBackpackSlots(tier: number): number {
  return (BACKPACK_TIERS.find((t) => t.tier === tier) ?? BACKPACK_TIERS[0]).slots;
}

export function getSafePocketSlots(tier: number): number {
  return (SAFE_POCKET_TIERS.find((t) => t.tier === tier) ?? SAFE_POCKET_TIERS[0]).slots;
}

export function createEmptyRaidBag(): RaidBagState {
  return { credits: 0, essence: 0, materials: {}, relics: [], totalValue: 0 };
}

export function countBagSlots(bag: RaidBagState): number {
  const matTypes = Object.values(bag.materials).filter((v) => (v ?? 0) > 0).length;
  return matTypes + bag.relics.length + (bag.credits > 0 ? 1 : 0);
}

export function computeBagValue(bag: RaidBagState): number {
  let sum = bag.credits + bag.essence * 15;
  for (const [m, amt] of Object.entries(bag.materials)) {
    const def = MATERIALS[m as MaterialId];
    if (def && amt) sum += def.value * amt;
  }
  for (const r of bag.relics) sum += r.value;
  return Math.round(sum);
}

export function addMaterialToBag(
  bag: RaidBagState,
  material: MaterialId,
  amount: number,
  maxSlots: number,
): { bag: RaidBagState; accepted: boolean; full: boolean } {
  const hasSlot = (bag.materials[material] ?? 0) > 0;
  if (!hasSlot && countBagSlots(bag) >= maxSlots) {
    return { bag, accepted: false, full: true };
  }
  const nextMats = { ...bag.materials, [material]: (bag.materials[material] ?? 0) + amount };
  const next: RaidBagState = { ...bag, materials: nextMats };
  next.totalValue = computeBagValue(next);
  return { bag: next, accepted: true, full: false };
}

export function addCreditsToBag(bag: RaidBagState, credits: number, essence = 0): RaidBagState {
  const next: RaidBagState = {
    ...bag,
    credits: bag.credits + credits,
    essence: bag.essence + essence,
  };
  next.totalValue = computeBagValue(next);
  return next;
}

export function addRelicToBag(bag: RaidBagState, relic: RaidRelicItem): RaidBagState {
  // High-value relics always claim room in the raid bag!
  const next: RaidBagState = {
    ...bag,
    relics: [...bag.relics, relic],
  };
  next.totalValue = computeBagValue(next);
  return next;
}

export interface TrophyPerks {
  lootMult: number;
  shieldMult: number;
  speedMult: number;
  xpMult: number;
  critBonus: number;
  dmgMult: number;
  activeList: string[];
}

const NAMED_TROPHY_PERKS: Record<string, { label: string; apply: (p: TrophyPerks) => void }> = {
  'Sunken Crate Relic': { label: '+5% Loot Value', apply: (p) => { p.lootMult += 0.05; } },
  'Bioluminescent Koi': { label: '+8% Max Shield', apply: (p) => { p.shieldMult += 0.08; } },
  'Leviathan Scale': { label: '+10% Move Speed', apply: (p) => { p.speedMult += 0.1; } },
  'Colossus Core Plating': { label: '+6% Max Shield', apply: (p) => { p.shieldMult += 0.06; } },
  'Leviathan Optic Matrix': { label: '+4% Crit Bonus', apply: (p) => { p.critBonus += 0.04; } },
  'Golem Heartstone': { label: '+8% Loot Value', apply: (p) => { p.lootMult += 0.08; } },
  'Kraken Pressure Valve': { label: '+5% Move Speed', apply: (p) => { p.speedMult += 0.05; } },
  'Drake Ember Horn': { label: '+5% Weapon DMG', apply: (p) => { p.dmgMult += 0.05; } },
  'Titan Frost Core': { label: '+6% Max Shield', apply: (p) => { p.shieldMult += 0.06; } },
  'Convoy Supercharger': { label: '+5% Move Speed', apply: (p) => { p.speedMult += 0.05; } },
  'Pharaoh Solar Crown': { label: '+10% Extract XP', apply: (p) => { p.xpMult += 0.1; } },
  'Seraph Halo Shard': { label: '+6% Crit Bonus', apply: (p) => { p.critBonus += 0.06; } },
  'Matriarch Spore Sac': { label: '+8% Loot Value', apply: (p) => { p.lootMult += 0.08; } },
  'Dreadnought Mainspring': { label: '+6% Weapon DMG', apply: (p) => { p.dmgMult += 0.06; } },
  'Sovereign Rift Crown': { label: '+15% Loot & +15% XP', apply: (p) => { p.lootMult += 0.15; p.xpMult += 0.15; } },
};

export function computeTrophyPerks(trophies: string[]): TrophyPerks {
  const perks: TrophyPerks = { lootMult: 1, shieldMult: 1, speedMult: 1, xpMult: 1, critBonus: 0, dmgMult: 1, activeList: [] };
  let legacyBossCount = 0;
  for (const t of trophies) {
    const f = NAMED_TROPHY_PERKS[t];
    if (f) {
      f.apply(perks);
      perks.activeList.push(`${t}: ${f.label}`);
    } else {
      legacyBossCount += 1;
    }
  }
  if (legacyBossCount > 0) {
    const xpAdd = Math.min(0.45, legacyBossCount * 0.08);
    perks.xpMult += xpAdd;
    perks.critBonus += Math.min(0.2, legacyBossCount * 0.04);
    perks.activeList.push(`Boss Relics (${legacyBossCount}): +${Math.round(xpAdd * 100)}% Extract XP`);
  }
  return perks;
}

export function computeHeatState(heatScore: number): {
  level: number;
  progress: number;
  label: string;
  rarityBoost: number;
  bloodTint: number;
} {
  const clamped = Math.max(0, Math.min(499, heatScore));
  const level = Math.min(5, 1 + Math.floor(clamped / 100));
  const progress = level >= 5 ? 100 : Math.round(clamped % 100);
  const label =
    level === 1 ? 'CALM' : level === 2 ? 'ALERT' : level === 3 ? 'HUNTER' : level === 4 ? 'CRITICAL' : 'MANHUNT';
  return {
    level,
    progress,
    label,
    rarityBoost: (level - 1) * 0.25,
    bloodTint: level >= 4 ? (level === 5 ? 0.34 : 0.18) : 0,
  };
}

export function computeExtractionMultiplier(params: {
  heatLevel: number;
  timeInRaid: number;
  bossDefeated: boolean;
  contractDone: boolean;
  extractType: ExtractBeaconType | '';
  fortified: boolean;
  relicCount: number;
}): { total: number; breakdown: Array<{ label: string; mult: number }> } {
  let total = 1.0;
  const breakdown: Array<{ label: string; mult: number }> = [{ label: 'Base Haul', mult: 1.0 }];

  if (params.heatLevel >= 2) {
    const hBonus = (params.heatLevel - 1) * 0.15;
    total += hBonus;
    breakdown.push({ label: `Heat Lv.${params.heatLevel}`, mult: hBonus });
  }
  if (params.timeInRaid >= 90) {
    const tBonus = Math.min(0.25, Math.floor(params.timeInRaid / 90) * 0.1);
    total += tBonus;
    breakdown.push({ label: 'Deep Raid Time', mult: tBonus });
  }
  if (params.contractDone) {
    total += 0.25;
    breakdown.push({ label: 'Contract Done', mult: 0.25 });
  }
  if (params.bossDefeated) {
    total += 0.35;
    breakdown.push({ label: 'Apex Boss KO', mult: 0.35 });
  }
  if (params.relicCount > 0) {
    const rBonus = Math.min(0.3, params.relicCount * 0.15);
    total += rBonus;
    breakdown.push({ label: `${params.relicCount} Relic(s)`, mult: rBonus });
  }
  if (params.fortified) {
    total += 0.2;
    breakdown.push({ label: 'Fortified Beacon', mult: 0.2 });
  }
  if (params.extractType === 'rift') {
    total += 0.5;
    breakdown.push({ label: 'Rift Beacon Bonus', mult: 0.5 });
  } else if (params.extractType === 'stealth') {
    total += 0.15;
    breakdown.push({ label: 'Quiet Extract', mult: 0.15 });
  }

  return {
    total: Number(Math.min(2.5, total).toFixed(2)),
    breakdown,
  };
}

export function computeExtractGrade(stats: RaidStats | null): 'S' | 'A' | 'B' | 'C' {
  if (!stats) return 'C';
  const score =
    (stats.bankedValue ?? stats.lootValue) +
    stats.kills * 120 +
    (stats.bossDefeated ? 900 : 0) +
    stats.vaultsHacked * 350 +
    stats.airdropsLooted * 450 +
    (stats.peakHeat ?? 1) * 180;
  if (score >= 2400) return 'S';
  if (score >= 1350) return 'A';
  if (score >= 700) return 'B';
  return 'C';
}

export interface UpgradeGoal {
  id: string;
  category: 'weapon' | 'ability' | 'backpack' | 'pocket' | 'tool';
  title: string;
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
  benefit: string;
}

export function getAvailableUpgradeGoals(save: PersistentSaveData): UpgradeGoal[] {
  const goals: UpgradeGoal[] = [];

  const nextTool = getToolUpgradeSpec(save.toolTier ?? 1);
  if (nextTool) {
    goals.push({
      id: `tool_${nextTool.toTier}`,
      category: 'tool',
      title: `Multitool T${nextTool.toTier}: ${nextTool.name}`,
      credits: nextTool.credits,
      mats: nextTool.mats,
      benefit: `Unlocks ${nextTool.unlocksLabel}`,
    });
  }

  const nextBp = BACKPACK_TIERS.find((t) => t.tier === (save.backpackTier ?? 1) + 1);
  if (nextBp) {
    goals.push({
      id: `bp_${nextBp.tier}`,
      category: 'backpack',
      title: `Backpack Lv.${nextBp.tier}: ${nextBp.label}`,
      credits: nextBp.credits,
      mats: nextBp.mats,
      benefit: `${nextBp.slots} Raid Bag slots`,
    });
  }

  const nextSp = SAFE_POCKET_TIERS.find((t) => t.tier === (save.safePocketTier ?? 1) + 1);
  if (nextSp) {
    goals.push({
      id: `sp_${nextSp.tier}`,
      category: 'pocket',
      title: `Safe Pocket Lv.${nextSp.tier}: ${nextSp.label}`,
      credits: nextSp.credits,
      mats: nextSp.mats,
      benefit: `${nextSp.slots} death-protected slot(s)`,
    });
  }

  const nextWeapon = WEAPONS.filter((w) => w.cost > 0 && !save.unlockedWeapons.includes(w.id))
    .sort((a, b) => a.cost - b.cost)[0];
  if (nextWeapon) {
    goals.push({
      id: `wpn_${nextWeapon.id}`,
      category: 'weapon',
      title: nextWeapon.name,
      credits: nextWeapon.cost,
      mats: {},
      benefit: `${nextWeapon.rarity} ${nextWeapon.cls}`,
    });
  }

  const nextAb = ABILITIES.filter((a) => a.unlockCost > 0 && !save.unlockedAbilities.includes(a.id))
    .sort((a, b) => a.unlockCost - b.unlockCost)[0];
  if (nextAb) {
    goals.push({
      id: `ab_${nextAb.id}`,
      category: 'ability',
      title: nextAb.name,
      credits: nextAb.unlockCost,
      mats: {},
      benefit: `${nextAb.slot.toUpperCase()} ability`,
    });
  }

  return goals;
}

export function bagMaterialEntries(bag: RaidBagState): Array<[MaterialId, number]> {
  return (Object.entries(bag.materials) as Array<[MaterialId, number]>).filter(([, v]) => (v ?? 0) > 0);
}

export function getSafePocketValue(items: SafePocketItem[]): number {
  return items.reduce((acc, it) => acc + it.value, 0);
}
