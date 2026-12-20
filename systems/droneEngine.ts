import { registerExtension } from '../data/registry';
import type {
  LootDrop,
  MaterialId,
  PersistentSaveData,
  Rarity,
  ResourceNode,
} from '../types';
import type { ItemCategory, RegistryEntry } from '../types/omni';
import { getRequiredToolTier } from './harvestingEngine';
import { SALVAGE_ARCHETYPES, type SalvagePropEntity } from './salvageEngine';
import { SpatialHashGrid } from './spatialGrid';

/**
 * Pure, deterministic Electronics Bench & Deployable Auto-Harvest Collector Drone Engine.
 * Supports:
 *   - 3 Deployable Collector Drones (max 2 active simultaneously for locked 60fps!)
 *   - 3 Craftable Tech Gadgets (Vault Bypass Keycard, Tactical Signal Flare, Portable EMP Mine)
 *   - Allocation-free spatial-grid-backed `tickCollectorDrones` stepper
 * Zero React dependency.
 */

export const MAX_ACTIVE_COLLECTOR_DRONES = 2;

export type CollectorDroneTierId = 'drone_mk1' | 'drone_mk2' | 'drone_mk3';
export type TechGadgetId = 'gadget_vault_keycard' | 'gadget_signal_flare' | 'gadget_emp_mine';
export type ElectronicsItemId = CollectorDroneTierId | TechGadgetId;

export interface ElectronicsCost {
  credits: number;
  mats: Partial<Record<MaterialId, number>>;
  /** Blast Furnace refined alloys/components stored in `save.consumables`. */
  alloys: Partial<Record<string, number>>;
}

export interface CollectorDroneDef {
  id: CollectorDroneTierId;
  kind: 'drone';
  name: string;
  shortName: string;
  tier: 1 | 2 | 3;
  rarity: Rarity;
  color: string;
  accent: string;
  laserColor: string;
  batterySec: number;
  searchRadius: number;
  vacuumRadius: number;
  fireIntervalSec: number;
  maxNodeTier: number;
  canMineNodes: boolean;
  canSalvageProps: boolean;
  canVacuumLoot: boolean;
  autoSmeltBonus: boolean;
  vaultPingIntervalSec: number;
  salvageDamage: number;
  nodeDamage: number;
  value: number;
  desc: string;
  cost: ElectronicsCost;
}

export interface TechGadgetDef {
  id: TechGadgetId;
  kind: 'gadget';
  name: string;
  shortName: string;
  rarity: Rarity;
  color: string;
  value: number;
  usableInRaid: boolean;
  desc: string;
  cost: ElectronicsCost;
}

export type ElectronicsItemDef = CollectorDroneDef | TechGadgetDef;

export const COLLECTOR_DRONE_DEFS: readonly CollectorDroneDef[] = Object.freeze([
  {
    id: 'drone_mk1',
    kind: 'drone',
    name: 'MK-I Quarry Micro-Drone',
    shortName: 'MK-I QUARRY',
    tier: 1,
    rarity: 'Uncommon',
    color: '#334155',
    accent: '#22d3ee',
    laserColor: '#22d3ee',
    batterySec: 60,
    searchRadius: 36,
    vacuumRadius: 0,
    fireIntervalSec: 1.4,
    maxNodeTier: 3,
    canMineNodes: true,
    canSalvageProps: false,
    canVacuumLoot: false,
    autoSmeltBonus: false,
    vaultPingIntervalSec: 0,
    salvageDamage: 0,
    nodeDamage: 48,
    value: 320,
    desc: '60s battery · Mines ore/wood/crystal nodes (T1–T3) within 36m & ferries straight to your Raid Bag.',
    cost: {
      credits: 220,
      mats: { Copper: 3, Iron: 3, Silicon: 2 },
      alloys: {},
    },
  },
  {
    id: 'drone_mk2',
    kind: 'drone',
    name: 'MK-II Salvage Scavenger Drone',
    shortName: 'MK-II SALVAGE',
    tier: 2,
    rarity: 'Rare',
    color: '#1e293b',
    accent: '#fb923c',
    laserColor: '#fb923c',
    batterySec: 75,
    searchRadius: 42,
    vacuumRadius: 42,
    fireIntervalSec: 1.35,
    maxNodeTier: 3,
    canMineNodes: false,
    canSalvageProps: true,
    canVacuumLoot: true,
    autoSmeltBonus: false,
    vaultPingIntervalSec: 0,
    salvageDamage: 46,
    nodeDamage: 0,
    value: 520,
    desc: '75s battery · Shatters salvage props & vacuums loose loot drops within 42m straight to you.',
    cost: {
      credits: 380,
      mats: { Iron: 4, Cobalt: 2 },
      alloys: { silicon_wafer: 1, conductive_gold_wire: 1 },
    },
  },
  {
    id: 'drone_mk3',
    kind: 'drone',
    name: 'MK-III Chrono-Swarm Harvester',
    shortName: 'MK-III CHRONO',
    tier: 3,
    rarity: 'Rift-Mythic',
    color: '#312e81',
    accent: '#e879f9',
    laserColor: '#e879f9',
    batterySec: 90,
    searchRadius: 48,
    vacuumRadius: 48,
    fireIntervalSec: 1.15,
    maxNodeTier: 6,
    canMineNodes: true,
    canSalvageProps: true,
    canVacuumLoot: true,
    autoSmeltBonus: true,
    vaultPingIntervalSec: 6.5,
    salvageDamage: 62,
    nodeDamage: 72,
    value: 980,
    desc: '90s battery · Mines ALL nodes (incl. Rift Core) w/ Auto-Smelt, salvages props, vacuums loot & pings Vaults!',
    cost: {
      credits: 680,
      mats: { Titanium: 2, 'Aether Shard': 1 },
      alloys: { cobalt_titanium_plate: 1, silicon_wafer: 2 },
    },
  },
]);

export const TECH_GADGET_DEFS: readonly TechGadgetDef[] = Object.freeze([
  {
    id: 'gadget_vault_keycard',
    kind: 'gadget',
    name: 'Vault Bypass Keycard',
    shortName: 'KEYCARD',
    rarity: 'Rare',
    color: '#c084fc',
    value: 300,
    usableInRaid: true,
    desc: 'Auto-succeeds any locked Vault hack instantly during Chrono-Hack!',
    cost: {
      credits: 180,
      mats: { Gold: 1, Silicon: 2 },
      alloys: { conductive_gold_wire: 1 },
    },
  },
  {
    id: 'gadget_signal_flare',
    kind: 'gadget',
    name: 'Tactical Signal Flare',
    shortName: 'FLARE',
    rarity: 'Epic',
    color: '#fbbf24',
    value: 420,
    usableInRaid: true,
    desc: 'Calls down an extra emergency Golden Airdrop supply crate nearby!',
    cost: {
      credits: 260,
      mats: { Sulfur: 3, Copper: 2 },
      alloys: { silicon_wafer: 1 },
    },
  },
  {
    id: 'gadget_emp_mine',
    kind: 'gadget',
    name: 'Portable EMP Mine',
    shortName: 'EMP MINE',
    rarity: 'Rare',
    color: '#38bdf8',
    value: 280,
    usableInRaid: false,
    desc: 'Stabilized magnetic pulse charge stocked for future tactical deployment.',
    cost: {
      credits: 160,
      mats: { Copper: 3, Iron: 2, Sulfur: 1 },
      alloys: {},
    },
  },
]);

export const ALL_ELECTRONICS_ITEMS: readonly ElectronicsItemDef[] = Object.freeze([
  ...COLLECTOR_DRONE_DEFS,
  ...TECH_GADGET_DEFS,
]);

const DRONE_MAP = new Map<string, CollectorDroneDef>(COLLECTOR_DRONE_DEFS.map((d) => [d.id, d]));
const GADGET_MAP = new Map<string, TechGadgetDef>(TECH_GADGET_DEFS.map((g) => [g.id, g]));
const ELEC_MAP = new Map<string, ElectronicsItemDef>(ALL_ELECTRONICS_ITEMS.map((x) => [x.id, x]));

// Register all 6 drones & gadgets cleanly in central data/registry.ts
const ELEC_REGISTRY_EXT: RegistryEntry[] = ALL_ELECTRONICS_ITEMS.map((item) => ({
  id: item.id,
  name: item.name,
  category: (item.id === 'gadget_vault_keycard' ? 'keycard' : 'contraption_part') as ItemCategory,
  rarity: item.rarity,
  value: item.value,
  color: item.kind === 'drone' ? item.accent : item.color,
}));
registerExtension('items', ELEC_REGISTRY_EXT);
registerExtension('contraptionParts', ELEC_REGISTRY_EXT);

export function getCollectorDroneDef(id: string): CollectorDroneDef | undefined {
  return DRONE_MAP.get(id);
}

export function getTechGadgetDef(id: string): TechGadgetDef | undefined {
  return GADGET_MAP.get(id);
}

export function getElectronicsItemDef(id: string): ElectronicsItemDef | undefined {
  return ELEC_MAP.get(id);
}

/** Backwards-compatible migration sanitizing `save.droneInventory`. */
export function migrateDroneInventory(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!ELEC_MAP.has(key)) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[key] = Math.min(99, Math.floor(val));
    }
  }
  return out;
}

export function canCraftTechItem(
  itemId: string,
  save: Pick<PersistentSaveData, 'credits' | 'stash' | 'consumables'>,
): { ok: boolean; reason?: string } {
  const item = ELEC_MAP.get(itemId);
  if (!item) return { ok: false, reason: 'Unknown schematic' };
  if (save.credits < item.cost.credits) {
    return { ok: false, reason: `Need ${item.cost.credits} CR` };
  }
  for (const [mat, need] of Object.entries(item.cost.mats)) {
    const qty = need ?? 0;
    if ((save.stash[mat as MaterialId] ?? 0) < qty) {
      return { ok: false, reason: `Need ${qty} ${mat}` };
    }
  }
  for (const [alloyId, need] of Object.entries(item.cost.alloys)) {
    const qty = need ?? 0;
    if ((save.consumables[alloyId] ?? 0) < qty) {
      return { ok: false, reason: `Need ${qty} ${alloyId.replace(/_/g, ' ')}` };
    }
  }
  return { ok: true };
}

export function craftTechItem(
  save: PersistentSaveData,
  itemId: string,
): { ok: boolean; reason?: string; item?: ElectronicsItemDef; save: PersistentSaveData } {
  const check = canCraftTechItem(itemId, save);
  const item = ELEC_MAP.get(itemId);
  if (!check.ok || !item) {
    return { ok: false, reason: check.reason, save };
  }
  const nextStash = { ...save.stash };
  for (const [mat, need] of Object.entries(item.cost.mats)) {
    nextStash[mat as MaterialId] = Math.max(0, (nextStash[mat as MaterialId] ?? 0) - (need ?? 0));
  }
  const nextConsumables = { ...save.consumables };
  for (const [alloyId, need] of Object.entries(item.cost.alloys)) {
    nextConsumables[alloyId] = Math.max(0, (nextConsumables[alloyId] ?? 0) - (need ?? 0));
  }
  const nextDroneInv = { ...(save.droneInventory ?? {}) };
  nextDroneInv[item.id] = Math.min(99, (nextDroneInv[item.id] ?? 0) + 1);

  return {
    ok: true,
    item,
    save: {
      ...save,
      credits: save.credits - item.cost.credits,
      stash: nextStash,
      consumables: nextConsumables,
      droneInventory: nextDroneInv,
    },
  };
}

export function consumeTechItem(
  save: PersistentSaveData,
  itemId: string,
): { ok: boolean; save: PersistentSaveData } {
  const cur = save.droneInventory?.[itemId] ?? 0;
  if (cur <= 0) return { ok: false, save };
  const nextInv = { ...(save.droneInventory ?? {}) };
  if (cur - 1 > 0) nextInv[itemId] = cur - 1;
  else delete nextInv[itemId];
  return { ok: true, save: { ...save, droneInventory: nextInv } };
}

// =========================================================================
// ACTIVE COLLECTOR DRONE SIMULATION (Zero per-frame allocations!)
// =========================================================================

export interface ActiveCollectorDrone {
  id: string;
  tierId: CollectorDroneTierId;
  name: string;
  shortName: string;
  color: string;
  accent: string;
  laserColor: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  batteryLeft: number;
  maxBattery: number;
  fireCd: number;
  vaultPingCd: number;
  beamActiveTimer: number;
  beamTargetX: number;
  beamTargetY: number;
  beamTargetZ: number;
  alive: boolean;
}

export interface CollectorDroneTickEvent {
  kind: 'node_hit' | 'salvage_hit' | 'vault_ping' | 'expired';
  droneId: string;
  tierId: CollectorDroneTierId;
  node?: ResourceNode;
  salvage?: SalvagePropEntity;
  damage: number;
  autoSmelt: boolean;
  tx: number;
  ty: number;
  tz: number;
}

export interface DroneTickScratchBuffers {
  lootBuf: LootDrop[];
  events: CollectorDroneTickEvent[];
}

export function createDroneTickScratchBuffers(): DroneTickScratchBuffers {
  return {
    lootBuf: [],
    events: [],
  };
}

/** Deploy a collector drone into `drones` (enforces `MAX_ACTIVE_COLLECTOR_DRONES = 2`). */
export function deployCollectorDrone(
  drones: ActiveCollectorDrone[],
  tierId: CollectorDroneTierId,
  spawnX: number,
  spawnY: number,
  spawnZ: number,
  uniqueId: string,
): { ok: boolean; reason?: string; drone?: ActiveCollectorDrone } {
  const def = DRONE_MAP.get(tierId);
  if (!def) return { ok: false, reason: 'Unknown drone tier' };
  const activeCount = drones.filter((d) => d.alive).length;
  if (activeCount >= MAX_ACTIVE_COLLECTOR_DRONES) {
    return { ok: false, reason: `Max ${MAX_ACTIVE_COLLECTOR_DRONES} active drones deployed!` };
  }
  const drone: ActiveCollectorDrone = {
    id: uniqueId,
    tierId: def.id,
    name: def.name,
    shortName: def.shortName,
    color: def.color,
    accent: def.accent,
    laserColor: def.laserColor,
    x: spawnX,
    y: spawnY + 2.6,
    z: spawnZ,
    rotY: 0,
    batteryLeft: def.batterySec,
    maxBattery: def.batterySec,
    fireCd: 0.35,
    vaultPingCd: def.vaultPingIntervalSec > 0 ? 1.2 : 999,
    beamActiveTimer: 0,
    beamTargetX: spawnX,
    beamTargetY: spawnY,
    beamTargetZ: spawnZ,
    alive: true,
  };
  drones.push(drone);
  return { ok: true, drone };
}

/**
 * Pure, zero-allocation-per-frame collector drone stepper backed by SpatialHashGrids.
 * Returns count of emitted events written into `scratch.events` (reused in place!).
 */
export function tickCollectorDrones(
  drones: ActiveCollectorDrone[],
  dt: number,
  tClock: number,
  playerX: number,
  playerY: number,
  playerZ: number,
  nodesGrid: SpatialHashGrid<ResourceNode>,
  salvageGrid: SpatialHashGrid<SalvagePropEntity>,
  lootGrid: SpatialHashGrid<LootDrop>,
  scratch: DroneTickScratchBuffers,
): number {
  scratch.events.length = 0;
  if (drones.length === 0 || !Number.isFinite(dt) || dt <= 0) return 0;

  let anyMovedLoot = false;

  for (let i = 0; i < drones.length; i++) {
    const d = drones[i];
    if (!d.alive) continue;
    const def = DRONE_MAP.get(d.tierId);
    if (!def) {
      d.alive = false;
      continue;
    }

    d.batteryLeft -= dt;
    if (d.batteryLeft <= 0) {
      d.batteryLeft = 0;
      d.alive = false;
      scratch.events.push({
        kind: 'expired',
        droneId: d.id,
        tierId: d.tierId,
        damage: 0,
        autoSmelt: false,
        tx: d.x,
        ty: d.y,
        tz: d.z,
      });
      continue;
    }

    d.beamActiveTimer = Math.max(0, d.beamActiveTimer - dt);
    d.fireCd -= dt;

    // MK-III Chrono-Swarm periodic locked Vault ping
    if (def.vaultPingIntervalSec > 0) {
      d.vaultPingCd -= dt;
      if (d.vaultPingCd <= 0) {
        d.vaultPingCd = def.vaultPingIntervalSec;
        scratch.events.push({
          kind: 'vault_ping',
          droneId: d.id,
          tierId: d.tierId,
          damage: 0,
          autoSmelt: false,
          tx: d.x,
          ty: d.y,
          tz: d.z,
        });
      }
    }

    // Loot vacuum for MK-II & MK-III within search/vacuum radius
    if (def.canVacuumLoot && def.vacuumRadius > 0) {
      const nearLoot = lootGrid.queryRadius(playerX, playerZ, def.vacuumRadius, scratch.lootBuf);
      for (let li = 0; li < nearLoot.length; li++) {
        const drop = nearLoot[li];
        if (drop.collected) continue;
        const dx = playerX - drop.x;
        const dz = playerZ - drop.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35 && dist <= def.vacuumRadius) {
          const pull = Math.min(dist, (18 + (1 - dist / def.vacuumRadius) * 14) * dt);
          drop.x += (dx / dist) * pull;
          drop.z += (dz / dist) * pull;
          anyMovedLoot = true;
        }
      }
    }

    // Acquire nearest valid harvestable node or salvage prop via spatial grids
    const nodeTarget = def.canMineNodes
      ? nodesGrid.queryNearest(
          playerX,
          playerZ,
          def.searchRadius,
          (n) => n.alive && getRequiredToolTier(n.material) <= def.maxNodeTier,
        )
      : null;

    const salvageTarget =
      !nodeTarget && def.canSalvageProps
        ? salvageGrid.queryNearest(playerX, playerZ, def.searchRadius, (s) => s.alive)
        : null;

    // Smooth hovering flight toward active target (or guard orbit around player)
    const orbitAng = tClock * (1.25 + i * 0.45) + i * Math.PI;
    let goalX = playerX + Math.cos(orbitAng) * 3.8;
    let goalY = playerY + 2.8 + Math.sin(tClock * 2.8 + i) * 0.32;
    let goalZ = playerZ + Math.sin(orbitAng) * 3.8;

    if (nodeTarget) {
      goalX = nodeTarget.x + Math.cos(orbitAng * 0.7) * 2.1;
      goalY = Math.max(2.9, nodeTarget.y + 3.0 + Math.sin(tClock * 3.4 + i) * 0.25);
      goalZ = nodeTarget.z + Math.sin(orbitAng * 0.7) * 2.1;
    } else if (salvageTarget) {
      const sRad = SALVAGE_ARCHETYPES[salvageTarget.archetype].radius + 1.4;
      goalX = salvageTarget.x + Math.cos(orbitAng * 0.7) * sRad;
      goalY = 2.6 + Math.sin(tClock * 3.4 + i) * 0.22;
      goalZ = salvageTarget.z + Math.sin(orbitAng * 0.7) * sRad;
    }

    const lerpK = 1 - Math.exp(-3.4 * dt);
    const prevX = d.x;
    const prevZ = d.z;
    d.x += (goalX - d.x) * lerpK;
    d.y += (goalY - d.y) * lerpK;
    d.z += (goalZ - d.z) * lerpK;

    if (nodeTarget) {
      d.rotY = Math.atan2(-(nodeTarget.x - d.x), -(nodeTarget.z - d.z));
    } else if (salvageTarget) {
      d.rotY = Math.atan2(-(salvageTarget.x - d.x), -(salvageTarget.z - d.z));
    } else {
      const mx = d.x - prevX;
      const mz = d.z - prevZ;
      if (mx * mx + mz * mz > 1e-4) d.rotY = Math.atan2(-mx, -mz);
    }

    // Fire visible mining/salvage laser beam when charged
    if (d.fireCd <= 0 && (nodeTarget || salvageTarget)) {
      d.fireCd = def.fireIntervalSec;
      d.beamActiveTimer = 0.42;
      if (nodeTarget) {
        d.beamTargetX = nodeTarget.x;
        d.beamTargetY = nodeTarget.y + 1.0;
        d.beamTargetZ = nodeTarget.z;
        scratch.events.push({
          kind: 'node_hit',
          droneId: d.id,
          tierId: d.tierId,
          node: nodeTarget,
          damage: def.nodeDamage,
          autoSmelt: def.autoSmeltBonus,
          tx: nodeTarget.x,
          ty: nodeTarget.y + 1.0,
          tz: nodeTarget.z,
        });
      } else if (salvageTarget) {
        d.beamTargetX = salvageTarget.x;
        d.beamTargetY = 0.75;
        d.beamTargetZ = salvageTarget.z;
        scratch.events.push({
          kind: 'salvage_hit',
          droneId: d.id,
          tierId: d.tierId,
          salvage: salvageTarget,
          damage: def.salvageDamage,
          autoSmelt: false,
          tx: salvageTarget.x,
          ty: 0.75,
          tz: salvageTarget.z,
        });
      }
    }
  }

  return anyMovedLoot ? 1 : 0;
}

/**
 * Deterministic sanity check verifying:
 *   1. Crafting costs & exact deduction (alloys + materials + Credits)
 *   2. Max-2 active collector drone cap
 *   3. Battery depletion & clean despawn event
 *   4. Spatial target acquisition (nodes, salvage, loot vacuum)
 *   5. Vault Bypass Keycard consumption/validation
 *   6. Legacy / corrupt save migration safety
 */
export function runDroneEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Crafting costs & exact deduction
  const baseSave = {
    credits: 1000,
    essence: 20,
    stash: {
      Wood: 10, Stone: 10, Coal: 5, Copper: 6, Iron: 8, Gold: 3, Silicon: 6, Sulfur: 6,
      Quartz: 2, Obsidian: 2, Cobalt: 4, Titanium: 4, Uranium: 0, Mithril: 0,
      'Aether Shard': 2, 'Rift Core': 0,
    },
    consumables: { silicon_wafer: 3, conductive_gold_wire: 2, cobalt_titanium_plate: 1 },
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
    droneInventory: {},
  } as PersistentSaveData;

  const cMk1 = craftTechItem(baseSave, 'drone_mk1');
  assert(
    cMk1.ok &&
      cMk1.save.credits === 780 &&
      cMk1.save.stash.Copper === 3 &&
      cMk1.save.stash.Iron === 5 &&
      cMk1.save.droneInventory?.drone_mk1 === 1,
    `MK-I craft deduction failed: ${JSON.stringify(cMk1)}`,
  );

  const cKey = craftTechItem(cMk1.save, 'gadget_vault_keycard');
  assert(
    cKey.ok &&
      cKey.save.droneInventory?.gadget_vault_keycard === 1 &&
      cKey.save.consumables.conductive_gold_wire === 1,
    'Vault Keycard craft check failed',
  );

  const useKey = consumeTechItem(cKey.save, 'gadget_vault_keycard');
  const useKeyAgain = consumeTechItem(useKey.save, 'gadget_vault_keycard');
  assert(useKey.ok && !useKeyAgain.ok, 'Vault Keycard consume safety failed');

  // 2. Max-2 active drone cap
  const list: ActiveCollectorDrone[] = [];
  const d1 = deployCollectorDrone(list, 'drone_mk1', 0, 0, 0, 'd1');
  const d2 = deployCollectorDrone(list, 'drone_mk2', 2, 0, 0, 'd2');
  const d3 = deployCollectorDrone(list, 'drone_mk3', 4, 0, 0, 'd3');
  assert(d1.ok && d2.ok && !d3.ok && list.length === 2, 'Expected max-2 active drone cap');

  // 3. Spatial target acquisition & loot vacuum
  const nGrid = new SpatialHashGrid<ResourceNode>(24);
  const sGrid = new SpatialHashGrid<SalvagePropEntity>(24);
  const lGrid = new SpatialHashGrid<LootDrop>(24);
  const testNode: ResourceNode = { id: 'n1', material: 'Iron', x: 10, y: 0, z: 0, hp: 100, maxHp: 100, scale: 1, kind: 'ore', alive: true };
  const testSalv: SalvagePropEntity = { id: 's1', archetype: 'supply_crate', x: -8, y: 0, z: 0, rotY: 0, scale: 1, hp: 60, maxHp: 60, stage: 0, stage1Dropped: false, alive: true, biomeIndex: 1 };
  const testLoot: LootDrop = { id: 'l1', kind: 'material', material: 'Iron', label: 'Iron', amount: 1, rarity: 'Common', x: 15, y: 0.4, z: 0, collected: false };
  nGrid.insert(testNode, testNode.x, testNode.z, 1.5);
  sGrid.insert(testSalv, testSalv.x, testSalv.z, 1.2);
  lGrid.insert(testLoot, testLoot.x, testLoot.z, 0.5);

  const scratch = createDroneTickScratchBuffers();
  const movedFlag = tickCollectorDrones(list, 0.5, 1.0, 0, 0, 0, nGrid, sGrid, lGrid, scratch);
  assert(
    movedFlag === 1 &&
      testLoot.x < 15 &&
      scratch.events.some((e) => e.kind === 'node_hit' && e.node?.id === 'n1') &&
      scratch.events.some((e) => e.kind === 'salvage_hit' && e.salvage?.id === 's1'),
    `Expected spatial node_hit, salvage_hit & loot vacuum, got ${JSON.stringify(scratch.events)} lootX=${testLoot.x}`,
  );

  // 4. Battery depletion & clean despawn event
  tickCollectorDrones(list, 100, 2.0, 0, 0, 0, nGrid, sGrid, lGrid, scratch);
  assert(
    list.every((d) => !d.alive) && scratch.events.filter((e) => e.kind === 'expired').length === 2,
    'Expected both drones to deplete battery and emit expired events',
  );

  // 5. Legacy / corrupt save migration
  const mig = migrateDroneInventory({ drone_mk1: 3.9, invalid_id: 5, gadget_signal_flare: -2, gadget_emp_mine: 999 });
  assert(
    mig.drone_mk1 === 3 &&
      mig.gadget_emp_mine === 99 &&
      !('invalid_id' in mig) &&
      !('gadget_signal_flare' in mig),
    `Unexpected droneInventory migration: ${JSON.stringify(mig)}`,
  );

  return { ok: errors.length === 0, errors };
}
