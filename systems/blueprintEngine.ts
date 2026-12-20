import { BUILD_GRID, BUILD_PIECES } from '../data/crafting';
import type {
  BlueprintPiece,
  BuildPieceDef,
  BuildPieceType,
  BuildTheme,
  CustomBlueprint,
  MaterialId,
  PlacedBuild,
} from '../types';
import {
  areBuildsConnected,
  BUILD_THEME_ORDER,
  computePieceMaxHp,
  getBuildThemeTier,
  isDuplicateBuild,
} from './buildingEngine';

/**
 * Deterministic Custom Blueprint Capture, Library, Share-Code & Ghost Stamp Engine
 * (Phase 3, Pass 25). Zero React dependency.
 */

export const MAX_CUSTOM_BLUEPRINTS = 16;
export const MAX_BLUEPRINT_PIECES = 40;
export const BLUEPRINT_CODE_PREFIX = 'RBP1:';

const PIECE_DEF_MAP = new Map<BuildPieceType, BuildPieceDef>(
  BUILD_PIECES.map((p) => [p.id, p]),
);
const VALID_THEME_SET = new Set<string>(BUILD_THEME_ORDER);
const VALID_PIECE_SET = new Set<string>(BUILD_PIECES.map((p) => p.id));
const STANDALONE_SUPPORT_TYPES = new Set<BuildPieceType>([
  'turret',
  'cryo_turret',
  'shield_gen',
  'healing_beacon',
  'laser_tripwire',
  'solar_panel',
  'rift_generator',
  'power_relay',
  'teleporter',
  'workbench',
  'campfire',
  'blast_furnace',
  'anvil_reforger',
  'brewing_lab',
  'arcane_table',
  'loom_tailor',
  'electronics_bench',
  'loot_crate_storage',
  'zip_anchor',
]);

function addCostTo(
  target: Partial<Record<MaterialId, number>>,
  src: Partial<Record<MaterialId, number>>,
): void {
  for (const [mat, qty] of Object.entries(src)) {
    if (qty && qty > 0) {
      target[mat as MaterialId] = (target[mat as MaterialId] ?? 0) + qty;
    }
  }
}

/** Aggregate base piece material costs + any higher-tier theme upgrade costs. */
export function computeBlueprintCost(
  pieces: readonly BlueprintPiece[],
): Partial<Record<MaterialId, number>> {
  const total: Partial<Record<MaterialId, number>> = {};
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const def = PIECE_DEF_MAP.get(p.type);
    if (def) addCostTo(total, def.cost);
    const tierDef = getBuildThemeTier(p.theme);
    if (tierDef.tier > 1) {
      addCostTo(total, tierDef.upgradeCost);
    }
  }
  return total;
}

/** Compute bounding footprint `[widthX, depthZ]` in meters for a list of blueprint pieces. */
export function computeBlueprintFootprint(
  pieces: readonly BlueprintPiece[],
): [number, number] {
  if (pieces.length === 0) return [0, 0];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const def = PIECE_DEF_MAP.get(p.type);
    const rot90 = Math.abs(Math.sin(p.rotY)) > 0.7;
    const hw = ((rot90 ? def?.size[2] : def?.size[0]) ?? 2) * 0.5;
    const hd = ((rot90 ? def?.size[0] : def?.size[2]) ?? 2) * 0.5;
    if (p.dx - hw < minX) minX = p.dx - hw;
    if (p.dx + hw > maxX) maxX = p.dx + hw;
    if (p.dz - hd < minZ) minZ = p.dz - hd;
    if (p.dz + hd > maxZ) maxZ = p.dz + hd;
  }
  const w = Math.max(1, Math.round(maxX - minX));
  const d = Math.max(1, Math.round(maxZ - minZ));
  return [w, d];
}

function makeStarterBlueprint(
  id: string,
  name: string,
  pieces: BlueprintPiece[],
  subCategory: 'outpost' | 'vehicle' | 'aerial' = 'outpost',
): CustomBlueprint {
  return {
    id,
    name,
    category: 'starter',
    subCategory,
    createdAt: 0,
    pieces,
    totalCost: computeBlueprintCost(pieces),
    footprint: computeBlueprintFootprint(pieces),
    pieceCount: pieces.length,
  };
}

/** 3 Built-In Starter Blueprints complementing existing OUTPOST_PREFABS. */
export const STARTER_BLUEPRINTS: readonly CustomBlueprint[] = Object.freeze([
  // 1. Powered Extraction Bunker (Foundations + Half Walls + Blast Door + Solar Panel + Auto-Turret + Shield Gen)
  makeStarterBlueprint('bp_starter_bunker', 'Powered Extraction Bunker', [
    { type: 'foundation', theme: 'Concrete', dx: -2, dy: 0, dz: 0, rotY: 0 },
    { type: 'foundation', theme: 'Concrete', dx: 2, dy: 0, dz: 0, rotY: 0 },
    { type: 'half_wall', theme: 'Concrete', dx: -2, dy: 0.5, dz: -2, rotY: 0 },
    { type: 'half_wall', theme: 'Concrete', dx: 2, dy: 0.5, dz: -2, rotY: 0 },
    { type: 'blast_door', theme: 'Concrete', dx: 0, dy: 0.5, dz: 2, rotY: 0, doorOpen: false },
    { type: 'solar_panel', theme: 'Neon', dx: -2.8, dy: 0.5, dz: 0.6, rotY: 0 },
    { type: 'turret', theme: 'Concrete', dx: 2.6, dy: 0.5, dz: -0.6, rotY: 0 },
    { type: 'shield_gen', theme: 'Neon', dx: 0, dy: 0.5, dz: -0.4, rotY: 0 },
  ]),
  // 2. Cryo-Killbox Outpost (Walls + Catwalk + Ladder + Rift Generator + Cryo-Pulse Turret + Laser Tripwire)
  makeStarterBlueprint('bp_starter_cryo_killbox', 'Cryo-Killbox Outpost', [
    { type: 'foundation', theme: 'Neon', dx: -2, dy: 0, dz: 0, rotY: 0 },
    { type: 'foundation', theme: 'Neon', dx: 2, dy: 0, dz: 0, rotY: 0 },
    { type: 'wall', theme: 'Obsidian', dx: -4, dy: 0.5, dz: 0, rotY: Math.PI / 2 },
    { type: 'wall', theme: 'Obsidian', dx: 4, dy: 0.5, dz: 0, rotY: Math.PI / 2 },
    { type: 'catwalk', theme: 'Neon', dx: 0, dy: 3.4, dz: 0, rotY: 0 },
    { type: 'ladder', theme: 'Neon', dx: -2.2, dy: 0.5, dz: 1.8, rotY: 0 },
    { type: 'rift_generator', theme: 'Obsidian', dx: -2, dy: 0.5, dz: -0.4, rotY: 0 },
    { type: 'cryo_turret', theme: 'Crystal', dx: 0, dy: 3.75, dz: -0.2, rotY: 0 },
    { type: 'laser_tripwire', theme: 'Neon', dx: 0, dy: 0.5, dz: -2.0, rotY: 0 },
  ]),
  // 3. Zipline Sniper Tower (Foundations + Pillars + Stairs + Glass Dome + Zip Anchor)
  makeStarterBlueprint('bp_starter_zipline_tower', 'Zipline Sniper Tower', [
    { type: 'foundation', theme: 'Clockwork', dx: 0, dy: 0, dz: 0, rotY: 0 },
    { type: 'pillar', theme: 'Clockwork', dx: -1.85, dy: 0.5, dz: -1.85, rotY: 0 },
    { type: 'pillar', theme: 'Clockwork', dx: 1.85, dy: 0.5, dz: -1.85, rotY: 0 },
    { type: 'pillar', theme: 'Clockwork', dx: -1.85, dy: 0.5, dz: 1.85, rotY: 0 },
    { type: 'pillar', theme: 'Clockwork', dx: 1.85, dy: 0.5, dz: 1.85, rotY: 0 },
    { type: 'stairs', theme: 'Clockwork', dx: 0, dy: 0.5, dz: 4, rotY: Math.PI },
    { type: 'roof', theme: 'Clockwork', dx: 0, dy: 3.7, dz: 0, rotY: 0 },
    { type: 'glass_dome', theme: 'Crystal', dx: 0, dy: 4.1, dz: 0, rotY: 0 },
    { type: 'zip_anchor', theme: 'Neon', dx: 1.4, dy: 4.1, dz: 1.4, rotY: 0 },
  ]),
  // === 3 Wheeled Vehicle Starter Blueprints (Phase 3 Pass 27) ===
  // 4. Rift Scout Buggy (Dynamic Chassis + 4 Power Wheels + Driver Seat + Rift Battery + Rocket Thruster)
  makeStarterBlueprint(
    'bp_veh_scout_buggy',
    'Rift Scout Buggy',
    [
      { type: 'dynamic_chassis', theme: 'Neon', dx: 0, dy: 0, dz: 0, rotY: 0 },
      { type: 'power_wheel', theme: 'Neon', dx: -1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Neon', dx: 1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Neon', dx: -1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Neon', dx: 1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'driver_seat', theme: 'Neon', dx: 0, dy: 0.45, dz: -0.5, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 0, dy: 0.45, dz: 0.95, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Neon', dx: 0, dy: 0.45, dz: 2.2, rotY: 0 },
    ],
    'vehicle',
  ),
  // 5. Armored Ram Rig (Dynamic Chassis + 4 Wheels + Seat + Battery + 2 Thrusters + Ram Bumper + Shield Gen)
  makeStarterBlueprint(
    'bp_veh_armored_ram',
    'Armored Ram Rig',
    [
      { type: 'dynamic_chassis', theme: 'Concrete', dx: 0, dy: 0, dz: 0, rotY: 0 },
      { type: 'power_wheel', theme: 'Concrete', dx: -1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Concrete', dx: 1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Concrete', dx: -1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Concrete', dx: 1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'ram_bumper', theme: 'Concrete', dx: 0, dy: 0.1, dz: -2.55, rotY: 0 },
      { type: 'driver_seat', theme: 'Concrete', dx: 0, dy: 0.45, dz: -0.55, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: -0.9, dy: 0.45, dz: 0.9, rotY: 0 },
      { type: 'shield_gen', theme: 'Neon', dx: 0.85, dy: 0.45, dz: 0.9, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: -0.95, dy: 0.45, dz: 2.2, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: 0.95, dy: 0.45, dz: 2.2, rotY: 0 },
    ],
    'vehicle',
  ),
  // 6. Mobile Extraction Hauler (2× Chassis + 6 Wheels + Seat + 2 Batteries + Cargo Pod + Workbench + Turret + Solar Panel)
  makeStarterBlueprint(
    'bp_veh_mobile_hauler',
    'Mobile Extraction Hauler',
    [
      { type: 'dynamic_chassis', theme: 'Clockwork', dx: 0, dy: 0, dz: -2.2, rotY: 0 },
      { type: 'dynamic_chassis', theme: 'Clockwork', dx: 0, dy: 0, dz: 2.2, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: -1.85, dy: 0, dz: -3.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: 1.85, dy: 0, dz: -3.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: -1.85, dy: 0, dz: 0, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: 1.85, dy: 0, dz: 0, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: -1.85, dy: 0, dz: 3.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: 1.85, dy: 0, dz: 3.4, rotY: 0 },
      { type: 'driver_seat', theme: 'Clockwork', dx: 0, dy: 0.45, dz: -3.2, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: -0.95, dy: 0.45, dz: -1.5, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 0.95, dy: 0.45, dz: -1.5, rotY: 0 },
      { type: 'turret', theme: 'Concrete', dx: 0, dy: 0.45, dz: -0.4, rotY: 0 },
      { type: 'cargo_pod', theme: 'Clockwork', dx: 0, dy: 0.45, dz: 1.35, rotY: 0 },
      { type: 'solar_panel', theme: 'Neon', dx: 0, dy: 1.75, dz: 1.35, rotY: 0 },
      { type: 'workbench', theme: 'Timber', dx: 0, dy: 0.45, dz: 3.45, rotY: 0 },
    ],
    'vehicle',
  ),
  // === 2 Aerial Contraption Starter Blueprints (Phase 3 Pass 28) ===
  // 7. Rift Sky-Skiff (Chassis + Seat + Battery + 2 Lift Balloons + 2 Thrusters + 2 Aero Glider Wings)
  makeStarterBlueprint(
    'bp_air_sky_skiff',
    'Rift Sky-Skiff',
    [
      { type: 'dynamic_chassis', theme: 'Neon', dx: 0, dy: 0, dz: 0, rotY: 0 },
      { type: 'driver_seat', theme: 'Neon', dx: 0, dy: 0.45, dz: -0.65, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 0, dy: 0.45, dz: 0.95, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: -1.35, dy: 0.45, dz: -0.1, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: 1.35, dy: 0.45, dz: -0.1, rotY: 0 },
      { type: 'glider_wing', theme: 'Neon', dx: -3.15, dy: 0.3, dz: 0.1, rotY: Math.PI },
      { type: 'glider_wing', theme: 'Neon', dx: 3.15, dy: 0.3, dz: 0.1, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: -0.95, dy: 0.45, dz: 2.2, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: 0.95, dy: 0.45, dz: 2.2, rotY: 0 },
    ],
    'aerial',
  ),
  // 8. Citadel Sky-Barge (2× Chassis + Seat + 2 Batteries + 4 Lift Balloons + 2 Thrusters + Cargo Pod + Turret + Solar Panel)
  makeStarterBlueprint(
    'bp_air_sky_barge',
    'Citadel Sky-Barge',
    [
      { type: 'dynamic_chassis', theme: 'Clockwork', dx: 0, dy: 0, dz: -2.2, rotY: 0 },
      { type: 'dynamic_chassis', theme: 'Clockwork', dx: 0, dy: 0, dz: 2.2, rotY: 0 },
      { type: 'driver_seat', theme: 'Clockwork', dx: 0, dy: 0.45, dz: -3.2, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: -0.95, dy: 0.45, dz: -1.45, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 0.95, dy: 0.45, dz: -1.45, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: -1.5, dy: 0.45, dz: -2.4, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: 1.5, dy: 0.45, dz: -2.4, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: -1.5, dy: 0.45, dz: 2.2, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: 1.5, dy: 0.45, dz: 2.2, rotY: 0 },
      { type: 'turret', theme: 'Concrete', dx: 0, dy: 0.45, dz: -0.35, rotY: 0 },
      { type: 'cargo_pod', theme: 'Clockwork', dx: 0, dy: 0.45, dz: 1.65, rotY: 0 },
      { type: 'solar_panel', theme: 'Neon', dx: 0, dy: 1.75, dz: 1.65, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: -0.95, dy: 0.45, dz: 4.4, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: 0.95, dy: 0.45, dz: 4.4, rotY: 0 },
    ],
    'aerial',
  ),
  // === 2 Specialist Rig Blueprints (Phase 3 Pass 29) ===
  // 9. Bore-Cat Mining Rig (Chassis + 4 Wheels + Seat + 2 Batteries + Rotary Mining Drill + Cargo Pod + Solar Panel)
  makeStarterBlueprint(
    'bp_veh_borecat_miner',
    'Bore-Cat Mining Rig',
    [
      { type: 'dynamic_chassis', theme: 'Clockwork', dx: 0, dy: 0, dz: 0, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: -1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: 1.85, dy: 0, dz: -1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: -1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'power_wheel', theme: 'Clockwork', dx: 1.85, dy: 0, dz: 1.4, rotY: 0 },
      { type: 'mining_drill', theme: 'Clockwork', dx: 0, dy: 0.05, dz: -2.95, rotY: 0 },
      { type: 'driver_seat', theme: 'Clockwork', dx: 0, dy: 0.45, dz: -0.65, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: -1.05, dy: 0.45, dz: -0.65, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 1.05, dy: 0.45, dz: -0.65, rotY: 0 },
      { type: 'cargo_pod', theme: 'Clockwork', dx: 0, dy: 0.45, dz: 1.25, rotY: 0 },
      { type: 'solar_panel', theme: 'Neon', dx: 0, dy: 1.75, dz: 1.25, rotY: 0 },
    ],
    'vehicle',
  ),
  // 10. Vanguard Sky-Gunship (Chassis + Seat + 2 Batteries + 2 Balloons + 2 Thrusters + 2 Wings + 2 Mounted Pulse Cannons)
  makeStarterBlueprint(
    'bp_air_vanguard_gunship',
    'Vanguard Sky-Gunship',
    [
      { type: 'dynamic_chassis', theme: 'Obsidian', dx: 0, dy: 0, dz: 0, rotY: 0 },
      { type: 'driver_seat', theme: 'Obsidian', dx: 0, dy: 0.45, dz: -0.65, rotY: 0 },
      { type: 'vehicle_turret', theme: 'Neon', dx: -0.85, dy: 0.45, dz: -1.65, rotY: 0 },
      { type: 'vehicle_turret', theme: 'Neon', dx: 0.85, dy: 0.45, dz: -1.65, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: -0.95, dy: 0.45, dz: 0.95, rotY: 0 },
      { type: 'rift_battery', theme: 'Neon', dx: 0.95, dy: 0.45, dz: 0.95, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: -1.35, dy: 0.45, dz: -0.1, rotY: 0 },
      { type: 'lift_balloon', theme: 'Crystal', dx: 1.35, dy: 0.45, dz: -0.1, rotY: 0 },
      { type: 'glider_wing', theme: 'Obsidian', dx: -3.15, dy: 0.3, dz: 0.1, rotY: Math.PI },
      { type: 'glider_wing', theme: 'Obsidian', dx: 3.15, dy: 0.3, dz: 0.1, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: -0.95, dy: 0.45, dz: 2.2, rotY: 0 },
      { type: 'rocket_thruster', theme: 'Clockwork', dx: 0.95, dy: 0.45, dz: 2.2, rotY: 0 },
    ],
    'aerial',
  ),
]);

/** Collect connected placed builds via BFS (`areBuildsConnected` + 6m standalone platform fallback). */
export function collectConnectedCluster(
  builds: readonly PlacedBuild[],
  seedBuildId: string,
  maxPieces = MAX_BLUEPRINT_PIECES,
): PlacedBuild[] {
  const seed = builds.find((b) => b.id === seedBuildId);
  if (!seed) return [];

  const limit = Math.max(1, Math.min(MAX_BLUEPRINT_PIECES, Math.floor(maxPieces)));
  const visited = new Set<string>([seed.id]);
  const queue: PlacedBuild[] = [seed];
  const cluster: PlacedBuild[] = [];

  let head = 0;
  while (head < queue.length && cluster.length < limit) {
    const cur = queue[head++];
    cluster.push(cur);

    for (let i = 0; i < builds.length; i++) {
      const cand = builds[i];
      if (visited.has(cand.id)) continue;
      if (queue.length + cluster.length > limit * 2) break;

      const connected = areBuildsConnected(cur, cand);
      let platformNearby = false;
      if (!connected && (STANDALONE_SUPPORT_TYPES.has(cand.type) || STANDALONE_SUPPORT_TYPES.has(cur.type))) {
        const horizDist = Math.hypot(cand.x - cur.x, cand.z - cur.z);
        const vertDist = Math.abs(cand.y - cur.y);
        if (horizDist <= 6.0 && vertDist <= 2.6) {
          platformNearby = true;
        }
      }

      if (connected || platformNearby) {
        visited.add(cand.id);
        queue.push(cand);
      }
    }
  }

  return cluster;
}

/**
 * Capture a connected player structure into a normalized, portable `CustomBlueprint`.
 * All offsets are normalized relative to bottom-center (`minY = 0`).
 */
export function captureConnectedBlueprint(
  builds: readonly PlacedBuild[],
  seedBuildId: string,
  name: string,
  maxPieces = MAX_BLUEPRINT_PIECES,
): CustomBlueprint | null {
  const cluster = collectConnectedCluster(builds, seedBuildId, maxPieces);
  if (cluster.length === 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < cluster.length; i++) {
    const b = cluster[i];
    if (b.x < minX) minX = b.x;
    if (b.x > maxX) maxX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.z < minZ) minZ = b.z;
    if (b.z > maxZ) maxZ = b.z;
  }

  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;
  // Snap centroid cleanly to 0.5m increments for crisp grid alignment when stamping.
  const cx = Math.round(centerX * 2) * 0.5;
  const cz = Math.round(centerZ * 2) * 0.5;

  const pieces: BlueprintPiece[] = cluster.map((b) => ({
    type: b.type,
    theme: b.theme,
    dx: Number((b.x - cx).toFixed(2)),
    dy: Number(Math.max(0, b.y - minY).toFixed(2)),
    dz: Number((b.z - cz).toFixed(2)),
    rotY: Number((b.rotY || 0).toFixed(4)),
    ...(b.type === 'blast_door' ? { doorOpen: Boolean(b.doorOpen) } : {}),
  }));

  const safeName = (name.trim() || 'Custom Outpost').slice(0, 32);
  return {
    id: `bp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: safeName,
    category: 'custom',
    createdAt: Date.now(),
    pieces,
    totalCost: computeBlueprintCost(pieces),
    footprint: computeBlueprintFootprint(pieces),
    pieceCount: pieces.length,
  };
}

export interface TransformedBlueprintPiece extends BlueprintPiece {
  x: number;
  y: number;
  z: number;
  finalRotY: number;
}

/**
 * Rotate all blueprint `(dx, dz)` offsets and `rotY` angles around +Y by `yawRotY`
 * (right-handed Three.js Y-up rotation) and translate to `(originX, originY, originZ)`.
 */
export function transformBlueprintPieces(
  bp: CustomBlueprint,
  originX: number,
  originY: number,
  originZ: number,
  yawRotY: number,
): TransformedBlueprintPiece[] {
  const c = Math.cos(yawRotY);
  const s = Math.sin(yawRotY);
  const out: TransformedBlueprintPiece[] = [];
  for (let i = 0; i < bp.pieces.length; i++) {
    const p = bp.pieces[i];
    const rx = p.dx * c + p.dz * s;
    const rz = -p.dx * s + p.dz * c;
    out.push({
      ...p,
      x: Number((originX + rx).toFixed(2)),
      y: Number((originY + p.dy).toFixed(2)),
      z: Number((originZ + rz).toFixed(2)),
      finalRotY: p.rotY + yawRotY,
    });
  }
  return out;
}

export interface BlueprintStampValidation {
  canPlace: boolean;
  reason: string | null;
  missingMaterials: Partial<Record<MaterialId, number>>;
  overlapCount: number;
  totalCost: Partial<Record<MaterialId, number>>;
}

/** Validate duplicate overlaps & material affordability before stamping a blueprint. */
export function validateBlueprintStamp(
  transformed: readonly TransformedBlueprintPiece[],
  existingBuilds: readonly PlacedBuild[],
  inventory: Partial<Record<MaterialId, number>>,
  isHub: boolean,
): BlueprintStampValidation {
  let overlapCount = 0;
  for (let i = 0; i < transformed.length; i++) {
    const t = transformed[i];
    if (isDuplicateBuild(existingBuilds, t.type, t.x, t.y, t.z, t.finalRotY)) {
      overlapCount += 1;
    }
  }

  const totalCost = computeBlueprintCost(transformed);
  const missingMaterials: Partial<Record<MaterialId, number>> = {};
  if (!isHub) {
    for (const [mat, need] of Object.entries(totalCost)) {
      const qty = need ?? 0;
      const have = inventory[mat as MaterialId] ?? 0;
      if (have < qty) {
        missingMaterials[mat as MaterialId] = qty - have;
      }
    }
  }

  const missingKeys = Object.keys(missingMaterials);
  if (transformed.length === 0) {
    return { canPlace: false, reason: 'Empty blueprint', missingMaterials, overlapCount, totalCost };
  }
  if (overlapCount > 0) {
    return {
      canPlace: false,
      reason: `Blocked by ${overlapCount} overlapping piece${overlapCount === 1 ? '' : 's'}`,
      missingMaterials,
      overlapCount,
      totalCost,
    };
  }
  if (missingKeys.length > 0) {
    const first = missingKeys[0] as MaterialId;
    return {
      canPlace: false,
      reason: `Need ${missingMaterials[first]} ${first}${missingKeys.length > 1 ? ` +${missingKeys.length - 1} more` : ''}`,
      missingMaterials,
      overlapCount,
      totalCost,
    };
  }

  return { canPlace: true, reason: null, missingMaterials: {}, overlapCount: 0, totalCost };
}

export interface BlueprintStampResult {
  ok: boolean;
  reason: string | null;
  placed: PlacedBuild[];
  nextInventory: Partial<Record<MaterialId, number>>;
  costPaid: Partial<Record<MaterialId, number>>;
  overlapCount: number;
}

/** Pure blueprint stamp executor: validates, deducts materials, and creates full-HP PlacedBuilds. */
export function stampBlueprint(
  bp: CustomBlueprint,
  origin: { x: number; y: number; z: number },
  yawRotY: number,
  existingBuilds: readonly PlacedBuild[],
  inventory: Partial<Record<MaterialId, number>>,
  isHub: boolean,
  nextIdFn: () => string,
): BlueprintStampResult {
  const transformed = transformBlueprintPieces(bp, origin.x, origin.y, origin.z, yawRotY);
  const validation = validateBlueprintStamp(transformed, existingBuilds, inventory, isHub);
  if (!validation.canPlace) {
    return {
      ok: false,
      reason: validation.reason,
      placed: [],
      nextInventory: { ...inventory },
      costPaid: {},
      overlapCount: validation.overlapCount,
    };
  }

  const nextInventory: Partial<Record<MaterialId, number>> = { ...inventory };
  const costPaid: Partial<Record<MaterialId, number>> = isHub ? {} : { ...validation.totalCost };
  if (!isHub) {
    for (const [mat, need] of Object.entries(costPaid)) {
      if (need && need > 0) {
        nextInventory[mat as MaterialId] = Math.max(0, (nextInventory[mat as MaterialId] ?? 0) - need);
      }
    }
  }

  const placed: PlacedBuild[] = transformed.map((t) => {
    const maxHp = computePieceMaxHp(t.type, t.theme);
    return {
      id: nextIdFn(),
      type: t.type,
      theme: t.theme,
      x: t.x,
      y: t.y,
      z: t.z,
      rotY: t.finalRotY,
      hp: maxHp,
      maxHp,
      ...(t.type === 'blast_door' ? { doorOpen: Boolean(t.doorOpen) } : {}),
    };
  });

  return { ok: true, reason: null, placed, nextInventory, costPaid, overlapCount: 0 };
}

function encodeBase64Utf8(input: string): string {
  try {
    if (typeof btoa === 'function') {
      return btoa(unescape(encodeURIComponent(input)));
    }
  } catch {
    // Fallback below
  }
  return encodeURIComponent(input);
}

function decodeBase64Utf8(input: string): string | null {
  try {
    if (typeof atob === 'function') {
      return decodeURIComponent(escape(atob(input)));
    }
    return decodeURIComponent(input);
  } catch {
    return null;
  }
}

/** Encode a blueprint into a compact, validated share string (`RBP1:...`). */
export function serializeBlueprintCode(bp: CustomBlueprint): string {
  const payload = {
    v: 1,
    n: bp.name.slice(0, 32),
    p: bp.pieces.slice(0, MAX_BLUEPRINT_PIECES).map((pc) => [
      pc.type,
      pc.theme,
      Number(pc.dx.toFixed(2)),
      Number(pc.dy.toFixed(2)),
      Number(pc.dz.toFixed(2)),
      Number((pc.rotY || 0).toFixed(4)),
      pc.doorOpen ? 1 : 0,
    ]),
  };
  return `${BLUEPRINT_CODE_PREFIX}${encodeBase64Utf8(JSON.stringify(payload))}`;
}

/** Strictly parse and validate a shared blueprint code string. Returns `{ ok, blueprint, error }`. */
export function parseBlueprintCode(code: string): {
  ok: boolean;
  blueprint?: CustomBlueprint;
  error?: string;
} {
  if (typeof code !== 'string') {
    return { ok: false, error: 'Blueprint code must be text.' };
  }
  const trimmed = code.trim();
  if (!trimmed.startsWith(BLUEPRINT_CODE_PREFIX)) {
    return { ok: false, error: 'Invalid code format (expected RBP1: prefix).' };
  }
  const body = trimmed.slice(BLUEPRINT_CODE_PREFIX.length);
  if (!body || body.length > 24000) {
    return { ok: false, error: 'Blueprint code is empty or too large.' };
  }
  const decoded = decodeBase64Utf8(body);
  if (!decoded) {
    return { ok: false, error: 'Could not decode Base64 blueprint data.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return { ok: false, error: 'Malformed JSON inside blueprint code.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid blueprint payload structure.' };
  }
  const obj = parsed as { v?: unknown; n?: unknown; p?: unknown };
  if (obj.v !== 1 || !Array.isArray(obj.p) || obj.p.length === 0) {
    return { ok: false, error: 'Unsupported version or empty piece list.' };
  }
  if (obj.p.length > MAX_BLUEPRINT_PIECES) {
    return { ok: false, error: `Exceeds max ${MAX_BLUEPRINT_PIECES} pieces.` };
  }

  const pieces: BlueprintPiece[] = [];
  for (let i = 0; i < obj.p.length; i++) {
    const row = obj.p[i];
    if (!Array.isArray(row) || row.length < 6) {
      return { ok: false, error: `Invalid piece record at index ${i}.` };
    }
    const [type, theme, dx, dy, dz, rotY, doorFlag] = row;
    if (typeof type !== 'string' || !VALID_PIECE_SET.has(type)) {
      return { ok: false, error: `Unknown piece type: ${String(type)}` };
    }
    if (typeof theme !== 'string' || !VALID_THEME_SET.has(theme)) {
      return { ok: false, error: `Unknown build theme: ${String(theme)}` };
    }
    if (
      typeof dx !== 'number' || !Number.isFinite(dx) || Math.abs(dx) > 120 ||
      typeof dy !== 'number' || !Number.isFinite(dy) || dy < -2 || dy > 60 ||
      typeof dz !== 'number' || !Number.isFinite(dz) || Math.abs(dz) > 120 ||
      typeof rotY !== 'number' || !Number.isFinite(rotY)
    ) {
      return { ok: false, error: `Invalid coordinates for piece ${i}.` };
    }
    pieces.push({
      type: type as BuildPieceType,
      theme: theme as BuildTheme,
      dx,
      dy: Math.max(0, dy),
      dz,
      rotY,
      ...(type === 'blast_door' ? { doorOpen: Boolean(doorFlag) } : {}),
    });
  }

  const rawName = typeof obj.n === 'string' && obj.n.trim() ? obj.n.trim() : 'Imported Outpost';
  const blueprint: CustomBlueprint = {
    id: `bp_imp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: rawName.slice(0, 32),
    category: 'custom',
    createdAt: Date.now(),
    pieces,
    totalCost: computeBlueprintCost(pieces),
    footprint: computeBlueprintFootprint(pieces),
    pieceCount: pieces.length,
  };
  return { ok: true, blueprint };
}

/** Backwards-compatible sanitizer for `save.customBlueprints` (max 16). */
export function migrateCustomBlueprints(raw: unknown): CustomBlueprint[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomBlueprint[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_CUSTOM_BLUEPRINTS; i++) {
    const item = raw[i] as Partial<CustomBlueprint> | null;
    if (!item || typeof item !== 'object' || !Array.isArray(item.pieces) || item.pieces.length === 0) {
      continue;
    }
    const cleanPieces: BlueprintPiece[] = [];
    for (let j = 0; j < item.pieces.length && cleanPieces.length < MAX_BLUEPRINT_PIECES; j++) {
      const pc = item.pieces[j] as Partial<BlueprintPiece> | null;
      if (!pc || typeof pc !== 'object') continue;
      if (typeof pc.type !== 'string' || !VALID_PIECE_SET.has(pc.type)) continue;
      if (typeof pc.theme !== 'string' || !VALID_THEME_SET.has(pc.theme)) continue;
      if (
        typeof pc.dx !== 'number' || !Number.isFinite(pc.dx) ||
        typeof pc.dy !== 'number' || !Number.isFinite(pc.dy) ||
        typeof pc.dz !== 'number' || !Number.isFinite(pc.dz) ||
        typeof pc.rotY !== 'number' || !Number.isFinite(pc.rotY)
      ) continue;
      cleanPieces.push({
        type: pc.type as BuildPieceType,
        theme: pc.theme as BuildTheme,
        dx: pc.dx,
        dy: Math.max(0, pc.dy),
        dz: pc.dz,
        rotY: pc.rotY,
        ...(pc.type === 'blast_door' ? { doorOpen: Boolean(pc.doorOpen) } : {}),
      });
    }
    if (cleanPieces.length === 0) continue;
    const safeName = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 32) : `Outpost #${out.length + 1}`;
    out.push({
      id: typeof item.id === 'string' && item.id ? item.id : `bp_mig_${i}`,
      name: safeName,
      category: 'custom',
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      pieces: cleanPieces,
      totalCost: computeBlueprintCost(cleanPieces),
      footprint: computeBlueprintFootprint(cleanPieces),
      pieceCount: cleanPieces.length,
    });
  }
  return out;
}

/** Snap an aim world point neatly onto the build grid. */
export function snapBlueprintOrigin(x: number, z: number, gridSize = BUILD_GRID): [number, number] {
  return [
    Math.round(x / gridSize) * gridSize,
    Math.round(z / gridSize) * gridSize,
  ];
}

/**
 * Deterministic sanity check (#20 in DiagnosticsOverlay F9) covering:
 *   1. BFS connected-cluster capture + 6m standalone defense fallback
 *   2. Relative bottom-center normalization (`minY = 0`)
 *   3. 90 / 180 / 270-degree Y-axis rotation math
 *   4. Total cost aggregation (base piece + higher-tier theme upgrade costs)
 *   5. Duplicate overlap & insufficient affordability rejection
 *   6. Share-code encode/decode round-trip & malformed rejection
 *   7. Legacy save migration safety (defaults to [])
 */
export function runBlueprintEngineSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. BFS cluster capture + 6m standalone platform fallback (ignores far island at x=60!)
  const builds: PlacedBuild[] = [
    { id: 'c_f1', type: 'foundation', theme: 'Timber', x: 10, y: 2, z: 10, rotY: 0, hp: 240, maxHp: 240 },
    { id: 'c_w1', type: 'wall', theme: 'Obsidian', x: 10, y: 2.5, z: 8, rotY: 0, hp: 700, maxHp: 700 },
    { id: 'c_t1', type: 'turret', theme: 'Concrete', x: 14, y: 2.5, z: 10, rotY: 0, hp: 396, maxHp: 396 }, // 4m away (standalone fallback)
    { id: 'far_x', type: 'foundation', theme: 'Timber', x: 60, y: 0, z: 10, rotY: 0, hp: 240, maxHp: 240 },
  ];
  const cap = captureConnectedBlueprint(builds, 'c_f1', 'Test Fort');
  assert(
    cap !== null &&
      cap.pieceCount === 3 &&
      Math.min(...cap.pieces.map((p) => p.dy)) === 0,
    `Capture cluster/normalization failed: ${JSON.stringify(cap)}`,
  );

  // 2. Cost aggregation includes base + higher-tier theme costs (Obsidian adds Obsidian:2 + Titanium:2; Concrete adds Stone:3 + Iron:2)
  assert(
    cap !== null &&
      cap.totalCost.Wood === 4 &&
      cap.totalCost.Stone === 6 &&
      cap.totalCost.Copper === 2 &&
      cap.totalCost.Iron === 4 &&
      cap.totalCost.Obsidian === 2 &&
      cap.totalCost.Titanium === 2,
    `Cost aggregation mismatch: ${JSON.stringify(cap?.totalCost)}`,
  );

  // 3. 90 / 180 / 270 degree rotation math
  const testBp: CustomBlueprint = {
    id: 'rot_bp',
    name: 'RotTest',
    category: 'custom',
    createdAt: 0,
    pieces: [{ type: 'wall', theme: 'Timber', dx: 0, dy: 0, dz: -4, rotY: 0 }],
    totalCost: { Wood: 2, Stone: 1 },
    footprint: [4, 1],
    pieceCount: 1,
  };
  const r90 = transformBlueprintPieces(testBp, 10, 0, 10, Math.PI / 2)[0];
  const r180 = transformBlueprintPieces(testBp, 10, 0, 10, Math.PI)[0];
  const r270 = transformBlueprintPieces(testBp, 10, 0, 10, (Math.PI * 3) / 2)[0];
  assert(
    Math.abs(r90.x - 6) < 0.05 && Math.abs(r90.z - 10) < 0.05 &&
      Math.abs(r180.x - 10) < 0.05 && Math.abs(r180.z - 14) < 0.05 &&
      Math.abs(r270.x - 14) < 0.05 && Math.abs(r270.z - 10) < 0.05,
    `Rotation math failed: r90=(${r90.x},${r90.z}) r180=(${r180.x},${r180.z}) r270=(${r270.x},${r270.z})`,
  );

  // 4. Overlap & affordability rejection + successful stamp with HP scaling
  let seq = 1;
  const stampBroke = stampBlueprint(testBp, { x: 0, y: 0, z: 0 }, 0, [], { Wood: 1, Stone: 0 }, false, () => `b_${seq++}`);
  const stampOk = stampBlueprint(testBp, { x: 0, y: 0, z: 0 }, 0, [], { Wood: 5, Stone: 5 }, false, () => `b_${seq++}`);
  const stampOverlap = stampBlueprint(testBp, { x: 0, y: 0, z: 0 }, 0, stampOk.placed, { Wood: 5, Stone: 5 }, false, () => `b_${seq++}`);
  assert(
    !stampBroke.ok &&
      stampOk.ok &&
      stampOk.placed.length === 1 &&
      stampOk.nextInventory.Wood === 3 &&
      stampOk.nextInventory.Stone === 4 &&
      !stampOverlap.ok &&
      stampOverlap.overlapCount === 1,
    `Stamp validation failed: broke=${stampBroke.ok} ok=${stampOk.ok} ov=${stampOverlap.overlapCount}`,
  );

  // 5. Share-code encode/decode round-trip + malformed code rejection
  const encoded = serializeBlueprintCode(STARTER_BLUEPRINTS[0]);
  const decoded = parseBlueprintCode(encoded);
  const bad1 = parseBlueprintCode('NOT_A_CODE');
  const bad2 = parseBlueprintCode(`${BLUEPRINT_CODE_PREFIX}%%%INVALID%%%`);
  assert(
    decoded.ok &&
      decoded.blueprint?.pieceCount === STARTER_BLUEPRINTS[0].pieceCount &&
      decoded.blueprint.name === STARTER_BLUEPRINTS[0].name &&
      !bad1.ok &&
      !bad2.ok,
    'Share-code roundtrip or malformed rejection failed',
  );

  // 6. Legacy save migration safety
  const migEmpty = migrateCustomBlueprints(undefined);
  const migFiltered = migrateCustomBlueprints([null, { name: 'Bad', pieces: [] }, decoded.blueprint]);
  assert(
    migEmpty.length === 0 && migFiltered.length === 1 && migFiltered[0].name === STARTER_BLUEPRINTS[0].name,
    'Blueprint migration safety check failed',
  );

  return { ok: errors.length === 0, errors };
}
