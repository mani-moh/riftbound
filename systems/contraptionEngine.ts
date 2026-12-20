import { MAP_HALF } from '../data/biomes';
import type { BuildPieceType, BuildTheme, MaterialId, PlacedBuild } from '../types';
import { STARTER_BLUEPRINTS } from './blueprintEngine';
import {
  areBuildsConnected,
  computeBuildRepairCost,
  computeThemeUpgradeCost,
} from './buildingEngine';

/**
 * Pure, Deterministic Dynamic Contraption Physics Core (Phase 3, Pass 26).
 * Multi-block vehicle chassis, steerable motorized wheels, directional rocket thrusters,
 * cockpit driver seat, and rechargeable Rift Battery simulation.
 *
 * Coordinate convention (Three.js +Y Up, -Z Forward):
 *   - `steer = (right ? 1 : 0) - (left ? 1 : 0)` (-1 = Left, +1 = Right)
 *   - `yaw -= steer * turnRate * dt` (+yaw is CCW/Left, so subtract to steer right!)
 *   - Forward unit vector: `(-Math.sin(yaw), 0, -Math.cos(yaw))`
 * Zero React dependency, zero per-frame heap allocations inside `stepContraptionPhysics`.
 */

export type ContraptionPartType =
  | 'dynamic_chassis'
  | 'power_wheel'
  | 'rocket_thruster'
  | 'driver_seat'
  | 'rift_battery'
  | 'ram_bumper'
  | 'cargo_pod'
  | 'lift_balloon'
  | 'glider_wing'
  | 'mining_drill'
  | 'vehicle_turret';

export const RAM_MIN_SPEED_MS = 6.5;
export const CARGO_POD_BONUS_SLOTS = 8;
export const CARGO_POD_RANGE_M = 12;
export const AERIAL_CEILING_OFFSET_M = 58;
export const GLIDER_SINK_REDUCTION = 0.6; // -60% vertical descent speed
export const DRILL_REACH_M = 6.5;
export const DRILL_COOLDOWN_SEC = 0.16;
export const TURRET_BASE_DAMAGE = 48;
export const TURRET_COOLDOWN_SEC = 0.28;
export const TURRET_MAX_MULT = 2.0;

export interface ContraptionPartSpec {
  id: ContraptionPartType;
  name: string;
  size: [number, number, number];
  mass: number;
  baseHp: number;
  driveForce?: number;
  maxSpeed?: number;
  thrustForce?: number;
  powerDraw?: number;
  capacity?: number;
  regenPerSec?: number;
  bonusBagSlots?: number;
  ramDamageMult?: number;
  ramRecoilReduction?: number;
  liftForce?: number;
  glideLift?: number;
}

export const CONTRAPTION_PART_SPECS: Readonly<Record<ContraptionPartType, ContraptionPartSpec>> = Object.freeze({
  dynamic_chassis: {
    id: 'dynamic_chassis',
    name: 'Dynamic Chassis',
    size: [3.2, 0.45, 4.4],
    mass: 450,
    baseHp: 260,
  },
  power_wheel: {
    id: 'power_wheel',
    name: 'Power Wheel',
    size: [0.7, 1.1, 1.1],
    mass: 55,
    baseHp: 180,
    driveForce: 2600,
    maxSpeed: 22,
  },
  rocket_thruster: {
    id: 'rocket_thruster',
    name: 'Rocket Thruster',
    size: [0.9, 0.9, 1.4],
    mass: 65,
    baseHp: 170,
    thrustForce: 4800,
    powerDraw: 14,
  },
  driver_seat: {
    id: 'driver_seat',
    name: 'Driver Seat',
    size: [1.0, 1.1, 1.0],
    mass: 40,
    baseHp: 160,
  },
  rift_battery: {
    id: 'rift_battery',
    name: 'Rift Battery',
    size: [1.1, 1.0, 1.1],
    mass: 80,
    baseHp: 190,
    capacity: 100,
    regenPerSec: 6.5,
  },
  ram_bumper: {
    id: 'ram_bumper',
    name: 'Kinetic Ram Bumper',
    size: [2.6, 0.9, 0.8],
    mass: 75,
    baseHp: 320,
    ramDamageMult: 2.2,
    ramRecoilReduction: 0.65,
  },
  cargo_pod: {
    id: 'cargo_pod',
    name: 'Mobile Cargo Pod',
    size: [1.6, 1.3, 1.8],
    mass: 90,
    baseHp: 240,
    bonusBagSlots: CARGO_POD_BONUS_SLOTS,
  },
  lift_balloon: {
    id: 'lift_balloon',
    name: 'Aether Lift Balloon',
    size: [2.4, 3.2, 2.4],
    mass: 35,
    baseHp: 210,
    liftForce: 3200,
  },
  glider_wing: {
    id: 'glider_wing',
    name: 'Aero Glider Wing',
    size: [3.2, 0.35, 1.8],
    mass: 45,
    baseHp: 200,
    glideLift: 1.4,
  },
  mining_drill: {
    id: 'mining_drill',
    name: 'Rotary Mining Drill',
    size: [1.6, 1.3, 1.9],
    mass: 85,
    baseHp: 280,
    powerDraw: 6,
  },
  vehicle_turret: {
    id: 'vehicle_turret',
    name: 'Mounted Pulse Cannon',
    size: [1.4, 1.5, 1.6],
    mass: 75,
    baseHp: 250,
    powerDraw: 8,
  },
});

/** Auxiliary deck modules allowed to ride on top of a Dynamic Chassis / Cargo Pod roof. */
export const CONTRAPTION_DECK_MOUNTABLE_TYPES: ReadonlySet<BuildPieceType> = new Set<BuildPieceType>([
  'shield_gen',
  'workbench',
  'turret',
  'cryo_turret',
  'solar_panel',
  'healing_beacon',
  'loot_crate_storage',
]);

const AUX_PART_MASS: Partial<Record<BuildPieceType, number>> = {
  shield_gen: 70,
  workbench: 55,
  turret: 60,
  cryo_turret: 65,
  solar_panel: 45,
  healing_beacon: 55,
  loot_crate_storage: 65,
};

export const CONTRAPTION_PART_SET: ReadonlySet<string> = new Set<string>(
  Object.keys(CONTRAPTION_PART_SPECS),
);

export function isContraptionPart(type: BuildPieceType): type is ContraptionPartType {
  return CONTRAPTION_PART_SET.has(type);
}

function isMountedOnChassisOrPod(
  cand: PlacedBuild,
  chassisList: readonly PlacedBuild[],
  podList: readonly PlacedBuild[],
): boolean {
  if (!CONTRAPTION_DECK_MOUNTABLE_TYPES.has(cand.type)) return false;
  for (let i = 0; i < chassisList.length; i++) {
    const ch = chassisList[i];
    const dy = cand.y - ch.y;
    if (dy < 0.25 || dy > 0.72) continue;
    const dx = cand.x - ch.x;
    const dz = cand.z - ch.z;
    const c = Math.cos(-ch.rotY);
    const s = Math.sin(-ch.rotY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= 1.75 && Math.abs(lz) <= 2.35) return true;
  }
  for (let i = 0; i < podList.length; i++) {
    const pod = podList[i];
    const dy = cand.y - pod.y;
    if (dy < 1.15 || dy > 1.55) continue;
    if (Math.hypot(cand.x - pod.x, cand.z - pod.z) <= 1.15) return true;
  }
  return false;
}

export interface ContraptionLocalPart {
  id: string;
  type: BuildPieceType;
  theme: BuildTheme;
  lx: number;
  ly: number;
  lz: number;
  rotY: number;
  hp: number;
  maxHp: number;
}

export interface ContraptionAssembly {
  valid: boolean;
  seatId: string | null;
  partIds: string[];
  parts: ContraptionLocalPart[];
  originX: number;
  originY: number;
  originZ: number;
  originRotY: number;
  totalMass: number;
  centerOfMass: { x: number; y: number; z: number };
  wheelCount: number;
  poweredWheelCount: number;
  thrusterCount: number;
  batteryCount: number;
  batteryCapacity: number;
  batteryRegenPerSec: number;
  ramBumperCount: number;
  cargoPodCount: number;
  bonusBagSlots: number;
  balloonCount: number;
  wingCount: number;
  isAerialCapable: boolean;
  liftForceTotal: number;
  glideLiftTotal: number;
  drillCount: number;
  turretCount: number;
  driveForceTotal: number;
  thrustForceTotal: number;
  thrustPowerDraw: number;
  maxSpeed: number;
  warnings: string[];
  halfWidth: number;
  halfLength: number;
  groundClearance: number;
}

export interface ContraptionInput {
  throttle: number;  // -1 (reverse) .. +1 (forward)
  steer: number;     // -1 (left) .. +1 (right)
  boost: boolean;    // Shift rocket boost / afterburner
  brake: boolean;    // Space handbrake (ground-only wheeled rigs)
  ascend?: boolean;  // Space buoyant climb (aerial rigs)
  descend?: boolean; // C / Ctrl controlled descent (aerial rigs)
}

export interface ContraptionState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  battery: number;
  batteryCapacity: number;
  batteryRegenPerSec: number;
  totalMass: number;
  wheelCount: number;
  poweredWheelCount: number;
  thrusterCount: number;
  ramBumperCount: number;
  cargoPodCount: number;
  bonusBagSlots: number;
  balloonCount: number;
  wingCount: number;
  isAerialCapable: boolean;
  liftForceTotal: number;
  glideLiftTotal: number;
  drillCount: number;
  turretCount: number;
  drilling: boolean;
  drillSpinAngle: number;
  turretAimYaw: number;
  turretAimPitch: number;
  turretRecoil: number;
  altitudeM: number;
  driveForceTotal: number;
  thrustForceTotal: number;
  thrustPowerDraw: number;
  maxSpeed: number;
  boosting: boolean;
  braking: boolean;
  headlightsOn: boolean;
  grounded: boolean;
  wheelSpinAngle: number;
  steerAngle: number;
  speedMs: number;
  forwardSpeed: number;
  halfWidth: number;
  halfLength: number;
  groundClearance: number;
  worldHalfBound: number;
}

export interface DrillHarvestTick {
  active: boolean;
  effectiveTier: number;
  dps: number;
  damage: number;
  batteryDrain: number;
  throttled: boolean;
}

/**
 * Pure Rotary Mining Drill harvest tick calculator (Phase 3, Pass 29).
 * Counts as `min(6, playerToolTier + 1)`, scales DPS cleanly with drill count (cap 2.2x),
 * and gracefully throttles to 35% power when Rift Battery is empty (zero soft-locks!).
 */
export function computeDrillHarvestTick(
  drillCount: number,
  playerToolTier: number,
  battery: number,
  dt: number,
): DrillHarvestTick {
  const count = Math.max(0, Math.floor(Number.isFinite(drillCount) ? drillCount : 0));
  const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const safeBat = Number.isFinite(battery) ? Math.max(0, battery) : 0;
  const effectiveTier = Math.min(6, Math.max(1, Math.floor(Number.isFinite(playerToolTier) ? playerToolTier : 1)) + 1);
  if (count === 0 || safeDt <= 0) {
    return { active: false, effectiveTier, dps: 0, damage: 0, batteryDrain: 0, throttled: false };
  }
  const drawPerSec = (CONTRAPTION_PART_SPECS.mining_drill.powerDraw ?? 6) * count;
  const needed = drawPerSec * safeDt;
  const throttled = safeBat <= 0.1;
  const powerMult = throttled ? 0.35 : 1.0;
  const countMult = Math.min(2.2, 1.0 + (count - 1) * 0.55);
  const dps = Math.round(95 * countMult * powerMult);
  const damage = Math.max(1, Math.round(dps * safeDt));
  const batteryDrain = throttled ? 0 : Math.min(safeBat, needed);
  return { active: true, effectiveTier, dps, damage, batteryDrain, throttled };
}

export interface MountedTurretVolley {
  canFire: boolean;
  damage: number;
  cooldownSec: number;
  batteryCost: number;
  damageMult: number;
}

/**
 * Pure Mounted Pulse Cannon volley calculator (Phase 3, Pass 29).
 * Scales damage cleanly with mounted turret count up to a `2.0x` cap,
 * consuming Rift Battery charge per twin-plasma volley.
 */
export function computeMountedTurretVolley(
  turretCount: number,
  battery: number,
): MountedTurretVolley {
  const count = Math.max(0, Math.floor(Number.isFinite(turretCount) ? turretCount : 0));
  const safeBat = Number.isFinite(battery) ? Math.max(0, battery) : 0;
  if (count === 0) {
    return { canFire: false, damage: 0, cooldownSec: TURRET_COOLDOWN_SEC, batteryCost: 0, damageMult: 1.0 };
  }
  const damageMult = Math.min(TURRET_MAX_MULT, 1.0 + Math.max(0, count - 1) * 0.5);
  const damage = Math.round(TURRET_BASE_DAMAGE * damageMult);
  const batteryCost = Math.min(16, 4 + count * 2);
  return {
    canFire: safeBat >= batteryCost,
    damage,
    cooldownSec: TURRET_COOLDOWN_SEC,
    batteryCost,
    damageMult,
  };
}

export interface ContraptionRamImpact {
  active: boolean;
  damage: number;
  knockback: number;
  recoilMult: number;
  shattersSalvage: boolean;
}

/**
 * Pure momentum ramming physics calculator (Phase 3, Pass 27).
 * Activates at `speed >= 6.5 m/s`; scales cleanly with mass, speed, boost (+30%),
 * and Kinetic Ram Bumper count (2.2x damage multiplier, -65% collision recoil!).
 */
export function computeContraptionRamImpact(
  speed: number,
  totalMass: number,
  ramBumperCount: number,
  boosting: boolean,
): ContraptionRamImpact {
  const safeSpeed = Number.isFinite(speed) ? Math.abs(speed) : 0;
  if (safeSpeed < RAM_MIN_SPEED_MS) {
    return { active: false, damage: 0, knockback: 0, recoilMult: 1.0, shattersSalvage: false };
  }
  const safeMass = Math.max(100, Number.isFinite(totalMass) ? totalMass : 450);
  const bumpers = Math.max(0, Math.floor(Number.isFinite(ramBumperCount) ? ramBumperCount : 0));
  const boostMult = boosting ? 1.3 : 1.0;
  const bumperMult = bumpers > 0 ? 2.2 + Math.min(2, bumpers - 1) * 0.25 : 1.0;
  const speedRatio = safeSpeed / 10;
  const massFactor = Math.max(0.55, Math.min(2.6, safeMass / 800));
  const damage = Math.max(18, Math.round(24 * speedRatio * massFactor * boostMult * bumperMult));
  const knockback = Math.min(22, Math.max(4, safeSpeed * 0.62 * Math.sqrt(massFactor) * (bumpers > 0 ? 1.35 : 1.0)));
  const recoilMult = bumpers > 0 ? 0.35 : 1.0;
  const shattersSalvage = bumpers > 0 || safeSpeed >= 13.5;

  return { active: true, damage, knockback, recoilMult, shattersSalvage };
}

/**
 * Computes live Raid Bag bonus slots from either the currently driven contraption
 * OR any parked `cargo_pod` within `12m` of the player (zero React allocations).
 */
export function computeNearbyCargoBonusSlots(
  builds: readonly PlacedBuild[],
  px: number,
  pz: number,
  activeDrivingCargoSlots = 0,
  rangeM = CARGO_POD_RANGE_M,
): number {
  let bonus = Math.max(0, activeDrivingCargoSlots);
  if (bonus > 0) return bonus;
  const rSq = rangeM * rangeM;
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (b.type !== 'cargo_pod') continue;
    const dx = b.x - px;
    const dz = b.z - pz;
    if (dx * dx + dz * dz <= rSq) {
      bonus += CARGO_POD_BONUS_SLOTS;
    }
  }
  return Math.min(24, bonus);
}

function finiteOr(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

function getPartMass(type: BuildPieceType): number {
  const spec = CONTRAPTION_PART_SPECS[type as ContraptionPartType];
  if (spec) return spec.mass;
  return AUX_PART_MASS[type] ?? 60;
}

/**
 * Assemble a connected multi-block vehicle contraption starting from any seed piece ID
 * (typically a `driver_seat` or `dynamic_chassis`). Collects connected contraption parts
 * via BFS (`areBuildsConnected` + 4.2m proximity fallback so wheels/thrusters/seats on the
 * chassis always bind reliably), computes mass, Center of Mass, capabilities & warnings.
 */
export function assembleContraption(
  builds: readonly PlacedBuild[],
  seedId: string,
  maxParts = 24,
): ContraptionAssembly {
  const seed = builds.find((b) => b.id === seedId);
  if (!seed) {
    return {
      valid: false,
      seatId: null,
      partIds: [],
      parts: [],
      originX: 0,
      originY: 0,
      originZ: 0,
      originRotY: 0,
      totalMass: 0,
      centerOfMass: { x: 0, y: 0, z: 0 },
      wheelCount: 0,
      poweredWheelCount: 0,
      thrusterCount: 0,
      batteryCount: 0,
      batteryCapacity: 0,
      batteryRegenPerSec: 0,
      ramBumperCount: 0,
      cargoPodCount: 0,
      bonusBagSlots: 0,
      balloonCount: 0,
      wingCount: 0,
      isAerialCapable: false,
      liftForceTotal: 0,
      glideLiftTotal: 0,
      drillCount: 0,
      turretCount: 0,
      driveForceTotal: 0,
      thrustForceTotal: 0,
      thrustPowerDraw: 0,
      maxSpeed: 0,
      warnings: ['Seed piece not found'],
      halfWidth: 1.6,
      halfLength: 2.2,
      groundClearance: 0.55,
    };
  }

  const visited = new Set<string>([seed.id]);
  const queue: PlacedBuild[] = [seed];
  const cluster: PlacedBuild[] = [];

  let head = 0;
  while (head < queue.length && cluster.length < maxParts) {
    const cur = queue[head++];
    cluster.push(cur);
    for (let i = 0; i < builds.length; i++) {
      const cand = builds[i];
      if (visited.has(cand.id)) continue;
      if (!isContraptionPart(cand.type)) continue;

      const horiz = Math.hypot(cand.x - cur.x, cand.z - cur.z);
      const vert = Math.abs(cand.y - cur.y);
      const closeEnough = horiz <= 4.2 && vert <= 2.2;
      if (areBuildsConnected(cur, cand) || closeEnough) {
        visited.add(cand.id);
        queue.push(cand);
      }
    }
  }

  // Filter strictly to contraption parts + aux deck modules physically seated on a chassis/cargo_pod roof!
  const vehicleCore = cluster.filter((b) => isContraptionPart(b.type));
  const chassisList = vehicleCore.filter((b) => b.type === 'dynamic_chassis');
  const podList = vehicleCore.filter((b) => b.type === 'cargo_pod');
  const vehicleIds = new Set(vehicleCore.map((b) => b.id));
  const mountedAux: PlacedBuild[] = [];
  for (let i = 0; i < builds.length && vehicleCore.length + mountedAux.length < maxParts; i++) {
    const cand = builds[i];
    if (vehicleIds.has(cand.id)) continue;
    if (isMountedOnChassisOrPod(cand, chassisList, podList)) {
      mountedAux.push(cand);
      vehicleIds.add(cand.id);
    }
  }
  const vehicleParts = [...vehicleCore, ...mountedAux];
  const hasChassis = chassisList.length > 0;
  const seat = vehicleCore.find((b) => b.type === 'driver_seat') ?? null;
  const primaryChassis = chassisList[0] ?? seat ?? seed;

  const originX = primaryChassis.x;
  const originZ = primaryChassis.z;
  let minY = Infinity;
  for (let i = 0; i < vehicleParts.length; i++) {
    if (vehicleParts[i].y < minY) minY = vehicleParts[i].y;
  }
  const originY = Number.isFinite(minY) ? minY : primaryChassis.y;
  const originRotY = finiteOr(primaryChassis.rotY, 0);

  const cosInv = Math.cos(-originRotY);
  const sinInv = Math.sin(-originRotY);

  let totalMass = 0;
  let comX = 0;
  let comY = 0;
  let comZ = 0;
  let wheelCount = 0;
  let thrusterCount = 0;
  let batteryCount = 0;
  let batteryCapacity = 0;
  let batteryRegenPerSec = 0;
  let ramBumperCount = 0;
  let cargoPodCount = 0;
  let bonusBagSlots = 0;
  let balloonCount = 0;
  let wingCount = 0;
  let liftForceTotal = 0;
  let glideLiftTotal = 0;
  let drillCount = 0;
  let turretCount = 0;
  let driveForceTotal = 0;
  let thrustForceTotal = 0;
  let thrustPowerDraw = 0;
  let maxHalfX = 1.6;
  let maxHalfZ = 2.2;

  const parts: ContraptionLocalPart[] = [];
  for (let i = 0; i < vehicleParts.length; i++) {
    const b = vehicleParts[i];
    const spec = CONTRAPTION_PART_SPECS[b.type as ContraptionPartType];
    const mass = getPartMass(b.type);
    const dx = b.x - originX;
    const dz = b.z - originZ;
    const lx = dx * cosInv - dz * sinInv;
    const lz = dx * sinInv + dz * cosInv;
    const ly = b.y - originY;

    totalMass += mass;
    comX += lx * mass;
    comY += (ly + (spec?.size[1] ?? 0.5) * 0.5) * mass;
    comZ += lz * mass;

    const halfW = (spec?.size[0] ?? 1.0) * 0.5;
    const halfL = (spec?.size[2] ?? 1.0) * 0.5;
    maxHalfX = Math.max(maxHalfX, Math.abs(lx) + halfW);
    maxHalfZ = Math.max(maxHalfZ, Math.abs(lz) + halfL);

    if (b.type === 'power_wheel') {
      wheelCount += 1;
      driveForceTotal += spec?.driveForce ?? 2600;
    } else if (b.type === 'rocket_thruster') {
      thrusterCount += 1;
      thrustForceTotal += spec?.thrustForce ?? 4800;
      thrustPowerDraw += spec?.powerDraw ?? 14;
    } else if (b.type === 'rift_battery') {
      batteryCount += 1;
      batteryCapacity += spec?.capacity ?? 100;
      batteryRegenPerSec += spec?.regenPerSec ?? 6.5;
    } else if (b.type === 'ram_bumper') {
      ramBumperCount += 1;
    } else if (b.type === 'cargo_pod') {
      cargoPodCount += 1;
      bonusBagSlots += spec?.bonusBagSlots ?? CARGO_POD_BONUS_SLOTS;
    } else if (b.type === 'lift_balloon') {
      balloonCount += 1;
      liftForceTotal += spec?.liftForce ?? 3200;
    } else if (b.type === 'glider_wing') {
      wingCount += 1;
      glideLiftTotal += spec?.glideLift ?? 1.4;
    } else if (b.type === 'mining_drill') {
      drillCount += 1;
    } else if (b.type === 'vehicle_turret') {
      turretCount += 1;
    }

    parts.push({
      id: b.id,
      type: b.type,
      theme: b.theme,
      lx: Number(lx.toFixed(3)),
      ly: Number(ly.toFixed(3)),
      lz: Number(lz.toFixed(3)),
      rotY: b.rotY - originRotY,
      hp: b.hp,
      maxHp: b.maxHp,
    });
  }

  const safeMass = Math.max(1, totalMass);
  const centerOfMass = {
    x: Number((comX / safeMass).toFixed(3)),
    y: Number((comY / safeMass).toFixed(3)),
    z: Number((comZ / safeMass).toFixed(3)),
  };

  // Wheels gain full powered motorization when at least 1 battery is attached; without a battery, reserve capacitor runs at 60%!
  const poweredWheelCount = batteryCount > 0 ? wheelCount : Math.ceil(wheelCount * 0.6);
  if (batteryCount > 0) {
    // Full drive force
  } else if (wheelCount > 0) {
    driveForceTotal *= 0.6;
  }

  const isAerialCapable = balloonCount >= 1;
  const warnings: string[] = [];
  if (!hasChassis) warnings.push('Missing Dynamic Chassis');
  if (!seat) warnings.push('Missing Driver Seat');
  if (wheelCount === 0 && !isAerialCapable) warnings.push('Missing Power Wheels');
  if (thrusterCount > 0 && batteryCount === 0) warnings.push('Add Rift Battery for full Boost');

  const valid = Boolean(seat && (hasChassis || wheelCount > 0 || thrusterCount > 0 || isAerialCapable));
  const baseMaxSpeed = isAerialCapable
    ? Math.max(wheelCount > 0 ? 22 : 16, 16 + wingCount * 3.5)
    : wheelCount > 0 ? (CONTRAPTION_PART_SPECS.power_wheel.maxSpeed ?? 22) : 6;
  const maxSpeed = Math.min(38, baseMaxSpeed + thrusterCount * 5.5);

  return {
    valid,
    seatId: seat?.id ?? null,
    partIds: vehicleParts.map((b) => b.id),
    parts,
    originX,
    originY,
    originZ,
    originRotY,
    totalMass,
    centerOfMass,
    wheelCount,
    poweredWheelCount,
    thrusterCount,
    batteryCount,
    batteryCapacity: batteryCapacity > 0 ? batteryCapacity : (thrusterCount > 0 || isAerialCapable || drillCount > 0 || turretCount > 0 ? 40 : 0),
    batteryRegenPerSec: batteryRegenPerSec > 0 ? batteryRegenPerSec : (thrusterCount > 0 || isAerialCapable || drillCount > 0 || turretCount > 0 ? 4.0 : 0),
    ramBumperCount,
    cargoPodCount,
    bonusBagSlots,
    balloonCount,
    wingCount,
    isAerialCapable,
    liftForceTotal,
    glideLiftTotal,
    drillCount,
    turretCount,
    driveForceTotal,
    thrustForceTotal,
    thrustPowerDraw,
    maxSpeed,
    warnings,
    halfWidth: Math.min(4.8, maxHalfX),
    halfLength: Math.min(6.2, maxHalfZ),
    groundClearance: wheelCount > 0 ? 0.55 : 0.28,
  };
}

/** Initialize a runtime ContraptionState from an assembled multi-block vehicle. */
export function createContraptionState(
  assembly: ContraptionAssembly,
  worldHalfBound = MAP_HALF - 3,
): ContraptionState {
  return {
    x: assembly.originX,
    y: assembly.originY,
    z: assembly.originZ,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: assembly.originRotY,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    battery: assembly.batteryCapacity,
    batteryCapacity: assembly.batteryCapacity,
    batteryRegenPerSec: assembly.batteryRegenPerSec,
    totalMass: Math.max(100, assembly.totalMass),
    wheelCount: assembly.wheelCount,
    poweredWheelCount: assembly.poweredWheelCount,
    thrusterCount: assembly.thrusterCount,
    ramBumperCount: assembly.ramBumperCount,
    cargoPodCount: assembly.cargoPodCount,
    bonusBagSlots: assembly.bonusBagSlots,
    balloonCount: assembly.balloonCount,
    wingCount: assembly.wingCount,
    isAerialCapable: assembly.isAerialCapable,
    liftForceTotal: assembly.liftForceTotal,
    glideLiftTotal: assembly.glideLiftTotal,
    drillCount: assembly.drillCount,
    turretCount: assembly.turretCount,
    drilling: false,
    drillSpinAngle: 0,
    turretAimYaw: 0,
    turretAimPitch: 0,
    turretRecoil: 0,
    altitudeM: 0,
    driveForceTotal: assembly.driveForceTotal,
    thrustForceTotal: assembly.thrustForceTotal,
    thrustPowerDraw: assembly.thrustPowerDraw,
    maxSpeed: Math.max(4, assembly.maxSpeed),
    boosting: false,
    braking: false,
    headlightsOn: true,
    grounded: true,
    wheelSpinAngle: 0,
    steerAngle: 0,
    speedMs: 0,
    forwardSpeed: 0,
    halfWidth: assembly.halfWidth,
    halfLength: assembly.halfLength,
    groundClearance: assembly.groundClearance,
    worldHalfBound,
  };
}

/** Convert an active runtime contraption back into updated world PlacedBuilds on dismount. */
export function syncContraptionPartsToBuilds(
  builds: readonly PlacedBuild[],
  assembly: ContraptionAssembly,
  state: ContraptionState,
): PlacedBuild[] {
  const localById = new Map<string, ContraptionLocalPart>(
    assembly.parts.map((p) => [p.id, p]),
  );
  const cosY = Math.cos(state.yaw);
  const sinY = Math.sin(state.yaw);

  return builds.map((b) => {
    const lp = localById.get(b.id);
    if (!lp) return b;
    const wx = state.x + lp.lx * cosY + lp.lz * sinY;
    const wz = state.z - lp.lx * sinY + lp.lz * cosY;
    const wy = Math.max(0, state.y + lp.ly);
    return {
      ...b,
      x: Number(wx.toFixed(3)),
      y: Number(wy.toFixed(3)),
      z: Number(wz.toFixed(3)),
      rotY: lp.rotY + state.yaw,
    };
  });
}

/**
 * Pure, deterministic, allocation-free fixed-step Contraption Physics Integrator.
 * Handles:
 *   - Mass-scaled wheel drive force + reverse gear
 *   - Directional Rocket Thruster boost + Rift Battery drain & idle regen
 *   - Right-handed Three.js steering (`yaw -= steer * turnRate * dt`)
 *   - Lateral grip / drift friction + handbrake damping
 *   - Multi-point terrain-slope pitch/roll alignment + spring suspension grounding
 *   - World boundary clamping & NaN guards on every vector
 */
export function stepContraptionPhysics(
  state: ContraptionState,
  input: ContraptionInput,
  terrainHeightFn: (x: number, z: number) => number,
  dt: number,
): ContraptionState {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0;
  if (safeDt <= 0) return state;

  // Sanitize incoming state vectors
  state.x = finiteOr(state.x, 0);
  state.y = finiteOr(state.y, 0);
  state.z = finiteOr(state.z, 0);
  state.vx = finiteOr(state.vx, 0);
  state.vy = finiteOr(state.vy, 0);
  state.vz = finiteOr(state.vz, 0);
  state.yaw = finiteOr(state.yaw, 0);
  state.pitch = finiteOr(state.pitch, 0);
  state.roll = finiteOr(state.roll, 0);
  state.yawRate = finiteOr(state.yawRate, 0);
  state.battery = Math.max(0, Math.min(state.batteryCapacity, finiteOr(state.battery, 0)));

  const throttle = Math.max(-1, Math.min(1, finiteOr(input.throttle, 0)));
  const steer = Math.max(-1, Math.min(1, finiteOr(input.steer, 0)));
  const isAerial = state.isAerialCapable && state.balloonCount >= 1;
  const wantAscend = isAerial && Boolean(input.ascend);
  const wantDescend = isAerial && Boolean(input.descend);
  const braking = !isAerial && Boolean(input.brake);
  state.braking = braking;

  // Three.js +Y Up, -Z Forward basis
  const fwdX = -Math.sin(state.yaw);
  const fwdZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  // Project current world velocity onto local Forward / Right axes
  let vFwd = state.vx * fwdX + state.vz * fwdZ;
  let vLat = state.vx * rightX + state.vz * rightZ;

  // Battery & Rocket Thruster boost + gentle climb draw energy conservation
  const canBoost =
    Boolean(input.boost) &&
    state.thrusterCount > 0 &&
    state.thrustForceTotal > 0 &&
    state.battery > 0.5 &&
    !braking;

  if (canBoost) {
    const drain = Math.max(4, state.thrustPowerDraw) * safeDt;
    state.battery = Math.max(0, state.battery - drain);
    state.boosting = true;
  } else {
    state.boosting = false;
    if (state.batteryCapacity > 0 && state.batteryRegenPerSec > 0 && !wantAscend) {
      // Regenerates faster when idle/cruising
      const regenMult = Math.abs(throttle) < 0.1 ? 1.25 : 0.85;
      state.battery = Math.min(
        state.batteryCapacity,
        state.battery + state.batteryRegenPerSec * regenMult * safeDt,
      );
    }
  }

  const invMass = 1 / Math.max(100, state.totalMass);

  // Longitudinal wheel drive force (ground) OR air-propulsion (airborne aerial rig!)
  let accelFwd = 0;
  if (isAerial && !state.grounded) {
    const airDrive = 2200 + state.thrusterCount * 2200 + state.wingCount * 1100;
    const driveDir = throttle >= 0 ? throttle : throttle * 0.55;
    accelFwd += airDrive * driveDir * invMass;
  } else if (state.grounded && state.wheelCount > 0 && !braking) {
    const driveDir = throttle >= 0 ? throttle : throttle * 0.6;
    accelFwd += state.driveForceTotal * driveDir * invMass;
  } else if (state.grounded && isAerial && !braking) {
    // Allow an aerial airship without wheels to taxi forward gently on thrusters/fans
    const taxiForce = 1800 + state.thrusterCount * 1800;
    accelFwd += taxiForce * (throttle >= 0 ? throttle : throttle * 0.55) * invMass;
  } else if (state.grounded && state.wheelCount === 0 && !braking) {
    // Tiny emergency skid thrust if player tries driving a bare chassis without wheels
    accelFwd += 360 * throttle * invMass;
  }

  // Directional Rocket Thruster boost force
  if (state.boosting) {
    accelFwd += state.thrustForceTotal * invMass;
  }

  vFwd += accelFwd * safeDt;

  // Rolling resistance / aerodynamic drag / handbrake
  if (braking) {
    const brakeDecay = Math.exp(-6.5 * safeDt);
    vFwd *= brakeDecay;
    if (Math.abs(vFwd) < 0.08) vFwd = 0;
  } else if (Math.abs(throttle) < 0.05 && !state.boosting) {
    const rollDecay = Math.exp(-(state.grounded ? 2.2 : isAerial ? 1.15 : 0.45) * safeDt);
    vFwd *= rollDecay;
    if (Math.abs(vFwd) < 0.04) vFwd = 0;
  } else {
    vFwd *= Math.exp(-0.35 * safeDt);
  }

  // Speed cap (boost grants +40% overdrive headroom)
  const effMax = state.maxSpeed * (state.boosting ? 1.4 : 1.0);
  vFwd = Math.max(-state.maxSpeed * 0.55, Math.min(effMax, vFwd));

  // Lateral grip / controlled drift friction
  const gripFactor = braking ? 2.8 : state.grounded ? 7.8 : isAerial ? (state.wingCount > 0 ? 3.2 : 1.9) : 0.8;
  vLat *= Math.exp(-gripFactor * safeDt);
  if (Math.abs(vLat) < 0.03) vLat = 0;

  // Steerable yaw angular velocity (SUBTRACT steer so +steer = Right / -yaw!)
  const wheelSteerAuth = state.wheelCount > 0 || isAerial ? 1.0 : 0.35;
  const speedRatio = Math.min(1, Math.abs(vFwd) / 6.0);
  const reverseSign = vFwd < -0.5 ? -1 : 1;
  const turnAuth = (isAerial && !state.grounded ? 0.72 + speedRatio * 0.28 : 0.35 + speedRatio * 0.65) * wheelSteerAuth;
  const targetYawRate = -steer * 2.15 * turnAuth * reverseSign;
  state.yawRate += (targetYawRate - state.yawRate) * (1 - Math.exp(-10 * safeDt));
  state.yaw += state.yawRate * safeDt;
  state.steerAngle = -steer * 0.45;

  // Reproject local velocity back into world XZ using updated heading
  const nFwdX = -Math.sin(state.yaw);
  const nFwdZ = -Math.cos(state.yaw);
  const nRightX = Math.cos(state.yaw);
  const nRightZ = -Math.sin(state.yaw);

  state.vx = finiteOr(nFwdX * vFwd + nRightX * vLat, 0);
  state.vz = finiteOr(nFwdZ * vFwd + nRightZ * vLat, 0);

  // Integrate XZ & clamp cleanly to world bounds
  const bound = Math.max(10, finiteOr(state.worldHalfBound, MAP_HALF - 3));
  let nx = state.x + state.vx * safeDt;
  let nz = state.z + state.vz * safeDt;
  if (nx < -bound || nx > bound) {
    nx = Math.max(-bound, Math.min(bound, nx));
    state.vx *= -0.2;
  }
  if (nz < -bound || nz > bound) {
    nz = Math.max(-bound, Math.min(bound, nz));
    state.vz *= -0.2;
  }
  state.x = nx;
  state.z = nz;

  // Multi-point terrain-slope pitch/roll alignment + spring suspension grounding
  const sampleDistFwd = Math.max(1.2, state.halfLength * 0.85);
  const sampleDistLat = Math.max(1.0, state.halfWidth * 0.85);

  const safeGround = (sx: number, sz: number): number => {
    const h = terrainHeightFn(sx, sz);
    return Number.isFinite(h) ? h : 0;
  };

  const hCenter = safeGround(state.x, state.z);
  const hFront = safeGround(state.x + nFwdX * sampleDistFwd, state.z + nFwdZ * sampleDistFwd);
  const hBack = safeGround(state.x - nFwdX * sampleDistFwd, state.z - nFwdZ * sampleDistFwd);
  const hRight = safeGround(state.x + nRightX * sampleDistLat, state.z + nRightZ * sampleDistLat);
  const hLeft = safeGround(state.x - nRightX * sampleDistLat, state.z - nRightZ * sampleDistLat);

  const targetPitch = Math.max(-0.55, Math.min(0.55, Math.atan2(hFront - hBack, sampleDistFwd * 2)));
  const targetRoll = Math.max(-0.45, Math.min(0.45, Math.atan2(hLeft - hRight, sampleDistLat * 2)));

  // Spring-damper vertical suspension (ground) OR Buoyant Aerial Flight Engine (airships!)
  const restY = Math.max(hCenter, (hFront + hBack + hLeft + hRight) * 0.25);
  const disp = state.y - restY;

  if (isAerial) {
    const ceilingY = restY + AERIAL_CEILING_OFFSET_M;
    const liftRatio = Math.max(0.55, Math.min(2.2, state.liftForceTotal / Math.max(300, state.totalMass * 4.5)));
    const hasClimbBattery = state.batteryCapacity <= 0 || state.battery > 0.25;
    const wingSinkMult = state.wingCount > 0 ? 1 - GLIDER_SINK_REDUCTION : 1.0;

    if (wantAscend && hasClimbBattery) {
      state.grounded = false;
      if (state.batteryCapacity > 0) {
        state.battery = Math.max(0, state.battery - 5.5 * safeDt);
      }
      const targetVy = Math.min(13.5, 6.2 + liftRatio * 4.2);
      state.vy += (targetVy - state.vy) * (1 - Math.exp(-5.5 * safeDt));
    } else if (wantDescend) {
      const targetVy = -9.0;
      state.vy += (targetVy - state.vy) * (1 - Math.exp(-6.0 * safeDt));
    } else if (state.grounded && disp <= 0.65) {
      state.vy = 0;
      state.y = restY;
    } else if (state.batteryCapacity > 0 && state.battery <= 0.25) {
      // Battery empty: gentle glide descent (Aero Glider Wings cut vertical sink speed by 60%!)
      const glideSink = -5.5 * wingSinkMult;
      state.vy += (glideSink - state.vy) * (1 - Math.exp(-4.0 * safeDt));
    } else {
      // Automatic hover stabilization damps vertical bobbing smoothly when neutral
      const hoverDecay = Math.exp(-6.8 * safeDt);
      state.vy *= hoverDecay;
      if (Math.abs(state.vy) < 0.04) state.vy = 0;
    }

    // Extra soft lift from forward airspeed over Aero Glider Wings
    if (!state.grounded && state.wingCount > 0 && vFwd > 5 && state.vy < 0 && !wantDescend) {
      const aeroLift = Math.min(2.6, (vFwd / 18) * state.glideLiftTotal * 0.55);
      state.vy += aeroLift * safeDt;
    }

    state.y += state.vy * safeDt;
    if (state.y <= restY + 0.02 && !wantAscend) {
      state.y = restY;
      state.vy = 0;
      state.grounded = true;
    } else if (state.y > restY + 0.12) {
      state.grounded = false;
    }
    if (state.y >= ceilingY) {
      state.y = ceilingY;
      if (state.vy > 0) state.vy = 0;
    }

    if (state.grounded) {
      state.pitch += (targetPitch - state.pitch) * (1 - Math.exp(-8.5 * safeDt));
      state.roll += (targetRoll - state.roll) * (1 - Math.exp(-8.5 * safeDt));
    } else {
      // Aerodynamic banking turns when Aero Glider Wing is equipped!
      const bankTarget = state.wingCount > 0 ? -steer * (0.18 + 0.22 * speedRatio) : -steer * 0.06;
      const airPitchTarget = Math.max(-0.26, Math.min(0.26, (state.vy * 0.024) - (throttle * 0.055)));
      state.pitch += (airPitchTarget - state.pitch) * (1 - Math.exp(-5.0 * safeDt));
      state.roll += (bankTarget - state.roll) * (1 - Math.exp(-6.0 * safeDt));
    }
    state.y = finiteOr(Math.max(restY, Math.min(ceilingY, state.y)), restY);
  } else if (disp <= 0.65) {
    state.grounded = true;
    // Critically damped suspension pull to rest height
    const springK = 85;
    const damperC = 18;
    const ay = -springK * disp - damperC * state.vy;
    state.vy = Math.max(-18, Math.min(10, state.vy + ay * safeDt));
    state.y += state.vy * safeDt;
    if (state.y < restY) {
      state.y = restY;
      if (state.vy < 0) state.vy = 0;
    }
    state.pitch += (targetPitch - state.pitch) * (1 - Math.exp(-8.5 * safeDt));
    state.roll += (targetRoll - state.roll) * (1 - Math.exp(-8.5 * safeDt));
    state.y = finiteOr(Math.max(restY, Math.min(restY + 28, state.y)), restY);
  } else {
    state.grounded = false;
    state.vy = Math.max(-32, state.vy - 20 * safeDt);
    state.y += state.vy * safeDt;
    if (state.y <= restY) {
      state.y = restY;
      state.vy = 0;
      state.grounded = true;
    }
    state.pitch *= Math.exp(-2.2 * safeDt);
    state.roll *= Math.exp(-2.2 * safeDt);
    state.y = finiteOr(Math.max(restY, Math.min(restY + 28, state.y)), restY);
  }

  state.altitudeM = Math.max(0, state.y - restY);
  state.forwardSpeed = vFwd;
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.wheelSpinAngle = (state.wheelSpinAngle - (vFwd / 0.55) * safeDt) % (Math.PI * 20);

  return state;
}

/**
 * Deterministic sanity check (#21 in DiagnosticsOverlay F9) covering:
 *   1. Assembly mass, CoM computation & wheel/thruster/battery counts
 *   2. Missing-seat & missing-wheel validation warnings
 *   3. Throttle acceleration scaling with wheels vs bare chassis
 *   4. Thruster boost acceleration + Rift Battery drain & idle regeneration
 *   5. Handbrake / rolling friction decay
 *   6. Multi-point terrain-slope pitch alignment
 *   7. World boundary clamping & NaN safety
 */
export function runContraptionEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  const mk = (id: string, type: ContraptionPartType, x: number, y: number, z: number): PlacedBuild => ({
    id,
    type,
    theme: 'Neon',
    x,
    y,
    z,
    rotY: 0,
    hp: 200,
    maxHp: 200,
  });

  // 1. Complete 4-wheel, 1-thruster, 1-battery, 1-seat rig assembly
  const fullRig: PlacedBuild[] = [
    mk('ch1', 'dynamic_chassis', 0, 0, 0),
    mk('st1', 'driver_seat', 0, 0.45, -0.4),
    mk('wh1', 'power_wheel', -1.8, 0, -1.4),
    mk('wh2', 'power_wheel', 1.8, 0, -1.4),
    mk('wh3', 'power_wheel', -1.8, 0, 1.4),
    mk('wh4', 'power_wheel', 1.8, 0, 1.4),
    mk('th1', 'rocket_thruster', 0, 0.45, 2.3),
    mk('bt1', 'rift_battery', 0, 0.45, 1.1),
  ];
  const asm = assembleContraption(fullRig, 'st1');
  const expectedMass = 450 + 40 + 4 * 55 + 65 + 80; // 855 kg
  assert(
    asm.valid &&
      asm.seatId === 'st1' &&
      asm.totalMass === expectedMass &&
      asm.wheelCount === 4 &&
      asm.poweredWheelCount === 4 &&
      asm.thrusterCount === 1 &&
      asm.batteryCount === 1 &&
      asm.batteryCapacity === 100 &&
      asm.warnings.length === 0 &&
      Number.isFinite(asm.centerOfMass.z),
    `Contraption assembly check failed: mass=${asm.totalMass} wheels=${asm.wheelCount} warns=${asm.warnings.join(',')}`,
  );

  // 2. Missing-seat & missing-wheel validation
  const bareChassis = assembleContraption([mk('ch_only', 'dynamic_chassis', 0, 0, 0)], 'ch_only');
  assert(
    !bareChassis.valid &&
      bareChassis.warnings.some((w) => w.includes('Driver Seat')) &&
      bareChassis.warnings.some((w) => w.includes('Power Wheels')),
    `Missing seat/wheel validation failed: ${JSON.stringify(bareChassis.warnings)}`,
  );

  // 3. Throttle acceleration scaling: 4-wheel rig beats bare chassis significantly
  const flatGround = () => 0;
  const sWheeled = createContraptionState(asm, 200);
  const sBare = createContraptionState(bareChassis, 200);
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sWheeled, { throttle: 1, steer: 0, boost: false, brake: false }, flatGround, 1 / 60);
    stepContraptionPhysics(sBare, { throttle: 1, steer: 0, boost: false, brake: false }, flatGround, 1 / 60);
  }
  assert(
    sWheeled.speedMs > 5 && sWheeled.z < -2 && sWheeled.speedMs > sBare.speedMs * 4,
    `Expected wheeled rig (${sWheeled.speedMs.toFixed(2)}) >> bare (${sBare.speedMs.toFixed(2)})`,
  );

  // 4. Thruster boost acceleration + Rift Battery drain & idle regen
  const sBoost = createContraptionState(asm, 200);
  const batStart = sBoost.battery;
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sBoost, { throttle: 1, steer: 0, boost: true, brake: false }, flatGround, 1 / 60);
  }
  const batAfterBoost = sBoost.battery;
  assert(
    sBoost.speedMs > sWheeled.speedMs && batAfterBoost < batStart - 8,
    `Thruster boost/drain failed: speed=${sBoost.speedMs.toFixed(2)} bat=${batAfterBoost.toFixed(1)}`,
  );
  // Let battery regenerate while idle
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sBoost, { throttle: 0, steer: 0, boost: false, brake: false }, flatGround, 1 / 60);
  }
  assert(
    sBoost.battery > batAfterBoost + 4,
    `Battery regen failed: after=${sBoost.battery.toFixed(1)} vs ${batAfterBoost.toFixed(1)}`,
  );

  // 5. Handbrake / friction decay
  const preBrake = sBoost.speedMs;
  for (let i = 0; i < 30; i++) {
    stepContraptionPhysics(sBoost, { throttle: 0, steer: 0, boost: false, brake: true }, flatGround, 1 / 60);
  }
  assert(sBoost.speedMs < preBrake * 0.25, `Handbrake decay too weak: ${sBoost.speedMs.toFixed(2)} vs ${preBrake.toFixed(2)}`);

  // 6. Multi-point terrain-slope pitch alignment (uphill along -Z => positive pitch)
  const sSlope = createContraptionState(asm, 200);
  const uphill = (_x: number, z: number) => Math.max(0, -z * 0.25);
  for (let i = 0; i < 45; i++) {
    stepContraptionPhysics(sSlope, { throttle: 0, steer: 0, boost: false, brake: false }, uphill, 1 / 60);
  }
  assert(sSlope.pitch > 0.12 && sSlope.pitch < 0.45, `Slope pitch alignment failed: pitch=${sSlope.pitch.toFixed(3)}`);

  // 7. World boundary clamping & NaN safety
  const sBound = createContraptionState(asm, 50);
  sBound.x = 49.8;
  sBound.vx = 25;
  sBound.yaw = -Math.PI / 2;
  for (let i = 0; i < 30; i++) {
    stepContraptionPhysics(sBound, { throttle: 1, steer: 0, boost: true, brake: false }, flatGround, 1 / 60);
  }
  assert(
    sBound.x <= 50 && sBound.x >= -50 && Number.isFinite(sBound.x) && Number.isFinite(sBound.speedMs),
    `World boundary clamp failed: x=${sBound.x}`,
  );

  // 8. Pass 27: ram_bumper & cargo_pod specs
  const ramSpec = CONTRAPTION_PART_SPECS.ram_bumper;
  const podSpec = CONTRAPTION_PART_SPECS.cargo_pod;
  assert(
    ramSpec.mass === 75 && ramSpec.baseHp === 320 && ramSpec.ramDamageMult === 2.2 &&
      podSpec.mass === 90 && podSpec.baseHp === 240 && podSpec.bonusBagSlots === 8,
    `ram_bumper/cargo_pod specs mismatch: ${JSON.stringify({ ramSpec, podSpec })}`,
  );

  // 9. Pass 27: momentum ramming damage, boost (+30%), bumper (2.2x) & recoil reduction (-65%)
  const rSlow = computeContraptionRamImpact(4.0, 900, 1, false);
  const rBase = computeContraptionRamImpact(12.0, 900, 0, false);
  const rBumper = computeContraptionRamImpact(12.0, 900, 1, false);
  const rBoost = computeContraptionRamImpact(12.0, 900, 1, true);
  assert(
    !rSlow.active &&
      rBase.active &&
      rBumper.active &&
      rBumper.shattersSalvage &&
      Math.abs(rBumper.recoilMult - 0.35) < 0.01 &&
      rBumper.damage > rBase.damage * 2.0 &&
      rBoost.damage > rBumper.damage * 1.2 &&
      rBumper.knockback > rBase.knockback,
    `Momentum ramming scaling failed: slow=${rSlow.active} base=${rBase.damage} bmp=${rBumper.damage} boost=${rBoost.damage}`,
  );

  // 10. Pass 27: Mobile Cargo Pod bonus capacity within 12m vs far
  const podBuild = mk('pod1', 'cargo_pod', 5, 0.45, 5);
  assert(
    computeNearbyCargoBonusSlots([podBuild], 0, 0, 0, 12) === 8 &&
      computeNearbyCargoBonusSlots([podBuild], 20, 20, 0, 12) === 0 &&
      computeNearbyCargoBonusSlots([], 0, 0, 8, 12) === 8,
    'Mobile Cargo Pod bonus slot proximity check failed',
  );

  // 11. Pass 27 & 29: All 4 Wheeled Vehicle Starter Blueprints assemble with zero warnings!
  const vehicleBps = STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'vehicle');
  assert(vehicleBps.length === 4, `Expected 4 vehicle starter blueprints, found ${vehicleBps.length}`);
  for (let i = 0; i < vehicleBps.length; i++) {
    const bp = vehicleBps[i];
    const placed: PlacedBuild[] = bp.pieces.map((pc, idx) => ({
      id: `${bp.id}_${idx}`,
      type: pc.type,
      theme: pc.theme,
      x: pc.dx,
      y: pc.dy,
      z: pc.dz,
      rotY: pc.rotY,
      hp: 200,
      maxHp: 200,
    }));
    const seatPiece = placed.find((p) => p.type === 'driver_seat');
    const vAsm = seatPiece ? assembleContraption(placed, seatPiece.id) : null;
    assert(
      Boolean(vAsm && vAsm.valid && vAsm.warnings.length === 0 && vAsm.wheelCount >= 4),
      `Vehicle blueprint "${bp.name}" failed assembly: ${JSON.stringify(vAsm?.warnings ?? ['no seat'])}`,
    );
    if (bp.id === 'bp_veh_armored_ram') {
      assert(Boolean(vAsm && vAsm.ramBumperCount === 1 && vAsm.thrusterCount === 2), 'Armored Ram Rig missing bumper/thrusters');
    }
    if (bp.id === 'bp_veh_mobile_hauler') {
      assert(
        Boolean(vAsm && vAsm.wheelCount === 6 && vAsm.cargoPodCount === 1 && vAsm.bonusBagSlots === 8 && vAsm.parts.some((p) => p.type === 'workbench') && vAsm.parts.some((p) => p.type === 'turret') && vAsm.parts.some((p) => p.type === 'solar_panel')),
        `Mobile Extraction Hauler missing hauler modules: wheels=${vAsm?.wheelCount} parts=${vAsm?.parts.map((p) => p.type).join(',')}`,
      );
    }
    if (bp.id === 'bp_veh_borecat_miner') {
      assert(
        Boolean(vAsm && vAsm.wheelCount === 4 && vAsm.drillCount === 1 && vAsm.cargoPodCount === 1 && vAsm.bonusBagSlots === 8 && vAsm.batteryCount === 2 && vAsm.parts.some((p) => p.type === 'solar_panel')),
        `Bore-Cat Mining Rig missing miner modules: drills=${vAsm?.drillCount} bat=${vAsm?.batteryCount} pod=${vAsm?.cargoPodCount}`,
      );
    }
  }

  // 12. Pass 28: lift_balloon & glider_wing specs
  const balSpec = CONTRAPTION_PART_SPECS.lift_balloon;
  const wingSpec = CONTRAPTION_PART_SPECS.glider_wing;
  assert(
    balSpec.mass === 35 && balSpec.baseHp === 210 && balSpec.liftForce === 3200 &&
      wingSpec.mass === 45 && wingSpec.baseHp === 200 && wingSpec.glideLift === 1.4,
    `lift_balloon/glider_wing specs mismatch: ${JSON.stringify({ balSpec, wingSpec })}`,
  );

  // 13. Pass 28: Aerial ascent, hover stabilization, controlled descent, ceiling clamp & glider sink reduction
  const airshipRig: PlacedBuild[] = [
    mk('a_ch', 'dynamic_chassis', 0, 0, 0),
    mk('a_st', 'driver_seat', 0, 0.45, -0.5),
    mk('a_bt', 'rift_battery', 0, 0.45, 0.9),
    mk('a_b1', 'lift_balloon', -1.35, 0.45, 0),
    mk('a_b2', 'lift_balloon', 1.35, 0.45, 0),
    mk('a_w1', 'glider_wing', -3.15, 0.3, 0.1),
    mk('a_w2', 'glider_wing', 3.15, 0.3, 0.1),
    mk('a_t1', 'rocket_thruster', 0, 0.45, 2.2),
  ];
  const airshipAsm = assembleContraption(airshipRig, 'a_st');
  assert(
    airshipAsm.valid && airshipAsm.isAerialCapable && airshipAsm.balloonCount === 2 && airshipAsm.wingCount === 2 && airshipAsm.warnings.length === 0,
    `Aerial assembly failed: warns=${JSON.stringify(airshipAsm.warnings)} bal=${airshipAsm.balloonCount} wing=${airshipAsm.wingCount}`,
  );

  const sAir = createContraptionState(airshipAsm, 200);
  // Ascend 1s
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sAir, { throttle: 0, steer: 0, boost: false, brake: false, ascend: true, descend: false }, flatGround, 1 / 60);
  }
  const climbedY = sAir.y;
  assert(climbedY > 4 && !sAir.grounded && sAir.battery < sAir.batteryCapacity, `Airship climb failed: y=${climbedY.toFixed(2)}`);

  // Hover stabilization 1s (vertical velocity settles near 0)
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sAir, { throttle: 0, steer: 0, boost: false, brake: false, ascend: false, descend: false }, flatGround, 1 / 60);
  }
  assert(Math.abs(sAir.vy) < 0.25 && Math.abs(sAir.y - climbedY) < 2.2, `Hover stabilization failed: vy=${sAir.vy.toFixed(2)} y=${sAir.y.toFixed(2)}`);

  // Controlled descent
  for (let i = 0; i < 60; i++) {
    stepContraptionPhysics(sAir, { throttle: 0, steer: 0, boost: false, brake: false, ascend: false, descend: true }, flatGround, 1 / 60);
  }
  assert(sAir.y < climbedY - 2, `Controlled descent failed: y=${sAir.y.toFixed(2)} vs ${climbedY.toFixed(2)}`);

  // Ceiling clamp at terrainY + 58m
  sAir.y = AERIAL_CEILING_OFFSET_M + 20;
  sAir.vy = 10;
  stepContraptionPhysics(sAir, { throttle: 0, steer: 0, boost: false, brake: false, ascend: true, descend: false }, flatGround, 1 / 60);
  assert(sAir.y <= AERIAL_CEILING_OFFSET_M + 0.001, `Ceiling clamp failed: y=${sAir.y}`);

  // Glider wing cuts unpowered sink rate by 60%
  const noWingAsm = assembleContraption(airshipRig.filter((p) => p.type !== 'glider_wing'), 'a_st');
  const sNoWing = createContraptionState(noWingAsm, 200);
  const sWing = createContraptionState(airshipAsm, 200);
  sNoWing.y = 30; sNoWing.grounded = false; sNoWing.battery = 0; sNoWing.batteryRegenPerSec = 0;
  sWing.y = 30; sWing.grounded = false; sWing.battery = 0; sWing.batteryRegenPerSec = 0;
  for (let i = 0; i < 90; i++) {
    stepContraptionPhysics(sNoWing, { throttle: 0, steer: 0, boost: false, brake: false, ascend: false, descend: false }, flatGround, 1 / 60);
    stepContraptionPhysics(sWing, { throttle: 0, steer: 0, boost: false, brake: false, ascend: false, descend: false }, flatGround, 1 / 60);
  }
  assert(
    Math.abs(sWing.vy) < Math.abs(sNoWing.vy) * 0.65,
    `Glider sink reduction failed: wingVy=${sWing.vy.toFixed(2)} noWingVy=${sNoWing.vy.toFixed(2)}`,
  );

  // 14. Pass 28 & 29: All 3 Aerial Starter Blueprints assemble with zero warnings!
  const aerialBps = STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'aerial');
  assert(aerialBps.length === 3, `Expected 3 aerial starter blueprints, found ${aerialBps.length}`);
  for (let i = 0; i < aerialBps.length; i++) {
    const bp = aerialBps[i];
    const placed: PlacedBuild[] = bp.pieces.map((pc, idx) => ({
      id: `${bp.id}_${idx}`,
      type: pc.type,
      theme: pc.theme,
      x: pc.dx,
      y: pc.dy,
      z: pc.dz,
      rotY: pc.rotY,
      hp: 200,
      maxHp: 200,
    }));
    const seatPiece = placed.find((p) => p.type === 'driver_seat');
    const aAsm = seatPiece ? assembleContraption(placed, seatPiece.id) : null;
    assert(
      Boolean(aAsm && aAsm.valid && aAsm.isAerialCapable && aAsm.warnings.length === 0 && aAsm.balloonCount >= 2),
      `Aerial blueprint "${bp.name}" failed assembly: ${JSON.stringify(aAsm?.warnings ?? ['no seat'])}`,
    );
    if (bp.id === 'bp_air_sky_skiff') {
      assert(Boolean(aAsm && aAsm.wingCount === 2 && aAsm.thrusterCount === 2), 'Rift Sky-Skiff missing wings/thrusters');
    }
    if (bp.id === 'bp_air_sky_barge') {
      assert(
        Boolean(aAsm && aAsm.balloonCount === 4 && aAsm.cargoPodCount === 1 && aAsm.bonusBagSlots === 8 && aAsm.parts.some((p) => p.type === 'turret') && aAsm.parts.some((p) => p.type === 'solar_panel')),
        `Citadel Sky-Barge missing barge modules: balloons=${aAsm?.balloonCount} parts=${aAsm?.parts.map((p) => p.type).join(',')}`,
      );
    }
    if (bp.id === 'bp_air_vanguard_gunship') {
      assert(
        Boolean(aAsm && aAsm.balloonCount === 2 && aAsm.wingCount === 2 && aAsm.thrusterCount === 2 && aAsm.turretCount === 2 && aAsm.batteryCount === 2),
        `Vanguard Sky-Gunship missing gunship modules: turrets=${aAsm?.turretCount} wings=${aAsm?.wingCount}`,
      );
    }
  }

  // 15. Pass 29: mining_drill & vehicle_turret specs
  const drillSpec = CONTRAPTION_PART_SPECS.mining_drill;
  const turSpec = CONTRAPTION_PART_SPECS.vehicle_turret;
  assert(
    drillSpec.mass === 85 && drillSpec.baseHp === 280 && drillSpec.powerDraw === 6 &&
      turSpec.mass === 75 && turSpec.baseHp === 250 && turSpec.powerDraw === 8,
    `mining_drill/vehicle_turret specs mismatch: ${JSON.stringify({ drillSpec, turSpec })}`,
  );

  // 16. Pass 29: Drill tier bonus (+1 capped at Tier 6), DPS scaling & zero-battery throttling
  const dTick1 = computeDrillHarvestTick(1, 2, 100, 0.5);
  const dTickCap = computeDrillHarvestTick(1, 6, 100, 0.5);
  const dTick2 = computeDrillHarvestTick(2, 2, 100, 0.5);
  const dTickEmpty = computeDrillHarvestTick(1, 2, 0, 0.5);
  assert(
    dTick1.active && dTick1.effectiveTier === 3 && dTick1.batteryDrain > 0 && !dTick1.throttled &&
      dTickCap.effectiveTier === 6 &&
      dTick2.dps > dTick1.dps &&
      dTickEmpty.active && dTickEmpty.throttled && dTickEmpty.batteryDrain === 0 && dTickEmpty.dps < dTick1.dps,
    `Drill harvest tick failed: t1=${JSON.stringify(dTick1)} empty=${JSON.stringify(dTickEmpty)}`,
  );

  // 17. Pass 29: Mounted Pulse Cannon volley scaling up to 2.0x cap & zero-battery gating
  const v1 = computeMountedTurretVolley(1, 100);
  const v2 = computeMountedTurretVolley(2, 100);
  const v4 = computeMountedTurretVolley(4, 100);
  const vNoBat = computeMountedTurretVolley(2, 2);
  assert(
    v1.canFire && v1.damageMult === 1.0 &&
      v2.canFire && v2.damageMult === 1.5 && v2.damage > v1.damage &&
      v4.canFire && v4.damageMult === 2.0 && v4.damage === v1.damage * 2 &&
      !vNoBat.canFire && v2.batteryCost > 0,
    `Mounted turret volley scaling failed: v1=${JSON.stringify(v1)} v2=${JSON.stringify(v2)} v4=${JSON.stringify(v4)}`,
  );

  return { ok: errors.length === 0, errors };
}

// ============================================================================
// FLEET MANAGEMENT & CONTRAPTION GARAGE HELPERS (Phase 3, Pass 30)
// ============================================================================

export type ContraptionRole =
  | 'Sky-Gunship'
  | 'Airship'
  | 'Mining Rig'
  | 'Assault Ram'
  | 'Mobile Hauler'
  | 'Scout Buggy'
  | 'Custom Rig';

export interface DiscoveredContraption {
  id: string;
  seatId: string;
  role: ContraptionRole;
  assembly: ContraptionAssembly;
  totalHp: number;
  totalMaxHp: number;
  hpPct: number;
  dominantTheme: BuildTheme;
  isDamaged: boolean;
}

/** Deterministically classify an assembled contraption's tactical fleet role. */
export function classifyContraptionRole(assembly: ContraptionAssembly): ContraptionRole {
  if (assembly.isAerialCapable && assembly.turretCount >= 1) return 'Sky-Gunship';
  if (assembly.isAerialCapable) return 'Airship';
  if (assembly.drillCount >= 1) return 'Mining Rig';
  if (assembly.ramBumperCount >= 1) return 'Assault Ram';
  if (assembly.cargoPodCount >= 1 || assembly.wheelCount >= 6) return 'Mobile Hauler';
  if (assembly.wheelCount >= 2) return 'Scout Buggy';
  return 'Custom Rig';
}

function getDominantTheme(parts: readonly ContraptionLocalPart[]): BuildTheme {
  const counts = new Map<BuildTheme, number>();
  let best: BuildTheme = 'Concrete';
  let bestCount = -1;
  for (let i = 0; i < parts.length; i++) {
    const th = parts[i].theme;
    const next = (counts.get(th) ?? 0) + 1;
    counts.set(th, next);
    if (next > bestCount) {
      bestCount = next;
      best = th;
    }
  }
  return best;
}

/**
 * Scan all placed builds in the current sector and return every distinct assembled
 * contraption (deduplicated by connected part sets).
 */
export function discoverActiveContraptions(builds: readonly PlacedBuild[]): DiscoveredContraption[] {
  const seenPartIds = new Set<string>();
  const fleet: DiscoveredContraption[] = [];

  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (b.type !== 'driver_seat' && b.type !== 'dynamic_chassis') continue;
    if (seenPartIds.has(b.id)) continue;

    const assembly = assembleContraption(builds, b.id);
    if (!assembly.valid && assembly.parts.length < 2) continue;

    // Deduplicate against any previously discovered cluster sharing parts
    if (assembly.partIds.some((pid) => seenPartIds.has(pid))) continue;
    for (let j = 0; j < assembly.partIds.length; j++) {
      seenPartIds.add(assembly.partIds[j]);
    }

    let totalHp = 0;
    let totalMaxHp = 0;
    let isDamaged = false;
    for (let k = 0; k < assembly.parts.length; k++) {
      const p = assembly.parts[k];
      const safeMax = Math.max(1, p.maxHp);
      const safeHp = Math.max(0, Math.min(safeMax, p.hp));
      totalHp += safeHp;
      totalMaxHp += safeMax;
      if (safeHp < safeMax) isDamaged = true;
    }

    const seatId = assembly.seatId ?? b.id;
    fleet.push({
      id: `rig_${seatId}`,
      seatId,
      role: classifyContraptionRole(assembly),
      assembly,
      totalHp: Math.round(totalHp),
      totalMaxHp: Math.round(Math.max(1, totalMaxHp)),
      hpPct: Math.round((totalHp / Math.max(1, totalMaxHp)) * 100),
      dominantTheme: getDominantTheme(assembly.parts),
      isDamaged,
    });
  }

  return fleet;
}

/** Aggregate fair material cost to restore every damaged piece on a rig to full HP (FREE in Citadel). */
export function computeRigRepairAllCost(
  builds: readonly PlacedBuild[],
  partIds: readonly string[],
  isHub: boolean,
): Partial<Record<MaterialId, number>> {
  if (isHub) return {};
  const idSet = new Set(partIds);
  const total: Partial<Record<MaterialId, number>> = {};
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (!idSet.has(b.id) || b.hp >= b.maxHp) continue;
    const cost = computeBuildRepairCost(b, false);
    for (const [mat, qty] of Object.entries(cost)) {
      if (qty && qty > 0) {
        total[mat as MaterialId] = (total[mat as MaterialId] ?? 0) + qty;
      }
    }
  }
  return total;
}

/** Aggregate tier-upgrade / cosmetic-repaint cost across every part of a rig (FREE in Citadel for equal/lower tier). */
export function computeRigRepaintCost(
  builds: readonly PlacedBuild[],
  partIds: readonly string[],
  targetTheme: BuildTheme,
  isHub: boolean,
): Partial<Record<MaterialId, number>> {
  const idSet = new Set(partIds);
  const total: Partial<Record<MaterialId, number>> = {};
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    if (!idSet.has(b.id) || b.theme === targetTheme) continue;
    const cost = computeThemeUpgradeCost(b.theme, targetTheme, isHub);
    for (const [mat, qty] of Object.entries(cost)) {
      if (qty && qty > 0) {
        total[mat as MaterialId] = (total[mat as MaterialId] ?? 0) + qty;
      }
    }
  }
  return total;
}

/**
 * Safely reposition an assembled contraption onto clear flat ground near `targetOrigin`
 * (e.g., player location or Citadel Launch Pad), preserving every part's local offset & rotation.
 */
export function recallContraptionToPad(
  builds: readonly PlacedBuild[],
  assembly: ContraptionAssembly,
  targetOrigin: { x: number; y: number; z: number; rotY?: number },
  worldHalfBound = MAP_HALF - 4,
): PlacedBuild[] {
  const localById = new Map<string, ContraptionLocalPart>(
    assembly.parts.map((p) => [p.id, p]),
  );
  const bound = Math.max(12, finiteOr(worldHalfBound, MAP_HALF - 4));
  const safeX = Math.max(-bound, Math.min(bound, finiteOr(targetOrigin.x, 0)));
  const safeZ = Math.max(-bound, Math.min(bound, finiteOr(targetOrigin.z, 0)));
  const safeY = Math.max(0, finiteOr(targetOrigin.y, 0));
  const targetYaw = finiteOr(targetOrigin.rotY ?? assembly.originRotY, 0);
  const cosY = Math.cos(targetYaw);
  const sinY = Math.sin(targetYaw);

  return builds.map((b) => {
    const lp = localById.get(b.id);
    if (!lp) return b;
    const wx = safeX + lp.lx * cosY + lp.lz * sinY;
    const wz = safeZ - lp.lx * sinY + lp.lz * cosY;
    const wy = Math.max(0, safeY + lp.ly);
    return {
      ...b,
      x: Number(Math.max(-bound, Math.min(bound, wx)).toFixed(3)),
      y: Number(wy.toFixed(3)),
      z: Number(Math.max(-bound, Math.min(bound, wz)).toFixed(3)),
      rotY: lp.rotY + targetYaw,
    };
  });
}
