import { BUILD_GRID, BUILD_PIECES } from '../data/crafting';
import type { BuildPieceDef, BuildPieceType, BuildTheme, MaterialId, PlacedBuild } from '../types';

/**
 * Deterministic Structural Physics Integrity, Socket Snapping & Dismantle Engine
 * (LEGO Fortnite Odyssey-style). Zero React dependency, zero per-frame state storms.
 */

export type BuildSocketKind =
  | 'ground'
  | 'foundation_edge'
  | 'wall_edge'
  | 'wall_top'
  | 'ramp_edge'
  | 'pillar_corner'
  | 'ladder_mount'
  | 'catwalk_edge'
  | 'surface_top'
  | 'chassis_wheel'
  | 'chassis_thruster'
  | 'chassis_front'
  | 'chassis_wing'
  | 'chassis_top'
  | 'none';

export const MAX_SUPPORT_HOPS = 3; // 0 = 100%, 1 = 75%, 2 = 50%, 3 = 25%, >=4 = unsupported (0%)
export const STABILITY_BY_HOP: readonly number[] = Object.freeze([100, 75, 50, 25, 0]);
export const ANCHOR_GROUND_Y = 0.15;
export const ZIP_MAX_DIST = 85;

// ============================================================================
// 7-THEME MATERIAL DURABILITY TIERS & UPGRADE / REPAIR ENGINE (Phase 3 Pass 23)
// ============================================================================

export type BuildDamageKind = 'kinetic' | 'energy' | 'explosive' | 'thermal';

export interface BuildThemeTierDef {
  theme: BuildTheme;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  label: string;
  hpMult: number;
  kineticResist: number;
  explosiveResist: number;
  thermalResist: number;
  energyResist: number;
  allResist: number;
  selfRepairPerSec: number;
  reflectPct: number;
  perkShort: string;
  perkDesc: string;
  upgradeCost: Partial<Record<MaterialId, number>>;
}

export const BUILD_THEME_ORDER: readonly BuildTheme[] = Object.freeze([
  'Timber',
  'Sandstone',
  'Concrete',
  'Clockwork',
  'Neon',
  'Obsidian',
  'Crystal',
]);

export const BUILD_THEME_TIERS: Readonly<Record<BuildTheme, BuildThemeTierDef>> = Object.freeze({
  Timber: {
    theme: 'Timber',
    tier: 1,
    label: 'T1',
    hpMult: 1.0,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0,
    energyResist: 0,
    allResist: 0,
    selfRepairPerSec: 0,
    reflectPct: 0,
    perkShort: 'Starter Frame',
    perkDesc: '1.0× HP · 0% resist · Starter wood framing',
    upgradeCost: {},
  },
  Sandstone: {
    theme: 'Sandstone',
    tier: 2,
    label: 'T2',
    hpMult: 1.35,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0.1,
    energyResist: 0,
    allResist: 0,
    selfRepairPerSec: 0,
    reflectPct: 0,
    perkShort: '10% Thermal',
    perkDesc: '1.35× HP · 10% thermal resist',
    upgradeCost: { Stone: 2, Quartz: 1 },
  },
  Concrete: {
    theme: 'Concrete',
    tier: 3,
    label: 'T3',
    hpMult: 1.8,
    kineticResist: 0.18,
    explosiveResist: 0.18,
    thermalResist: 0,
    energyResist: 0,
    allResist: 0,
    selfRepairPerSec: 0,
    reflectPct: 0,
    perkShort: '18% Kin/Exp',
    perkDesc: '1.8× HP · 18% kinetic & explosive resist',
    upgradeCost: { Stone: 3, Iron: 2 },
  },
  Clockwork: {
    theme: 'Clockwork',
    tier: 4,
    label: 'T4',
    hpMult: 2.25,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0,
    energyResist: 0,
    allResist: 0.22,
    selfRepairPerSec: 2,
    reflectPct: 0,
    perkShort: '22% All +2HP/s',
    perkDesc: '2.25× HP · 22% all-resist · +2 HP/s self-repair out of combat',
    upgradeCost: { Copper: 3, Iron: 2, Gold: 1 },
  },
  Neon: {
    theme: 'Neon',
    tier: 5,
    label: 'T5',
    hpMult: 2.75,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0,
    energyResist: 0.28,
    allResist: 0,
    selfRepairPerSec: 0,
    reflectPct: 0,
    perkShort: '28% Eng/Cryo',
    perkDesc: '2.75× HP · 28% energy & cryo resist',
    upgradeCost: { Silicon: 3, Cobalt: 2 },
  },
  Obsidian: {
    theme: 'Obsidian',
    tier: 6,
    label: 'T6',
    hpMult: 3.5,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0,
    energyResist: 0,
    allResist: 0.38,
    selfRepairPerSec: 0,
    reflectPct: 0,
    perkShort: '38% All-Resist',
    perkDesc: '3.5× HP · 38% all-resist bunker plating',
    upgradeCost: { Obsidian: 2, Titanium: 2 },
  },
  Crystal: {
    theme: 'Crystal',
    tier: 7,
    label: 'T7',
    hpMult: 4.5,
    kineticResist: 0,
    explosiveResist: 0,
    thermalResist: 0,
    energyResist: 0,
    allResist: 0.45,
    selfRepairPerSec: 0,
    reflectPct: 0.15,
    perkShort: '45% All +15% Refl',
    perkDesc: '4.5× HP · 45% all-resist · Reflects 15% damage back to attackers',
    upgradeCost: { Quartz: 3, Mithril: 2, 'Aether Shard': 1 },
  },
});

const PIECE_BASE_HP: Readonly<Partial<Record<BuildPieceType, number>>> = Object.freeze({
  foundation: 240,
  blast_door: 240,
  glass_dome: 240,
  wall: 200,
  window: 200,
  doorway: 200,
  stairs: 200,
  ramp: 200,
  roof: 200,
  pillar: 200,
  half_wall: 160,
  catwalk: 160,
  fence: 130,
  ladder: 130,
  zip_anchor: 130,
  turret: 220,
  shield_gen: 220,
  workbench: 220,
  campfire: 220,
  teleporter: 220,
  hover_skiff: 350,
  solar_panel: 220,
  healing_beacon: 220,
  loot_crate_storage: 220,
  laser_tripwire: 220,
  blast_furnace: 220,
  anvil_reforger: 220,
  brewing_lab: 220,
  arcane_table: 220,
  loom_tailor: 220,
  electronics_bench: 220,
  rift_generator: 260,
  power_relay: 150,
  cryo_turret: 230,
  dynamic_chassis: 260,
  power_wheel: 180,
  rocket_thruster: 170,
  driver_seat: 160,
  rift_battery: 190,
  ram_bumper: 320,
  cargo_pod: 240,
  lift_balloon: 210,
  glider_wing: 200,
  mining_drill: 280,
  vehicle_turret: 250,
});

export function getBuildThemeTier(theme: BuildTheme): BuildThemeTierDef {
  return BUILD_THEME_TIERS[theme] ?? BUILD_THEME_TIERS.Timber;
}

export function computePieceMaxHp(type: BuildPieceType, theme: BuildTheme): number {
  const base = PIECE_BASE_HP[type] ?? 200;
  const mult = getBuildThemeTier(theme).hpMult;
  return Math.max(10, Math.round(base * mult));
}

/**
 * Upgrading to a higher tier pays the target tier's upgrade cost.
 * Cosmetic repainting to an equal or lower tier is FREE inside the Home Citadel
 * and costs 1 Wood (Timber) or 1 Stone (other themes) in raids.
 */
export function computeThemeUpgradeCost(
  fromTheme: BuildTheme,
  toTheme: BuildTheme,
  isHub: boolean,
): Partial<Record<MaterialId, number>> {
  const fromDef = getBuildThemeTier(fromTheme);
  const toDef = getBuildThemeTier(toTheme);
  if (fromTheme === toTheme) return {};
  if (toDef.tier > fromDef.tier) {
    return { ...toDef.upgradeCost };
  }
  if (isHub) return {};
  return toTheme === 'Timber' ? { Wood: 1 } : { Stone: 1 };
}

/** Modest repair material cost scaled to missing HP ratio (always FREE in Home Citadel). */
export function computeBuildRepairCost(
  build: Pick<PlacedBuild, 'type' | 'hp' | 'maxHp'>,
  isHub = false,
): Partial<Record<MaterialId, number>> {
  if (isHub) return {};
  const maxHp = Math.max(1, build.maxHp);
  const missing = Math.max(0, maxHp - build.hp);
  if (missing < 1) return {};
  const missingRatio = Math.min(1, missing / maxHp);
  const pd = getPieceDef(build.type);
  const out: Partial<Record<MaterialId, number>> = {};
  const entries = Object.entries(pd.cost);
  for (let i = 0; i < entries.length; i++) {
    const [mat, qty] = entries[i];
    if (!qty || qty <= 0) continue;
    const scaled = Math.floor(qty * missingRatio * 0.5);
    if (scaled > 0) out[mat as MaterialId] = scaled;
  }
  // Guarantee at least 1 unit of the primary material when actually damaged in a raid.
  if (Object.keys(out).length === 0 && entries.length > 0) {
    out[entries[0][0] as MaterialId] = 1;
  }
  return out;
}

export interface BuildDamageResult {
  nextHp: number;
  appliedDamage: number;
  reflectedDamage: number;
  destroyed: boolean;
}

/** Apply theme resistance to incoming build damage & calculate Crystal damage reflection. */
export function applyBuildDamage(
  build: Pick<PlacedBuild, 'theme' | 'hp' | 'maxHp'>,
  rawDamage: number,
  damageKind: BuildDamageKind = 'kinetic',
): BuildDamageResult {
  const safeRaw = Number.isFinite(rawDamage) && rawDamage > 0 ? rawDamage : 0;
  if (safeRaw <= 0) {
    return { nextHp: build.hp, appliedDamage: 0, reflectedDamage: 0, destroyed: build.hp <= 0 };
  }
  const tier = getBuildThemeTier(build.theme);
  let specificResist = 0;
  if (damageKind === 'kinetic') specificResist = tier.kineticResist;
  else if (damageKind === 'explosive') specificResist = tier.explosiveResist;
  else if (damageKind === 'thermal') specificResist = tier.thermalResist;
  else if (damageKind === 'energy') specificResist = tier.energyResist;

  const totalResist = Math.min(0.75, Math.max(tier.allResist, specificResist));
  const appliedDamage = Math.max(1, Math.round(safeRaw * (1 - totalResist)));
  const reflectedDamage = tier.reflectPct > 0 ? Math.max(1, Math.round(safeRaw * tier.reflectPct)) : 0;
  const nextHp = Math.max(0, Math.round(build.hp - appliedDamage));

  return {
    nextHp,
    appliedDamage,
    reflectedDamage,
    destroyed: nextHp <= 0,
  };
}

export interface BuildUpgradePreview {
  action: 'upgrade' | 'repair' | 'repaint' | 'blocked';
  label: string;
  cost: Partial<Record<MaterialId, number>>;
  canAfford: boolean;
  newMaxHp: number;
  newHp: number;
}

/** Pure inspect helper powering the HUD Upgrade/Repair/Repaint target readout. */
export function previewUpgradeOrRepair(
  build: PlacedBuild,
  targetTheme: BuildTheme,
  inventory: Partial<Record<MaterialId, number>>,
  isHub: boolean,
): BuildUpgradePreview {
  const fromDef = getBuildThemeTier(build.theme);
  const toDef = getBuildThemeTier(targetTheme);
  const canAffordCost = (cost: Partial<Record<MaterialId, number>>) =>
    Object.entries(cost).every(([m, n]) => (inventory[m as MaterialId] ?? 0) >= (n ?? 0));

  if (build.theme === targetTheme) {
    const repairCost = computeBuildRepairCost(build, isHub);
    if (build.hp >= build.maxHp) {
      return {
        action: 'blocked',
        label: `FULL HP (${build.theme} ${fromDef.label})`,
        cost: {},
        canAfford: false,
        newMaxHp: build.maxHp,
        newHp: build.maxHp,
      };
    }
    const missing = Math.round(build.maxHp - build.hp);
    return {
      action: 'repair',
      label: isHub ? `FREE REPAIR (+${missing} HP)` : `REPAIR ${build.theme} (+${missing} HP)`,
      cost: repairCost,
      canAfford: isHub || canAffordCost(repairCost),
      newMaxHp: build.maxHp,
      newHp: build.maxHp,
    };
  }

  const cost = computeThemeUpgradeCost(build.theme, targetTheme, isHub);
  const newMaxHp = computePieceMaxHp(build.type, targetTheme);
  const ratio = Math.max(0, Math.min(1, build.hp / Math.max(1, build.maxHp)));
  const isUpgrade = toDef.tier > fromDef.tier;
  const newHp = isUpgrade
    ? Math.min(newMaxHp, Math.max(build.hp, Math.round(ratio * newMaxHp)))
    : Math.min(newMaxHp, Math.max(1, Math.round(ratio * newMaxHp)));
  const hpDiff = newMaxHp - build.maxHp;

  return {
    action: isUpgrade ? 'upgrade' : 'repaint',
    label: isUpgrade
      ? `UPGRADE ${build.theme} → ${targetTheme} (${hpDiff >= 0 ? '+' : ''}${hpDiff} Max HP)`
      : isHub
        ? `FREE REPAINT → ${targetTheme}`
        : `REPAINT ${build.theme} → ${targetTheme}`,
    cost,
    canAfford: canAffordCost(cost),
    newMaxHp,
    newHp,
  };
}

export interface UpgradeOrRepairResult {
  ok: boolean;
  action: 'upgrade' | 'repair' | 'repaint' | 'none';
  reason?: string;
  builds: PlacedBuild[];
  updated: PlacedBuild | null;
  previousTheme?: BuildTheme;
  previousMaxHp?: number;
  previousHp?: number;
  costPaid: Partial<Record<MaterialId, number>>;
}

/**
 * Pure in-place repair / tier-upgrade / cosmetic-repaint transition.
 * Validates affordability, deducts materials cleanly from `inventory` copy logic (caller applies `costPaid`),
 * and scales HP proportionally while NEVER dropping below previous HP on upgrades.
 */
export function upgradeOrRepairBuild(
  builds: readonly PlacedBuild[],
  targetId: string,
  targetTheme: BuildTheme,
  inventory: Partial<Record<MaterialId, number>>,
  isHub: boolean,
): UpgradeOrRepairResult {
  const idx = builds.findIndex((b) => b.id === targetId);
  if (idx === -1) {
    return { ok: false, action: 'none', reason: 'Target build not found', builds: [...builds], updated: null, costPaid: {} };
  }
  const cur = builds[idx];
  const preview = previewUpgradeOrRepair(cur, targetTheme, inventory, isHub);
  if (preview.action === 'blocked') {
    return { ok: false, action: 'none', reason: 'Already at full HP', builds: [...builds], updated: null, costPaid: {} };
  }
  if (!preview.canAfford) {
    return { ok: false, action: preview.action, reason: 'Missing upgrade/repair materials', builds: [...builds], updated: null, costPaid: preview.cost };
  }

  const updated: PlacedBuild = {
    ...cur,
    theme: targetTheme,
    maxHp: preview.newMaxHp,
    hp: preview.newHp,
  };
  const nextBuilds = [...builds];
  nextBuilds[idx] = updated;

  return {
    ok: true,
    action: preview.action,
    builds: nextBuilds,
    updated,
    previousTheme: cur.theme,
    previousMaxHp: cur.maxHp,
    previousHp: cur.hp,
    costPaid: preview.cost,
  };
}

/** Backwards-compatible sanitizer normalizing legacy Citadel builds without breaking/collapsing them. */
export function normalizeLegacyBuildHp(b: PlacedBuild): PlacedBuild {
  const expectedMax = computePieceMaxHp(b.type, b.theme);
  const maxHp = typeof b.maxHp === 'number' && Number.isFinite(b.maxHp) && b.maxHp >= 50 ? b.maxHp : expectedMax;
  const hp = typeof b.hp === 'number' && Number.isFinite(b.hp) && b.hp > 0 ? Math.min(maxHp, b.hp) : maxHp;
  return hp === b.hp && maxHp === b.maxHp ? b : { ...b, hp, maxHp };
}

const PIECE_DEF_MAP = new Map<BuildPieceType, BuildPieceDef>(
  BUILD_PIECES.map((p) => [p.id, p]),
);

const SYMMETRIC_BUILD_TYPES = new Set<BuildPieceType>([
  'foundation',
  'roof',
  'glass_dome',
  'pillar',
  'turret',
  'shield_gen',
  'campfire',
  'teleporter',
  'solar_panel',
  'healing_beacon',
  'zip_anchor',
  'rift_generator',
  'power_relay',
  'cryo_turret',
  'dynamic_chassis',
  'rift_battery',
  'lift_balloon',
]);

const CONTRAPTION_SNAP_TYPES = new Set<BuildPieceType>([
  'dynamic_chassis',
  'power_wheel',
  'rocket_thruster',
  'driver_seat',
  'rift_battery',
  'ram_bumper',
  'cargo_pod',
  'lift_balloon',
  'glider_wing',
  'mining_drill',
  'vehicle_turret',
]);

const CHASSIS_DECK_AUX_TYPES = new Set<BuildPieceType>([
  'shield_gen',
  'workbench',
  'turret',
  'cryo_turret',
  'solar_panel',
  'healing_beacon',
  'loot_crate_storage',
]);

const WALL_LIKE_TYPES = new Set<BuildPieceType>(['wall', 'window', 'doorway', 'half_wall', 'blast_door', 'fence']);
const FULL_WALL_TYPES = new Set<BuildPieceType>(['wall', 'window', 'doorway', 'blast_door']);
const HORIZONTAL_SLAB_TYPES = new Set<BuildPieceType>(['foundation', 'roof', 'glass_dome']);
const STRUCTURAL_CONNECTOR_TYPES = new Set<BuildPieceType>([
  'foundation',
  'roof',
  'glass_dome',
  'catwalk',
  'wall',
  'window',
  'doorway',
  'blast_door',
  'half_wall',
  'fence',
  'ramp',
  'stairs',
  'ladder',
  'pillar',
  'dynamic_chassis',
]);

export interface BuildSnapResult {
  x: number;
  y: number;
  z: number;
  rotY: number;
  snappedToId: string | null;
  socketKind: BuildSocketKind;
  socketPoint: { x: number; y: number; z: number } | null;
  supportLevel: number; // 0..4 (4 = unsupported overhang)
  stabilityPct: number; // 100 | 75 | 50 | 25 | 0
  duplicate: boolean;
  valid: boolean;
  invalidReason: string | null;
}

export interface StructuralSupportEntry {
  id: string;
  supportLevel: number;
  stability: number; // 0..100
  anchored: boolean;
}

export interface StructuralSupportMap {
  byId: Map<string, StructuralSupportEntry>;
  anchoredCount: number;
  unsupportedIds: string[];
}

export interface CascadeCollapseResult {
  remaining: PlacedBuild[];
  removed: PlacedBuild | null;
  collapsed: PlacedBuild[];
  totalRefund: Partial<Record<MaterialId, number>>;
}

function normAngleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function getPieceDef(type: BuildPieceType): BuildPieceDef {
  return PIECE_DEF_MAP.get(type) ?? BUILD_PIECES[0];
}

function getRotatedHalfExtents(b: { type: BuildPieceType; rotY: number }): { hw: number; h: number; hd: number } {
  const pd = getPieceDef(b.type);
  const rot90 = Math.abs(Math.sin(b.rotY)) > 0.7;
  return {
    hw: (rot90 ? pd.size[2] : pd.size[0]) * 0.5,
    h: pd.size[1],
    hd: (rot90 ? pd.size[0] : pd.size[2]) * 0.5,
  };
}

/** Check whether a piece touches terrain and therefore acts as a structural Anchor (100% stability). */
export function isGroundAnchor(b: Pick<PlacedBuild, 'y'>): boolean {
  return Number.isFinite(b.y) && b.y <= ANCHOR_GROUND_Y;
}

/** Determine whether two placed pieces are structurally connected in 3D space. */
export function areBuildsConnected(a: PlacedBuild, b: PlacedBuild): boolean {
  if (a.id === b.id) return false;
  const ea = getRotatedHalfExtents(a);
  const eb = getRotatedHalfExtents(b);

  const aMinX = a.x - ea.hw;
  const aMaxX = a.x + ea.hw;
  const aMinY = a.y;
  const aMaxY = a.y + ea.h;
  const aMinZ = a.z - ea.hd;
  const aMaxZ = a.z + ea.hd;

  const bMinX = b.x - eb.hw;
  const bMaxX = b.x + eb.hw;
  const bMinY = b.y;
  const bMaxY = b.y + eb.h;
  const bMinZ = b.z - eb.hd;
  const bMaxZ = b.z + eb.hd;

  // Tolerance allows clean snap-edge contact without requiring interpenetration.
  const padXZ = 0.55;
  const padY = 0.42;

  const overlapX = aMaxX + padXZ >= bMinX && bMaxX + padXZ >= aMinX;
  const overlapY = aMaxY + padY >= bMinY && bMaxY + padY >= aMinY;
  const overlapZ = aMaxZ + padXZ >= bMinZ && bMaxZ + padXZ >= aMinZ;
  if (!(overlapX && overlapY && overlapZ)) return false;

  // Require meaningful shared contact (avoid pure diagonal floating air corner touching air).
  const dx = Math.max(0, Math.max(aMinX - bMaxX, bMinX - aMaxX));
  const dz = Math.max(0, Math.max(aMinZ - bMaxZ, bMinZ - aMaxZ));
  const dy = Math.max(0, Math.max(aMinY - bMaxY, bMinY - aMaxY));
  if (dx > 0.55 || dz > 0.55 || dy > 0.42) return false;

  // If horizontally adjacent with vertical gap close to 0, require substantial edge overlap.
  const isSideBySide = Math.abs(a.y - b.y) < 0.8 && (dx > 0.05 || dz > 0.05);
  if (isSideBySide) {
    const sharedX = Math.min(aMaxX, bMaxX) - Math.max(aMinX, bMinX);
    const sharedZ = Math.min(aMaxZ, bMaxZ) - Math.max(aMinZ, bMinZ);
    // Corner-to-corner only (e.g. diagonal foundations) does not transfer cantilever load.
    if (sharedX < 0.45 && sharedZ < 0.45) return false;
  }

  return true;
}

/**
 * Breadth-First Search structural integrity graph from grounded Anchors (`y <= 0.15`).
 * Anchors start at hop 0 (100%). Each hop away reduces stability by 25% (100 -> 75 -> 50 -> 25).
 * Pieces with no path to any anchor or beyond `MAX_SUPPORT_HOPS` are flagged unsupported (0%).
 */
export function computeStructuralSupport(builds: readonly PlacedBuild[]): StructuralSupportMap {
  const byId = new Map<string, StructuralSupportEntry>();
  const queue: PlacedBuild[] = [];

  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (isGroundAnchor(b)) {
      byId.set(b.id, { id: b.id, supportLevel: 0, stability: 100, anchored: true });
      queue.push(b);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const curEntry = byId.get(cur.id);
    if (!curEntry) continue;
    const nextHop = curEntry.supportLevel + 1;
    // Non-structural props (turrets/stations) can sit on supports without bridging cantilevers further.
    if (!STRUCTURAL_CONNECTOR_TYPES.has(cur.type)) continue;

    for (let i = 0; i < builds.length; i++) {
      const cand = builds[i];
      if (byId.has(cand.id)) continue;
      if (!areBuildsConnected(cur, cand)) continue;
      if (nextHop > MAX_SUPPORT_HOPS) continue;
      const stability = STABILITY_BY_HOP[nextHop] ?? 0;
      byId.set(cand.id, {
        id: cand.id,
        supportLevel: nextHop,
        stability,
        anchored: true,
      });
      queue.push(cand);
    }
  }

  const unsupportedIds: string[] = [];
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (!byId.has(b.id)) {
      byId.set(b.id, { id: b.id, supportLevel: MAX_SUPPORT_HOPS + 1, stability: 0, anchored: false });
      unsupportedIds.push(b.id);
    }
  }

  return {
    byId,
    anchoredCount: builds.length - unsupportedIds.length,
    unsupportedIds,
  };
}

/** Check exact duplicate placement within the same cell (and orientation for directional pieces). */
export function isDuplicateBuild(
  existing: readonly PlacedBuild[],
  type: BuildPieceType,
  gx: number,
  gy: number,
  gz: number,
  rotY: number,
): boolean {
  const sym = SYMMETRIC_BUILD_TYPES.has(type);
  for (let i = 0; i < existing.length; i++) {
    const b = existing[i];
    if (b.type !== type) continue;
    if (Math.abs(b.x - gx) > 0.5 || Math.abs(b.y - gy) > 0.5 || Math.abs(b.z - gz) > 0.5) continue;
    if (sym) return true;
    const diff = Math.abs(normAngleDiff(b.rotY, rotY));
    if (diff < 0.3 || Math.abs(diff - Math.PI) < 0.3) return true;
  }
  return false;
}

/** Compute material refund for dismantling or cascading collapse of a placed build piece. */
export function computeRefundMaterials(
  pieceType: BuildPieceType,
  ratio = 0.75,
): Partial<Record<MaterialId, number>> {
  const safeRatio = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0.75;
  if (safeRatio <= 0) return {};
  const pd = getPieceDef(pieceType);
  const out: Partial<Record<MaterialId, number>> = {};
  for (const [mat, need] of Object.entries(pd.cost)) {
    const qty = need ?? 0;
    if (qty <= 0) continue;
    out[mat as MaterialId] = safeRatio >= 0.999 ? qty : Math.max(1, Math.floor(qty * safeRatio));
  }
  return out;
}

/**
 * Remove a supporting piece and cascade-collapse any upper pieces that lose ALL paths to an anchor.
 * Returns remaining builds, the removed piece, collapsed upper pieces, and combined 75%/ratio refund.
 */
export function resolveCascadeCollapse(
  builds: readonly PlacedBuild[],
  removedId: string,
  refundRatio = 0.75,
): CascadeCollapseResult {
  const targetIdx = builds.findIndex((b) => b.id === removedId);
  if (targetIdx === -1) {
    return { remaining: [...builds], removed: null, collapsed: [], totalRefund: {} };
  }

  const removed = builds[targetIdx];
  const preSupport = computeStructuralSupport(builds);
  const survivors = builds.filter((b) => b.id !== removedId);
  const postSupport = computeStructuralSupport(survivors);

  const remaining: PlacedBuild[] = [];
  const collapsed: PlacedBuild[] = [];

  for (let i = 0; i < survivors.length; i++) {
    const b = survivors[i];
    const wasAnchored = preSupport.byId.get(b.id)?.anchored ?? false;
    const isNowAnchored = postSupport.byId.get(b.id)?.anchored ?? false;
    // Collapse pieces that lost structural support (preserve untouched legacy floating pieces if any).
    if ((wasAnchored || !isGroundAnchor(b)) && !isNowAnchored) {
      collapsed.push(b);
    } else {
      remaining.push(b);
    }
  }

  const totalRefund: Partial<Record<MaterialId, number>> = {};
  const addCost = (type: BuildPieceType) => {
    const r = computeRefundMaterials(type, refundRatio);
    for (const [m, n] of Object.entries(r)) {
      if (n && n > 0) totalRefund[m as MaterialId] = (totalRefund[m as MaterialId] ?? 0) + n;
    }
  };
  addCost(removed.type);
  for (let i = 0; i < collapsed.length; i++) addCost(collapsed[i].type);

  return { remaining, removed, collapsed, totalRefund };
}

interface SocketCandidate {
  x: number;
  y: number;
  z: number;
  rotY: number;
  snappedToId: string;
  socketKind: BuildSocketKind;
  socketPoint: { x: number; y: number; z: number };
  scoreDist: number;
}

/**
 * LEGO Fortnite Odyssey-style socket snapping solver:
 * Checks nearby placed pieces for exact foundation edges, wall-edge sockets on foundations,
 * wall-top roof/floor sockets, ramp climb alignments, and pillar corner sockets.
 */
export function resolveBuildSnap(
  aimPoint: { x: number; y: number; z: number },
  playerYaw: number,
  pieceType: BuildPieceType,
  rotY: number,
  existingBuilds: readonly PlacedBuild[],
  gridSize = BUILD_GRID,
): BuildSnapResult {
  const half = gridSize * 0.5;
  const gx = Math.round(aimPoint.x / gridSize) * gridSize;
  const gz = Math.round(aimPoint.z / gridSize) * gridSize;

  let best: SocketCandidate | null = null;
  const tryCand = (
    x: number,
    y: number,
    z: number,
    rY: number,
    snappedToId: string,
    socketKind: BuildSocketKind,
    sx: number,
    sy: number,
    sz: number,
    bias = 0,
  ) => {
    const dist = Math.hypot(x - aimPoint.x, (y - aimPoint.y) * 0.7, z - aimPoint.z) + bias;
    if (dist > gridSize * 1.45) return;
    if (!best || dist < best.scoreDist) {
      best = {
        x, y, z, rotY: rY,
        snappedToId,
        socketKind,
        socketPoint: { x: sx, y: sy, z: sz },
        scoreDist: dist,
      };
    }
  };

  for (let i = 0; i < existingBuilds.length; i++) {
    const b = existingBuilds[i];
    if (Math.hypot(b.x - aimPoint.x, b.z - aimPoint.z) > gridSize * 2.4) continue;
    const pd = getPieceDef(b.type);
    const topY = b.y + pd.size[1];

    // 1. Wall / Half-Wall / Window / Doorway / Blast Door / Fence snapping onto Foundation / Roof top edges!
    if (WALL_LIKE_TYPES.has(pieceType) && (HORIZONTAL_SLAB_TYPES.has(b.type) || b.type === 'catwalk')) {
      const zOff = b.type === 'catwalk' ? pd.size[2] * 0.5 : half;
      tryCand(b.x, topY, b.z - zOff, 0, b.id, 'wall_edge', b.x, topY, b.z - zOff, -0.35);
      tryCand(b.x, topY, b.z + zOff, 0, b.id, 'wall_edge', b.x, topY, b.z + zOff, -0.35);
      if (b.type !== 'catwalk') {
        tryCand(b.x - half, topY, b.z, Math.PI / 2, b.id, 'wall_edge', b.x - half, topY, b.z, -0.35);
        tryCand(b.x + half, topY, b.z, Math.PI / 2, b.id, 'wall_edge', b.x + half, topY, b.z, -0.35);
      }
    }

    // 2. Pillar snapping onto Foundation / Roof corners!
    if (pieceType === 'pillar' && HORIZONTAL_SLAB_TYPES.has(b.type)) {
      const cOff = half - 0.15;
      tryCand(b.x - cOff, topY, b.z - cOff, 0, b.id, 'pillar_corner', b.x - cOff, topY, b.z - cOff, -0.3);
      tryCand(b.x + cOff, topY, b.z - cOff, 0, b.id, 'pillar_corner', b.x + cOff, topY, b.z - cOff, -0.3);
      tryCand(b.x - cOff, topY, b.z + cOff, 0, b.id, 'pillar_corner', b.x - cOff, topY, b.z + cOff, -0.3);
      tryCand(b.x + cOff, topY, b.z + cOff, 0, b.id, 'pillar_corner', b.x + cOff, topY, b.z + cOff, -0.3);
    }

    // 3. Wall-top stacking (another wall, half_wall, blast_door, fence, pillar, roof, glass_dome, or catwalk on top of full walls/pillars!)
    if (FULL_WALL_TYPES.has(b.type) || b.type === 'pillar') {
      if (WALL_LIKE_TYPES.has(pieceType) || pieceType === 'pillar') {
        tryCand(b.x, topY, b.z, WALL_LIKE_TYPES.has(pieceType) ? b.rotY : rotY, b.id, 'wall_top', b.x, topY, b.z, -0.45);
      } else if (HORIZONTAL_SLAB_TYPES.has(pieceType) || pieceType === 'catwalk') {
        if (FULL_WALL_TYPES.has(b.type)) {
          const isRotZ = Math.abs(Math.sin(b.rotY)) > 0.7;
          if (isRotZ) {
            tryCand(b.x - half, topY, b.z, 0, b.id, 'wall_top', b.x, topY, b.z, -0.45);
            tryCand(b.x + half, topY, b.z, 0, b.id, 'wall_top', b.x, topY, b.z, -0.45);
          } else {
            tryCand(b.x, topY, b.z - half, 0, b.id, 'wall_top', b.x, topY, b.z, -0.45);
            tryCand(b.x, topY, b.z + half, 0, b.id, 'wall_top', b.x, topY, b.z, -0.45);
          }
        } else {
          tryCand(b.x, topY, b.z, 0, b.id, 'pillar_corner', b.x, topY, b.z, -0.2);
        }
      }
    }

    // 4. Foundation-to-Foundation / Roof-to-Roof / Glass-Dome side-edge horizontal snapping!
    if (HORIZONTAL_SLAB_TYPES.has(pieceType) && HORIZONTAL_SLAB_TYPES.has(b.type)) {
      tryCand(b.x - gridSize, b.y, b.z, 0, b.id, 'foundation_edge', b.x - half, b.y + pd.size[1] * 0.5, b.z, -0.25);
      tryCand(b.x + gridSize, b.y, b.z, 0, b.id, 'foundation_edge', b.x + half, b.y + pd.size[1] * 0.5, b.z, -0.25);
      tryCand(b.x, b.y, b.z - gridSize, 0, b.id, 'foundation_edge', b.x, b.y + pd.size[1] * 0.5, b.z - half, -0.25);
      tryCand(b.x, b.y, b.z + gridSize, 0, b.id, 'foundation_edge', b.x, b.y + pd.size[1] * 0.5, b.z + half, -0.25);
    }

    // 5. Catwalk Bridge edge-to-edge snapping onto foundations, roofs, and other catwalks!
    if (pieceType === 'catwalk' && (HORIZONTAL_SLAB_TYPES.has(b.type) || b.type === 'catwalk')) {
      const yLevel = b.type === 'catwalk' ? b.y : Math.max(0, topY - 0.35);
      tryCand(b.x - gridSize, yLevel, b.z, 0, b.id, 'catwalk_edge', b.x - half, topY, b.z, -0.28);
      tryCand(b.x + gridSize, yLevel, b.z, 0, b.id, 'catwalk_edge', b.x + half, topY, b.z, -0.28);
      tryCand(b.x, yLevel, b.z - (b.type === 'catwalk' ? 2.4 : half + 1.2), Math.PI / 2, b.id, 'catwalk_edge', b.x, topY, b.z - (b.type === 'catwalk' ? 1.2 : half), -0.28);
      tryCand(b.x, yLevel, b.z + (b.type === 'catwalk' ? 2.4 : half + 1.2), Math.PI / 2, b.id, 'catwalk_edge', b.x, topY, b.z + (b.type === 'catwalk' ? 1.2 : half), -0.28);
    }

    // 6. Ramp & Tactical Stairs climb alignment onto Foundation / Roof / Catwalk edges
    if ((pieceType === 'ramp' || pieceType === 'stairs') && (HORIZONTAL_SLAB_TYPES.has(b.type) || b.type === 'catwalk')) {
      const zOff = b.type === 'catwalk' ? pd.size[2] * 0.5 : half;
      tryCand(b.x, topY, b.z - gridSize, 0, b.id, 'ramp_edge', b.x, topY, b.z - zOff, -0.2);
      tryCand(b.x, topY, b.z + gridSize, Math.PI, b.id, 'ramp_edge', b.x, topY, b.z + zOff, -0.2);
      tryCand(b.x - gridSize, topY, b.z, Math.PI / 2, b.id, 'ramp_edge', b.x - half, topY, b.z, -0.2);
      tryCand(b.x + gridSize, topY, b.z, -Math.PI / 2, b.id, 'ramp_edge', b.x + half, topY, b.z, -0.2);
    }

    // 7. Ladder mounting directly onto wall faces or foundation/roof edges!
    if (pieceType === 'ladder') {
      if (FULL_WALL_TYPES.has(b.type)) {
        const isRotZ = Math.abs(Math.sin(b.rotY)) > 0.7;
        if (isRotZ) {
          tryCand(b.x + 0.42, b.y, b.z, Math.PI / 2, b.id, 'ladder_mount', b.x + 0.25, b.y + 1.6, b.z, -0.4);
          tryCand(b.x - 0.42, b.y, b.z, -Math.PI / 2, b.id, 'ladder_mount', b.x - 0.25, b.y + 1.6, b.z, -0.4);
        } else {
          tryCand(b.x, b.y, b.z + 0.42, 0, b.id, 'ladder_mount', b.x, b.y + 1.6, b.z + 0.25, -0.4);
          tryCand(b.x, b.y, b.z - 0.42, Math.PI, b.id, 'ladder_mount', b.x, b.y + 1.6, b.z - 0.25, -0.4);
        }
      } else if (HORIZONTAL_SLAB_TYPES.has(b.type)) {
        tryCand(b.x, b.y, b.z + half + 0.22, 0, b.id, 'ladder_mount', b.x, topY, b.z + half, -0.32);
        tryCand(b.x, b.y, b.z - half - 0.22, Math.PI, b.id, 'ladder_mount', b.x, topY, b.z - half, -0.32);
        tryCand(b.x + half + 0.22, b.y, b.z, Math.PI / 2, b.id, 'ladder_mount', b.x + half, topY, b.z, -0.32);
        tryCand(b.x - half - 0.22, b.y, b.z, -Math.PI / 2, b.id, 'ladder_mount', b.x - half, topY, b.z, -0.32);
      }
    }

    // 8. Stations, defense props & Zip Anchors resting cleanly on top of horizontal slabs/catwalks
    if (
      (!STRUCTURAL_CONNECTOR_TYPES.has(pieceType) || pieceType === 'zip_anchor') &&
      !CONTRAPTION_SNAP_TYPES.has(pieceType) &&
      (HORIZONTAL_SLAB_TYPES.has(b.type) || b.type === 'catwalk')
    ) {
      const distOnSlab = Math.hypot(aimPoint.x - b.x, aimPoint.z - b.z);
      if (distOnSlab <= half + 0.6) {
        tryCand(gx, topY, gz, rotY, b.id, 'surface_top', gx, topY, gz, -0.2);
      }
    }

    // 9. Dynamic Contraption sockets (Phase 3 Pass 26)
    if (b.type === 'dynamic_chassis') {
      const cY = Math.cos(b.rotY);
      const sY = Math.sin(b.rotY);
      const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
        b.x + lx * cY + lz * sY,
        b.y + ly,
        b.z - lx * sY + lz * cY,
      ];
      if (pieceType === 'power_wheel') {
        const hubs: Array<[number, number, number]> = [
          [-1.85, 0, -1.4],
          [1.85, 0, -1.4],
          [-1.85, 0, 1.4],
          [1.85, 0, 1.4],
        ];
        for (const [lx, ly, lz] of hubs) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_wheel', wx, wy + 0.55, wz, -0.45);
        }
      } else if (pieceType === 'rocket_thruster') {
        const mounts: Array<[number, number, number]> = [
          [-0.95, 0.45, 2.2],
          [0, 0.45, 2.2],
          [0.95, 0.45, 2.2],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_thruster', wx, wy + 0.45, wz, -0.45);
        }
      } else if (pieceType === 'driver_seat') {
        const mounts: Array<[number, number, number]> = [
          [0, 0.45, -0.5],
          [0, 0.45, 0.3],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy, wz, -0.45);
        }
      } else if (pieceType === 'rift_battery') {
        const mounts: Array<[number, number, number]> = [
          [0, 0.45, 1.05],
          [-0.95, 0.45, 0.8],
          [0.95, 0.45, 0.8],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy, wz, -0.42);
        }
      } else if (pieceType === 'ram_bumper') {
        const [wx, wy, wz] = toW(0, 0.1, -2.55);
        tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_front', wx, wy + 0.45, wz, -0.5);
      } else if (pieceType === 'mining_drill') {
        const [wx, wy, wz] = toW(0, 0.05, -2.95);
        tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_front', wx, wy + 0.65, wz, -0.52);
      } else if (pieceType === 'vehicle_turret') {
        const mounts: Array<[number, number, number]> = [
          [-0.85, 0.45, -1.65],
          [0.85, 0.45, -1.65],
          [0, 0.45, 0.65],
          [0, 0.45, 1.4],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy + 0.75, wz, -0.46);
        }
      } else if (pieceType === 'cargo_pod') {
        const mounts: Array<[number, number, number]> = [
          [0, 0.45, 1.1],
          [0, 0.45, 0.0],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy, wz, -0.45);
        }
      } else if (pieceType === 'lift_balloon') {
        const mounts: Array<[number, number, number]> = [
          [-1.35, 0.45, -1.0],
          [1.35, 0.45, -1.0],
          [-1.35, 0.45, 1.1],
          [1.35, 0.45, 1.1],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy + 1.6, wz, -0.45);
        }
      } else if (pieceType === 'glider_wing') {
        const [lx, ly, lz] = toW(-3.15, 0.3, 0.1);
        const [rx, ry, rz] = toW(3.15, 0.3, 0.1);
        // Left wing uses rotY + Math.PI so swept tip points outward along -X, right wing uses rotY (+X)!
        tryCand(lx, ly, lz, b.rotY + Math.PI, b.id, 'chassis_wing', lx, ly + 0.18, lz, -0.45);
        tryCand(rx, ry, rz, b.rotY, b.id, 'chassis_wing', rx, ry + 0.18, rz, -0.45);
      } else if (CHASSIS_DECK_AUX_TYPES.has(pieceType)) {
        const mounts: Array<[number, number, number]> = [
          [0, 0.45, 1.2],
          [0.85, 0.45, 0.9],
          [-0.85, 0.45, 0.9],
        ];
        for (const [lx, ly, lz] of mounts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'chassis_top', wx, wy, wz, -0.4);
        }
      } else if (pieceType === 'dynamic_chassis') {
        const nexts: Array<[number, number, number]> = [
          [0, 0, -4.4],
          [0, 0, 4.4],
        ];
        for (const [lx, ly, lz] of nexts) {
          const [wx, wy, wz] = toW(lx, ly, lz);
          tryCand(wx, wy, wz, b.rotY, b.id, 'foundation_edge', wx, wy + 0.22, wz, -0.35);
        }
      }
    }
    // Allow solar panels & turrets to snap cleanly onto a Mobile Cargo Pod roof!
    if (b.type === 'cargo_pod' && (pieceType === 'solar_panel' || pieceType === 'turret' || pieceType === 'cryo_turret' || pieceType === 'vehicle_turret')) {
      tryCand(b.x, b.y + 1.3, b.z, b.rotY, b.id, 'chassis_top', b.x, b.y + 1.3, b.z, -0.42);
    }
  }

  let rx = gx;
  let ry = 0;
  let rz = gz;
  let rRotY = rotY;
  let snappedToId: string | null = null;
  let socketKind: BuildSocketKind = 'ground';
  let socketPoint: { x: number; y: number; z: number } | null = null;

  if (best) {
    const picked: SocketCandidate = best;
    rx = picked.x;
    ry = picked.y;
    rz = picked.z;
    // Allow manual rotation on non-edge-locked pieces while defaulting edge/mount sockets smoothly
    rRotY =
      picked.socketKind === 'wall_edge' ||
      picked.socketKind === 'ramp_edge' ||
      picked.socketKind === 'ladder_mount' ||
      picked.socketKind === 'catwalk_edge' ||
      picked.socketKind === 'chassis_wheel' ||
      picked.socketKind === 'chassis_thruster' ||
      picked.socketKind === 'chassis_front' ||
      picked.socketKind === 'chassis_wing' ||
      picked.socketKind === 'chassis_top'
        ? picked.rotY
        : rotY;
    snappedToId = picked.snappedToId;
    socketKind = picked.socketKind;
    socketPoint = picked.socketPoint;
  } else {
    // Keep non-snapped ground yaw facing cardinal player look direction if rotY isn't set
    if (!Number.isFinite(rRotY)) {
      rRotY = Math.round(playerYaw / (Math.PI / 2)) * (Math.PI / 2);
    }
    ry = 0;
  }

  const duplicate = isDuplicateBuild(existingBuilds, pieceType, rx, ry, rz, rRotY);

  // Evaluate structural support level if this ghost piece were placed!
  const probe: PlacedBuild = {
    id: '__snap_probe__',
    type: pieceType,
    theme: 'Concrete',
    x: rx,
    y: ry,
    z: rz,
    rotY: rRotY,
    hp: 100,
    maxHp: 100,
  };
  let supportLevel = 0;
  let stabilityPct = 100;
  if (!isGroundAnchor(probe)) {
    const support = computeStructuralSupport([...existingBuilds, probe]);
    const entry = support.byId.get('__snap_probe__');
    supportLevel = entry?.supportLevel ?? MAX_SUPPORT_HOPS + 1;
    stabilityPct = entry?.stability ?? 0;
  }

  let valid = true;
  let invalidReason: string | null = null;
  if (duplicate) {
    valid = false;
    invalidReason = 'Duplicate piece already here';
  } else if (supportLevel > MAX_SUPPORT_HOPS) {
    valid = false;
    invalidReason = 'Unsupported overhang (add pillar/foundation)';
  }

  return {
    x: rx,
    y: ry,
    z: rz,
    rotY: rRotY,
    snappedToId,
    socketKind,
    socketPoint,
    supportLevel,
    stabilityPct,
    duplicate,
    valid,
    invalidReason,
  };
}

/** Ray-vs-OBB helper to pick the exact placed build piece aimed at for Dismantle Mode. */
export function findDismantleTarget(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  builds: readonly PlacedBuild[],
): PlacedBuild | null {
  let best: PlacedBuild | null = null;
  let bestDist = maxDist;

  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    const ext = getRotatedHalfExtents(b);
    const minX = b.x - ext.hw - 0.15;
    const maxX = b.x + ext.hw + 0.15;
    const minY = b.y - 0.05;
    const maxY = b.y + ext.h + 0.1;
    const minZ = b.z - ext.hd - 0.15;
    const maxZ = b.z + ext.hd + 0.15;

    let tmin = 0;
    let tmax = bestDist;

    if (Math.abs(dx) < 1e-6) {
      if (ox < minX || ox > maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dy) < 1e-6) {
      if (oy < minY || oy > maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dz) < 1e-6) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin < bestDist) {
      bestDist = tmin;
      best = b;
    }
  }

  return best;
}

/**
 * Deterministic sanity check covering:
 *   1. Multi-story socket snapping (foundation_edge, wall_edge, wall_top, pillar_corner, ramp_edge)
 *   2. Duplicate overlap blocking
 *   3. BFS anchor stability decay (100% -> 75% -> 50% -> 25%) & unsupported overhang rejection
 *   4. Cascade collapse when supporting foundation is removed (independent neighbor survives!)
 *   5. 75% raid vs 100% Citadel dismantle refund math
 */
export function runBuildingEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  const f1: PlacedBuild = { id: 'f1', type: 'foundation', theme: 'Concrete', x: 0, y: 0, z: 0, rotY: 0, hp: 200, maxHp: 200 };
  const f2: PlacedBuild = { id: 'f2', type: 'foundation', theme: 'Concrete', x: 40, y: 0, z: 0, rotY: 0, hp: 200, maxHp: 200 };

  // 1. Socket snapping: foundation_edge, wall_edge, wall_top, pillar_corner, ramp_edge
  const sSide = resolveBuildSnap({ x: 4, y: 0, z: 0 }, 0, 'foundation', 0, [f1]);
  assert(sSide.valid && sSide.socketKind === 'foundation_edge' && sSide.x === 4 && sSide.y === 0, `Expected foundation_edge snap, got ${JSON.stringify(sSide)}`);

  const sWall = resolveBuildSnap({ x: 0, y: 0.5, z: -2 }, 0, 'wall', 0, [f1]);
  assert(sWall.valid && sWall.socketKind === 'wall_edge' && sWall.y === 0.5 && sWall.z === -2 && sWall.supportLevel === 1, `Expected wall_edge snap on f1, got ${JSON.stringify(sWall)}`);

  const w1: PlacedBuild = { id: 'w1', type: 'wall', theme: 'Concrete', x: 0, y: 0.5, z: -2, rotY: 0, hp: 200, maxHp: 200 };
  const sRoof = resolveBuildSnap({ x: 0, y: 3.7, z: -0.2 }, 0, 'roof', 0, [f1, w1]);
  assert(sRoof.valid && sRoof.socketKind === 'wall_top' && Math.abs(sRoof.y - 3.7) < 0.05 && sRoof.supportLevel === 2, `Expected roof wall_top snap lvl 2, got ${JSON.stringify(sRoof)}`);

  const sPillar = resolveBuildSnap({ x: -1.85, y: 0.5, z: -1.85 }, 0, 'pillar', 0, [f1]);
  assert(sPillar.valid && sPillar.socketKind === 'pillar_corner', `Expected pillar_corner snap, got ${JSON.stringify(sPillar)}`);

  const sRamp = resolveBuildSnap({ x: 0, y: 0.5, z: 4 }, 0, 'ramp', 0, [f1]);
  assert(sRamp.valid && sRamp.socketKind === 'ramp_edge', `Expected ramp_edge snap, got ${JSON.stringify(sRamp)}`);

  // 2. Duplicate overlap blocking
  const sDup = resolveBuildSnap({ x: 0, y: 0.5, z: -2 }, 0, 'wall', 0, [f1, w1]);
  assert(sDup.duplicate && !sDup.valid, `Expected duplicate wall blocked, got ${JSON.stringify(sDup)}`);

  // 3. BFS anchor stability (100 -> 75 -> 50 -> 25 -> unsupported 0!)
  const r1: PlacedBuild = { id: 'r1', type: 'roof', theme: 'Concrete', x: 0, y: 3.7, z: -4, rotY: 0, hp: 200, maxHp: 200 };
  const r2: PlacedBuild = { id: 'r2', type: 'roof', theme: 'Concrete', x: 0, y: 3.7, z: -8, rotY: 0, hp: 200, maxHp: 200 };
  const r3: PlacedBuild = { id: 'r3', type: 'roof', theme: 'Concrete', x: 0, y: 3.7, z: -12, rotY: 0, hp: 200, maxHp: 200 };
  const r4: PlacedBuild = { id: 'r4', type: 'roof', theme: 'Concrete', x: 0, y: 3.7, z: -16, rotY: 0, hp: 200, maxHp: 200 };
  const chain = [f1, w1, r1, r2, r3, r4, f2];
  const sup = computeStructuralSupport(chain);
  assert(
    sup.byId.get('f1')?.stability === 100 &&
      sup.byId.get('w1')?.stability === 75 &&
      sup.byId.get('r1')?.stability === 50 &&
      sup.byId.get('r2')?.stability === 25 &&
      sup.byId.get('r3')?.stability === 0 &&
      sup.byId.get('r4')?.stability === 0 &&
      sup.byId.get('f2')?.stability === 100,
    `BFS stability chain mismatch: ${JSON.stringify(Array.from(sup.byId.entries()))}`,
  );

  // 4. Cascade collapse when supporting wall w1 is removed (f1 & independent f2 survive!)
  const col = resolveCascadeCollapse([f1, w1, r1, r2, f2], 'w1', 0.75);
  assert(
    col.removed?.id === 'w1' &&
      col.collapsed.length === 2 &&
      col.remaining.some((b) => b.id === 'f1') &&
      col.remaining.some((b) => b.id === 'f2') &&
      !col.remaining.some((b) => b.id === 'r1' || b.id === 'r2'),
    `Cascade collapse failed: rem=${col.remaining.map((x) => x.id)} col=${col.collapsed.map((x) => x.id)}`,
  );

  // 5. Refund math: 75% raid vs 100% Citadel
  const refRaid = computeRefundMaterials('foundation', 0.75); // Wood:2, Stone:2 -> 1,1
  const refCitadel = computeRefundMaterials('foundation', 1.0); // Wood:2, Stone:2 -> 2,2
  const refTurret = computeRefundMaterials('blast_furnace', 0.75); // Stone:6->4, Iron:4->3, Coal:2->1
  assert(
    refRaid.Wood === 1 &&
      refRaid.Stone === 1 &&
      refCitadel.Wood === 2 &&
      refCitadel.Stone === 2 &&
      refTurret.Stone === 4 &&
      refTurret.Iron === 3 &&
      refTurret.Coal === 1,
    `Refund math mismatch: ${JSON.stringify({ refRaid, refCitadel, refTurret })}`,
  );

  // 6. Phase 3 Pass 22: Blast Door open/closed blocking, Zip Anchor pairing & 8 new piece snaps
  const bdClosed: PlacedBuild = { id: 'bd1', type: 'blast_door', theme: 'Concrete', x: 0, y: 0.5, z: -2, rotY: 0, hp: 200, maxHp: 200, doorOpen: false };
  const bdOpen: PlacedBuild = { ...bdClosed, doorOpen: true };
  assert(isBlastDoorBlocking(bdClosed) && !isBlastDoorBlocking(bdOpen), 'Blast door open/closed collision toggle failed');

  const za1: PlacedBuild = { id: 'za1', type: 'zip_anchor', theme: 'Neon', x: 0, y: 0, z: 0, rotY: 0, hp: 150, maxHp: 150 };
  const za2: PlacedBuild = { id: 'za2', type: 'zip_anchor', theme: 'Neon', x: 60, y: 4, z: 0, rotY: 0, hp: 150, maxHp: 150 };
  const zaFar: PlacedBuild = { id: 'za3', type: 'zip_anchor', theme: 'Neon', x: 200, y: 0, z: 0, rotY: 0, hp: 150, maxHp: 150 };
  const zipPairs = getZiplinePairs([za1, za2, zaFar]);
  assert(
    zipPairs.length === 1 && zipPairs[0].a.id === 'za1' && zipPairs[0].b.id === 'za2' && findNearestZipPartner(zaFar, [za1, za2, zaFar]) === null,
    `Zip anchor pairing mismatch (max ${ZIP_MAX_DIST}m): ${JSON.stringify(zipPairs)}`,
  );

  // Check snapping of expanded architectural pieces
  const sHalf = resolveBuildSnap({ x: 0, y: 0.5, z: -2 }, 0, 'half_wall', 0, [f1]);
  const sFence = resolveBuildSnap({ x: 0, y: 0.5, z: 2 }, 0, 'fence', 0, [f1]);
  const sStairs = resolveBuildSnap({ x: 0, y: 0.5, z: 4 }, 0, 'stairs', 0, [f1]);
  const sCat = resolveBuildSnap({ x: 4, y: 0.15, z: 0 }, 0, 'catwalk', 0, [f1]);
  const sDome = resolveBuildSnap({ x: 0, y: 3.7, z: 0 }, 0, 'glass_dome', 0, [f1, w1]);
  const sLad = resolveBuildSnap({ x: 0, y: 0.5, z: -1.6 }, 0, 'ladder', 0, [f1, w1]);
  const sBlast = resolveBuildSnap({ x: 2, y: 0.5, z: 0 }, 0, 'blast_door', 0, [f1]);
  const sZip = resolveBuildSnap({ x: 0, y: 0.5, z: 0 }, 0, 'zip_anchor', 0, [f1]);
  assert(
    sHalf.valid && sFence.valid && sStairs.valid && sCat.valid && sDome.valid && sLad.valid && sBlast.valid && sZip.valid,
    'One or more Phase 3 Pass 22 architectural pieces failed to snap validly',
  );
  assert(sLad.socketKind === 'ladder_mount' && sCat.socketKind === 'catwalk_edge', 'Expected ladder_mount and catwalk_edge sockets');

  // Verify ladder/stairs elevation support in BFS graph
  const ladSup = computeStructuralSupport([f1, w1, { id: 'lad1', type: 'ladder', theme: 'Timber', x: 0, y: 0.5, z: -1.58, rotY: 0, hp: 100, maxHp: 100 }]);
  assert(Boolean(ladSup.byId.get('lad1')?.anchored), 'Expected mounted ladder anchored via BFS graph');

  // 7. Phase 3 Pass 23: 7-Theme Durability Tiers, Resistances, Crystal Reflection & Upgrade/Repair
  assert(
    BUILD_THEME_ORDER.length === 7 &&
      computePieceMaxHp('wall', 'Timber') === 200 &&
      computePieceMaxHp('wall', 'Sandstone') === 270 &&
      computePieceMaxHp('wall', 'Concrete') === 360 &&
      computePieceMaxHp('wall', 'Clockwork') === 450 &&
      computePieceMaxHp('wall', 'Neon') === 550 &&
      computePieceMaxHp('wall', 'Obsidian') === 700 &&
      computePieceMaxHp('wall', 'Crystal') === 900 &&
      computePieceMaxHp('foundation', 'Crystal') === 1080,
    '7-theme HP multiplier scaling mismatch',
  );

  // Resistance & reflection checks
  const dSandTherm = applyBuildDamage({ theme: 'Sandstone', hp: 200, maxHp: 270 }, 100, 'thermal');
  const dConcKin = applyBuildDamage({ theme: 'Concrete', hp: 300, maxHp: 360 }, 100, 'kinetic');
  const dConcExp = applyBuildDamage({ theme: 'Concrete', hp: 300, maxHp: 360 }, 100, 'explosive');
  const dNeonEng = applyBuildDamage({ theme: 'Neon', hp: 500, maxHp: 550 }, 100, 'energy');
  const dObsAll = applyBuildDamage({ theme: 'Obsidian', hp: 600, maxHp: 700 }, 100, 'thermal');
  const dCrys = applyBuildDamage({ theme: 'Crystal', hp: 900, maxHp: 900 }, 100, 'kinetic');
  assert(
    dSandTherm.appliedDamage === 90 &&
      dConcKin.appliedDamage === 82 &&
      dConcExp.appliedDamage === 82 &&
      dNeonEng.appliedDamage === 72 &&
      dObsAll.appliedDamage === 62 &&
      dCrys.appliedDamage === 55 &&
      dCrys.reflectedDamage === 15,
    `Theme resistance/reflection mismatch: ${JSON.stringify({ dSandTherm, dConcKin, dNeonEng, dObsAll, dCrys })}`,
  );

  // Upgrade & repaint costs (free Citadel cosmetic repaint vs raid cost)
  const cFreeRepaint = computeThemeUpgradeCost('Obsidian', 'Timber', true);
  const cRaidRepaint = computeThemeUpgradeCost('Obsidian', 'Sandstone', false);
  const cUpgObs = computeThemeUpgradeCost('Timber', 'Obsidian', false);
  assert(
    Object.keys(cFreeRepaint).length === 0 &&
      cRaidRepaint.Stone === 1 &&
      cUpgObs.Obsidian === 2 &&
      cUpgObs.Titanium === 2,
    `Theme upgrade/repaint cost mismatch: ${JSON.stringify({ cFreeRepaint, cRaidRepaint, cUpgObs })}`,
  );

  // In-place upgrade scales HP proportionally and never drops below previous HP
  const baseWall: PlacedBuild = { id: 'uw1', type: 'wall', theme: 'Timber', x: 0, y: 0, z: 0, rotY: 0, hp: 100, maxHp: 200 };
  const upgFail = upgradeOrRepairBuild([baseWall], 'uw1', 'Obsidian', { Obsidian: 1, Titanium: 0 }, false);
  const upgOk = upgradeOrRepairBuild([baseWall], 'uw1', 'Obsidian', { Obsidian: 2, Titanium: 2 }, false);
  assert(
    !upgFail.ok &&
      upgOk.ok &&
      upgOk.action === 'upgrade' &&
      upgOk.updated?.theme === 'Obsidian' &&
      upgOk.updated.maxHp === 700 &&
      upgOk.updated.hp === 350,
    `In-place upgrade HP scaling failed: ${JSON.stringify(upgOk)}`,
  );

  // Same-theme repair in raid vs free in hub
  const repHub = upgradeOrRepairBuild([baseWall], 'uw1', 'Timber', {}, true);
  assert(
    repHub.ok && repHub.action === 'repair' && repHub.updated?.hp === 200 && Object.keys(repHub.costPaid).length === 0,
    `Citadel free repair failed: ${JSON.stringify(repHub)}`,
  );

  return { ok: errors.length === 0, errors };
}

/** Returns true when a Blast Door is closed and should block movement & projectiles. */
export function isBlastDoorBlocking(door: Pick<PlacedBuild, 'type' | 'doorOpen'>): boolean {
  if (door.type !== 'blast_door') return false;
  return !door.doorOpen;
}

/** Toggle a Blast Door's open/closed state cleanly and return the updated piece. */
export function toggleBlastDoor(builds: PlacedBuild[], doorId: string): PlacedBuild | null {
  for (let i = 0; i < builds.length; i++) {
    if (builds[i].id === doorId && builds[i].type === 'blast_door') {
      builds[i].doorOpen = !builds[i].doorOpen;
      return builds[i];
    }
  }
  return null;
}

export interface ZiplinePair {
  a: PlacedBuild;
  b: PlacedBuild;
  dist: number;
}

/** Deterministically pair every `zip_anchor` pylon with neighbors within `ZIP_MAX_DIST` (85m). */
export function getZiplinePairs(builds: readonly PlacedBuild[]): ZiplinePair[] {
  const anchors: PlacedBuild[] = [];
  for (let i = 0; i < builds.length; i++) {
    if (builds[i].type === 'zip_anchor') anchors.push(builds[i]);
  }
  const pairs: ZiplinePair[] = [];
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      const a = anchors[i];
      const b = anchors[j];
      const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (dist >= 2.0 && dist <= ZIP_MAX_DIST) {
        pairs.push({ a, b, dist });
      }
    }
  }
  return pairs;
}

/** Find the best destination `zip_anchor` partner within `ZIP_MAX_DIST` (85m). */
export function findNearestZipPartner(
  anchor: PlacedBuild,
  builds: readonly PlacedBuild[],
): { partner: PlacedBuild; dist: number } | null {
  let best: PlacedBuild | null = null;
  let bestDist = ZIP_MAX_DIST + 0.001;
  for (let i = 0; i < builds.length; i++) {
    const o = builds[i];
    if (o.type !== 'zip_anchor' || o.id === anchor.id) continue;
    const dist = Math.hypot(o.x - anchor.x, o.y - anchor.y, o.z - anchor.z);
    if (dist >= 2.0 && dist <= ZIP_MAX_DIST && dist < bestDist) {
      bestDist = dist;
      best = o;
    }
  }
  return best ? { partner: best, dist: bestDist } : null;
}
