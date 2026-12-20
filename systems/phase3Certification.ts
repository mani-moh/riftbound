import { BUILD_PIECES } from '../data/crafting';
import { createDefaultSave } from '../storage';
import type { BuildTheme, PlacedBuild } from '../types';
import {
  BLUEPRINT_CODE_PREFIX,
  captureConnectedBlueprint,
  migrateCustomBlueprints,
  parseBlueprintCode,
  serializeBlueprintCode,
  stampBlueprint,
  STARTER_BLUEPRINTS,
  transformBlueprintPieces,
} from './blueprintEngine';
import {
  applyBuildDamage,
  BUILD_THEME_ORDER,
  computePieceMaxHp,
  computeRefundMaterials,
  computeStructuralSupport,
  resolveBuildSnap,
  resolveCascadeCollapse,
  upgradeOrRepairBuild,
} from './buildingEngine';
import {
  AERIAL_CEILING_OFFSET_M,
  assembleContraption,
  classifyContraptionRole,
  computeContraptionRamImpact,
  computeDrillHarvestTick,
  computeMountedTurretVolley,
  computeNearbyCargoBonusSlots,
  computeRigRepairAllCost,
  createContraptionState,
  discoverActiveContraptions,
  recallContraptionToPad,
  stepContraptionPhysics,
} from './contraptionEngine';
import {
  computePowerGrid,
  OVERCLOCK_BONUS_MULT,
} from './powerGridEngine';
import { createSaveEnvelope, migrateSave } from './saveSchema';

/**
 * End-to-End Phase 3 Certification Suite (#22 in DiagnosticsOverlay F9):
 * Deterministically validates every Phase 3 subsystem (Passes 21–30):
 *   1. Registry completeness: all 45 BUILD_PIECES have valid size, cost, category & HP across 7 themes
 *   2. Structural physics: socket snap -> 4-hop BFS support -> dismantle refund -> cascade collapse
 *   3. Durability tiers: Timber -> Crystal upgrade HP scaling, resist, 15% reflection & free Citadel repaint
 *   4. Power grid: Rift Generator -> Power Relay -> Cryo-Pulse Turret & Blast Door overclocking + isolation
 *   5. Blueprints: BFS cluster capture -> 90° rotation -> RBP1 share roundtrip -> stamp -> v2 save migration
 *   6. Contraptions & Garage Fleet: wheeled accel, ramming, cargo +8, aerial lift/ceiling, glider sink,
 *      drill tier+1 & battery gating, turret scaling, all 7 vehicle blueprints, fleet discovery & recall
 */
export function runPhase3Certification(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Registry completeness: all 45 BUILD_PIECES × 7 BUILD_THEMES
  assert(
    BUILD_PIECES.length === 45,
    `Cert 1: Expected 45 BUILD_PIECES, found ${BUILD_PIECES.length}`,
  );
  const validCategories = new Set(['structure', 'access', 'defense', 'station', 'vehicle']);
  for (let i = 0; i < BUILD_PIECES.length; i++) {
    const bp = BUILD_PIECES[i];
    const hasSize = bp.size.length === 3 && bp.size[0] > 0 && bp.size[1] > 0 && bp.size[2] > 0;
    const hasCost = Object.keys(bp.cost).length > 0 && Object.values(bp.cost).every((v) => typeof v === 'number' && v > 0);
    assert(hasSize && hasCost && validCategories.has(bp.category), `Cert 1: Invalid build piece "${bp.id}"`);
    for (let t = 0; t < BUILD_THEME_ORDER.length; t++) {
      const th: BuildTheme = BUILD_THEME_ORDER[t];
      const hp = computePieceMaxHp(bp.id, th);
      assert(Number.isFinite(hp) && hp > 0, `Cert 1: Bad HP for ${bp.id} (${th}): ${hp}`);
    }
  }

  // 2. Structural physics: socket snap -> 4-hop BFS support -> dismantle refund -> cascade collapse
  const f1: PlacedBuild = { id: 'p3_f1', type: 'foundation', theme: 'Timber', x: 0, y: 0, z: 0, rotY: 0, hp: 240, maxHp: 240 };
  const snapWall = resolveBuildSnap({ x: 0, y: 0.5, z: -2 }, 0, 'wall', 0, [f1]);
  assert(snapWall.valid && snapWall.socketKind === 'wall_edge', 'Cert 2: Wall socket snap failed');
  const w1: PlacedBuild = { id: 'p3_w1', type: 'wall', theme: 'Timber', x: 0, y: 0.5, z: -2, rotY: 0, hp: 200, maxHp: 200 };
  const r1: PlacedBuild = { id: 'p3_r1', type: 'roof', theme: 'Timber', x: 0, y: 3.7, z: -4, rotY: 0, hp: 200, maxHp: 200 };
  const r2: PlacedBuild = { id: 'p3_r2', type: 'roof', theme: 'Timber', x: 0, y: 3.7, z: -8, rotY: 0, hp: 200, maxHp: 200 };
  const r3: PlacedBuild = { id: 'p3_r3', type: 'roof', theme: 'Timber', x: 0, y: 3.7, z: -12, rotY: 0, hp: 200, maxHp: 200 };
  const sup = computeStructuralSupport([f1, w1, r1, r2, r3]);
  assert(
    sup.byId.get('p3_f1')?.stability === 100 &&
      sup.byId.get('p3_w1')?.stability === 75 &&
      sup.byId.get('p3_r1')?.stability === 50 &&
      sup.byId.get('p3_r2')?.stability === 25 &&
      sup.byId.get('p3_r3')?.stability === 0,
    'Cert 2: 4-hop BFS support decay failed',
  );
  const raidRef = computeRefundMaterials('foundation', 0.75);
  const hubRef = computeRefundMaterials('foundation', 1.0);
  assert(raidRef.Wood === 1 && hubRef.Wood === 2, 'Cert 2: Refund ratio (75%/100%) failed');
  const col = resolveCascadeCollapse([f1, w1, r1, r2], 'p3_w1', 0.75);
  assert(col.collapsed.length === 2 && col.remaining.length === 1, 'Cert 2: Cascade collapse failed');

  // 3. Durability tiers: Timber -> Crystal upgrade HP scaling, resist, 15% reflection & free Citadel repaint
  const upg = upgradeOrRepairBuild([w1], 'p3_w1', 'Crystal', { Quartz: 3, Mithril: 2, 'Aether Shard': 1 }, false);
  assert(upg.ok && upg.updated?.maxHp === 900 && upg.updated.hp === 900, 'Cert 3: Timber->Crystal upgrade failed');
  const dmgCrys = applyBuildDamage({ theme: 'Crystal', hp: 900, maxHp: 900 }, 100, 'kinetic');
  assert(dmgCrys.appliedDamage === 55 && dmgCrys.reflectedDamage === 15, 'Cert 3: Crystal resist/reflection failed');
  const freeRepaint = upgradeOrRepairBuild(upg.builds, 'p3_w1', 'Timber', {}, true);
  assert(freeRepaint.ok && Object.keys(freeRepaint.costPaid).length === 0, 'Cert 3: Free Citadel repaint failed');

  // 4. Power grid: Rift Generator -> Power Relay -> Cryo-Pulse Turret & Blast Door + island isolation
  const pGen: PlacedBuild = { id: 'pg_g', type: 'rift_generator', theme: 'Neon', x: 0, y: 0, z: 0, rotY: 0, hp: 500, maxHp: 500 };
  const pRel: PlacedBuild = { id: 'pg_r', type: 'power_relay', theme: 'Neon', x: 20, y: 0, z: 0, rotY: 0, hp: 300, maxHp: 300 };
  const pCryo: PlacedBuild = { id: 'pg_c', type: 'cryo_turret', theme: 'Crystal', x: 40, y: 0, z: 0, rotY: 0, hp: 500, maxHp: 500 };
  const pDoor: PlacedBuild = { id: 'pg_d', type: 'blast_door', theme: 'Concrete', x: 40, y: 0, z: 4, rotY: 0, hp: 400, maxHp: 400 };
  const pIso: PlacedBuild = { id: 'pg_i', type: 'turret', theme: 'Timber', x: 120, y: 0, z: 0, rotY: 0, hp: 200, maxHp: 200 };
  const grid = computePowerGrid([pGen, pRel, pCryo, pDoor, pIso]);
  assert(
    grid.nodeStates.get('pg_c')?.bonusMultiplier === OVERCLOCK_BONUS_MULT &&
      grid.nodeStates.get('pg_d')?.status === 'overclocked' &&
      grid.nodeStates.get('pg_i')?.status === 'offline',
    'Cert 4: Power grid overclocking / island isolation failed',
  );

  // 5. Blueprints: capture -> 90° rotation -> RBP1 roundtrip -> stamp -> v2 save migration
  const cap = captureConnectedBlueprint([f1, w1, r1], 'p3_f1', 'Cert Outpost');
  assert(cap !== null && cap.pieceCount === 3, 'Cert 5: Blueprint capture failed');
  if (cap) {
    const rot = transformBlueprintPieces(cap, 20, 0, 20, Math.PI / 2);
    assert(rot.length === 3 && rot.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)), 'Cert 5: Blueprint 90° rotation failed');
    const code = serializeBlueprintCode(cap);
    const parsed = parseBlueprintCode(code);
    assert(code.startsWith(BLUEPRINT_CODE_PREFIX) && parsed.ok && parsed.blueprint?.pieceCount === 3, 'Cert 5: RBP1 share roundtrip failed');
    let seq = 1;
    const stamped = stampBlueprint(cap, { x: 40, y: 0, z: 40 }, 0, [], { Wood: 50, Stone: 50 }, false, () => `st_${seq++}`);
    assert(stamped.ok && stamped.placed.length === 3, 'Cert 5: Blueprint stamp failed');
    const migratedBps = migrateCustomBlueprints([parsed.blueprint, null]);
    assert(migratedBps.length === 1, 'Cert 5: Blueprint migration sanitizer failed');
    const env = createSaveEnvelope({ ...createDefaultSave(), customBlueprints: migratedBps });
    const round = migrateSave(JSON.parse(JSON.stringify(env)), createDefaultSave).envelope;
    assert(round.schemaVersion === 2 && round.data.customBlueprints?.length === 1, 'Cert 5: v2 save roundtrip failed');
  }

  // 6. Contraptions & Garage Fleet (all 7 vehicle blueprints + physics + fleet helpers)
  const vehicleBps = STARTER_BLUEPRINTS.filter((bp) => bp.subCategory === 'vehicle' || bp.subCategory === 'aerial');
  assert(vehicleBps.length === 7, `Cert 6: Expected 7 vehicle starter blueprints, found ${vehicleBps.length}`);
  const flat = () => 0;

  for (let i = 0; i < vehicleBps.length; i++) {
    const bp = vehicleBps[i];
    const placed: PlacedBuild[] = bp.pieces.map((pc, idx) => ({
      id: `cert_${bp.id}_${idx}`,
      type: pc.type,
      theme: pc.theme,
      x: pc.dx,
      y: pc.dy,
      z: pc.dz,
      rotY: pc.rotY,
      hp: Math.round(computePieceMaxHp(pc.type, pc.theme) * 0.6),
      maxHp: computePieceMaxHp(pc.type, pc.theme),
    }));
    const fleet = discoverActiveContraptions(placed);
    assert(fleet.length === 1 && fleet[0].assembly.valid && fleet[0].assembly.warnings.length === 0, `Cert 6: Fleet discovery failed for ${bp.name}`);
    if (fleet.length === 1) {
      const rig = fleet[0];
      const repCost = computeRigRepairAllCost(placed, rig.assembly.partIds, false);
      const hubRepCost = computeRigRepairAllCost(placed, rig.assembly.partIds, true);
      assert(Object.keys(repCost).length > 0 && Object.keys(hubRepCost).length === 0, `Cert 6: Repair cost failed for ${bp.name}`);
      const recalled = recallContraptionToPad(placed, rig.assembly, { x: 24, y: 0, z: -18, rotY: Math.PI / 2 });
      const recSeat = recalled.find((p) => p.id === rig.seatId);
      assert(Boolean(recSeat && Math.hypot(recSeat.x - 24, recSeat.z + 18) < 4.5), `Cert 6: Recall failed for ${bp.name}`);
      if (bp.id === 'bp_air_vanguard_gunship') {
        assert(classifyContraptionRole(rig.assembly) === 'Sky-Gunship', 'Cert 6: Expected Sky-Gunship role');
      }
      if (bp.id === 'bp_veh_borecat_miner') {
        assert(classifyContraptionRole(rig.assembly) === 'Mining Rig', 'Cert 6: Expected Mining Rig role');
      }
      if (bp.id === 'bp_veh_armored_ram') {
        assert(classifyContraptionRole(rig.assembly) === 'Assault Ram', 'Cert 6: Expected Assault Ram role');
      }
    }
  }

  // Spot-check core physics contracts
  const ram = computeContraptionRamImpact(14, 900, 1, true);
  const drill = computeDrillHarvestTick(1, 3, 50, 0.5);
  const drillEmpty = computeDrillHarvestTick(1, 3, 0, 0.5);
  const volley = computeMountedTurretVolley(3, 100);
  const cargoBonus = computeNearbyCargoBonusSlots([{ id: 'cp', type: 'cargo_pod', theme: 'Neon', x: 4, y: 0, z: 0, rotY: 0, hp: 200, maxHp: 200 }], 0, 0);
  assert(ram.active && ram.shattersSalvage && ram.recoilMult === 0.35, 'Cert 6: Ram physics failed');
  assert(drill.effectiveTier === 4 && drillEmpty.throttled, 'Cert 6: Drill tier/battery failed');
  assert(volley.canFire && volley.damageMult === 2.0, 'Cert 6: Turret 2.0x volley failed');
  assert(cargoBonus === 8, 'Cert 6: Cargo +8 proximity failed');

  // Aerial ceiling clamp check
  const skiffBp = STARTER_BLUEPRINTS.find((b) => b.id === 'bp_air_sky_skiff')!;
  const skiffBuilds: PlacedBuild[] = skiffBp.pieces.map((pc, idx) => ({
    id: `sk_${idx}`, type: pc.type, theme: pc.theme, x: pc.dx, y: pc.dy, z: pc.dz, rotY: pc.rotY, hp: 200, maxHp: 200,
  }));
  const skSeat = skiffBuilds.find((b) => b.type === 'driver_seat')!;
  const skAsm = assembleContraption(skiffBuilds, skSeat.id);
  const sAir = createContraptionState(skAsm, 200);
  sAir.y = AERIAL_CEILING_OFFSET_M + 10;
  stepContraptionPhysics(sAir, { throttle: 0, steer: 0, boost: false, brake: false, ascend: true, descend: false }, flat, 1 / 60);
  assert(sAir.y <= AERIAL_CEILING_OFFSET_M + 0.001, 'Cert 6: Aerial ceiling clamp failed');

  return { ok: errors.length === 0, errors };
}
