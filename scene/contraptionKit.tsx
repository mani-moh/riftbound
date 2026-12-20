import { useFrame } from '@react-three/fiber';
import React, { useRef } from 'react';
import * as THREE from 'three';
import { BUILD_THEMES } from '../constants';
import { createBrushedGunmetalPBR, getBuildThemePBR } from '../procedural';
import type { ContraptionAssembly, ContraptionLocalPart, ContraptionState } from '../systems/contraptionEngine';
import type { BuildPieceType, BuildTheme } from '../types';
import {
  COMMON_PROFILES,
  createBeveledExtrude,
  createCableTube,
  createChamferPlate,
  getCachedLathe,
  getCachedRoundedBox,
  makePhysicalGlassMat,
  makePhysicalPBRMat,
} from './assetKit';

/**
 * SCULPTED PBR DYNAMIC CONTRAPTION KIT (`scene/contraptionKit.tsx`, Phase 3 Pass 26)
 * Strictly authored with `scene/assetKit.ts` (beveled extrusions, rounded housings,
 * lathed wheel hubs & thruster bells, curved roll-cage tubes, paired PBR maps + IBL —
 * ZERO raw sharp BoxGeometry hero silhouettes!).
 *   dynamic_chassis | power_wheel | rocket_thruster | driver_seat | rift_battery
 */

export const CONTRAPTION_PIECE_TYPES = new Set<BuildPieceType>([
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

export function isContraptionPiece(type: BuildPieceType): boolean {
  return CONTRAPTION_PIECE_TYPES.has(type);
}

const _themeMatCache = new Map<string, THREE.Material>();
function getVehicleThemeMat(theme: BuildTheme, damaged = false): THREE.Material {
  const key = damaged ? `veh_${theme}_dmg` : `veh_${theme}`;
  let m = _themeMatCache.get(key);
  if (!m) {
    const th = BUILD_THEMES[theme];
    const pbr = getBuildThemePBR(theme);
    const isClockwork = theme === 'Clockwork';
    const isNeon = theme === 'Neon';
    const isObsidian = theme === 'Obsidian';
    const isCrystal = theme === 'Crystal';
    m = new THREE.MeshPhysicalMaterial({
      color: damaged ? '#9e6b6b' : isClockwork ? '#ffd9a8' : isObsidian ? '#d8b4fe' : isCrystal ? '#e0f7ff' : '#ffffff',
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(isCrystal ? 0.5 : 0.95, isCrystal ? 0.5 : 0.95),
      roughnessMap: pbr.roughnessMap,
      roughness: 1.0,
      metalness: isClockwork ? 0.9 : isObsidian ? 0.76 : Math.max(0.28, th.metal),
      clearcoat: isCrystal ? 1.0 : isObsidian ? 0.9 : isNeon ? 0.76 : isClockwork ? 0.62 : 0.3,
      clearcoatRoughness: isCrystal ? 0.05 : isObsidian ? 0.09 : isNeon ? 0.12 : isClockwork ? 0.18 : 0.32,
      emissive: damaged ? '#7f1d1d' : isNeon ? '#0891b2' : isObsidian ? '#4c1d95' : isCrystal ? '#7e22ce' : '#000000',
      emissiveIntensity: damaged ? 0.22 : isNeon ? 0.18 : isObsidian ? 0.15 : isCrystal ? 0.18 : 0,
      envMapIntensity: isCrystal ? 1.85 : isObsidian ? 1.65 : isClockwork ? 1.58 : isNeon ? 1.52 : 1.15,
    });
    _themeMatCache.set(key, m);
  }
  return m;
}

let _sharedVehMats: {
  darkIron: THREE.Material;
  steel: THREE.Material;
  brass: THREE.Material;
  rubber: THREE.Material;
  seatLeather: THREE.Material;
  glassCyan: THREE.Material;
  glassDash: THREE.Material;
} | null = null;

function getSharedVehMats() {
  if (!_sharedVehMats) {
    const metalPBR = createBrushedGunmetalPBR('#a8b6c8');
    _sharedVehMats = {
      darkIron: makePhysicalPBRMat('#1b2433', metalPBR, {
        metalness: 0.92,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2,
        normalScale: 0.92,
        envMapIntensity: 1.48,
      }),
      steel: makePhysicalPBRMat('#7b8a9e', metalPBR, {
        metalness: 0.94,
        clearcoat: 0.62,
        clearcoatRoughness: 0.14,
        normalScale: 0.88,
        envMapIntensity: 1.6,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: '#d99b38',
        metalness: 0.95,
        roughness: 0.2,
        clearcoat: 0.62,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.68,
      }),
      rubber: new THREE.MeshPhysicalMaterial({
        color: '#171b22',
        metalness: 0.12,
        roughness: 0.84,
        clearcoat: 0.08,
        clearcoatRoughness: 0.65,
        envMapIntensity: 0.72,
      }),
      seatLeather: new THREE.MeshPhysicalMaterial({
        color: '#1e293b',
        metalness: 0.18,
        roughness: 0.56,
        clearcoat: 0.28,
        clearcoatRoughness: 0.36,
        envMapIntensity: 0.95,
      }),
      glassCyan: makePhysicalGlassMat('#7dd3fc', 0.34, '#06b6d4', 0.22),
      glassDash: makePhysicalGlassMat('#38bdf8', 0.52, '#22d3ee', 0.65),
    };
  }
  return _sharedVehMats;
}

const _accentMatCache = new Map<string, THREE.MeshBasicMaterial>();
function getAccentMat(color: string): THREE.MeshBasicMaterial {
  let m = _accentMatCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    _accentMatCache.set(color, m);
  }
  return m;
}

const VEH_GEOM = {
  // 1. Dynamic Chassis (3.2 × 0.45 × 4.4) — beveled deck, cross-ribs, tie-down rails
  chassisDeck: createChamferPlate(3.16, 4.34, 0.28, 0.14, 0.055),
  chassisLowerSkid: getCachedRoundedBox(2.38, 0.14, 3.62, 0.04, 2),
  chassisRib: getCachedRoundedBox(2.94, 0.09, 0.22, 0.025, 1),
  chassisRail: createCableTube(
    [
      [-1.44, 0.42, -1.75],
      [-1.44, 0.52, -1.2],
      [-1.44, 0.52, 1.2],
      [-1.44, 0.42, 1.75],
    ],
    0.045,
    14,
    8,
  ),
  chassisBumper: createBeveledExtrude(
    [
      [-1.36, -0.14],
      [1.36, -0.14],
      [1.08, 0.24],
      [-1.08, 0.24],
    ],
    0.26,
    0.04,
    0.04,
    2,
    false,
  ),
  // 2. Power Wheel (0.7 × 1.1 × 1.1) — lathed deep-tread tire, spoked rim, suspension strut
  wheelTire: getCachedLathe(
    'veh_wheel_tire',
    [
      [0.34, -0.31],
      [0.5, -0.3],
      [0.55, -0.22],
      [0.53, -0.14],
      [0.55, -0.06],
      [0.53, 0.0],
      [0.55, 0.06],
      [0.53, 0.14],
      [0.55, 0.22],
      [0.5, 0.3],
      [0.34, 0.31],
      [0.31, 0.22],
      [0.31, -0.22],
      [0.34, -0.31],
    ],
    22,
    'x',
  ),
  wheelRim: getCachedLathe(
    'veh_wheel_rim',
    [
      [0.02, -0.24],
      [0.14, -0.24],
      [0.18, -0.18],
      [0.32, -0.16],
      [0.33, 0.16],
      [0.18, 0.18],
      [0.14, 0.24],
      [0.02, 0.24],
    ],
    18,
    'x',
  ),
  wheelSpoke: getCachedRoundedBox(0.18, 0.075, 0.56, 0.015, 1),
  wheelCoil: createCableTube(
    [
      [0.0, 0.12, 0.0],
      [0.11, 0.32, 0.0],
      [-0.11, 0.48, 0.0],
      [0.09, 0.64, 0.0],
      [0.0, 0.82, 0.0],
    ],
    0.036,
    18,
    7,
  ),
  // 3. Rocket Thruster (0.9 × 0.9 × 1.4) — lathed bell nozzle, baffled shroud, twin feed tubes
  thrusterShroud: getCachedRoundedBox(0.84, 0.78, 0.96, 0.11, 2),
  thrusterBell: getCachedLathe('veh_thruster_bell', COMMON_PROFILES.thrusterBell, 18, 'z'),
  thrusterBaffle: createChamferPlate(0.92, 0.86, 0.1, 0.28, 0.022),
  thrusterTubeL: createCableTube(
    [
      [-0.38, 0.26, -0.34],
      [-0.48, 0.14, -0.05],
      [-0.44, -0.04, 0.26],
      [-0.28, -0.04, 0.42],
    ],
    0.036,
    14,
    7,
  ),
  thrusterTubeR: createCableTube(
    [
      [0.38, 0.26, -0.34],
      [0.48, 0.14, -0.05],
      [0.44, -0.04, 0.26],
      [0.28, -0.04, 0.42],
    ],
    0.036,
    14,
    7,
  ),
  // 4. Driver Seat (1.0 × 1.1 × 1.0) — bolstered bucket seat, dual levers, holo dash, roll-bar hoop
  seatPedestal: createChamferPlate(0.86, 0.86, 0.16, 0.24, 0.03),
  seatCushion: getCachedRoundedBox(0.74, 0.18, 0.68, 0.055, 2),
  seatBack: createBeveledExtrude(
    [
      [-0.34, -0.36],
      [0.34, -0.36],
      [0.28, 0.34],
      [0.16, 0.46],
      [-0.16, 0.46],
      [-0.28, 0.34],
    ],
    0.16,
    0.04,
    0.04,
    2,
    false,
  ),
  seatBolster: getCachedRoundedBox(0.14, 0.22, 0.62, 0.04, 2),
  seatRollbar: createCableTube(
    [
      [-0.46, 0.14, 0.36],
      [-0.44, 0.96, 0.32],
      [-0.32, 1.24, 0.14],
      [0.32, 1.24, 0.14],
      [0.44, 0.96, 0.32],
      [0.46, 0.14, 0.36],
    ],
    0.042,
    22,
    8,
  ),
  seatLever: createCableTube(
    [
      [0, 0, 0],
      [0, 0.24, -0.06],
      [0, 0.42, -0.14],
    ],
    0.024,
    8,
    7,
  ),
  // 5. Rift Battery (1.1 × 1.0 × 1.1) — armored pack, clearcoat energy cell, brass/cyan busbars
  batPack: getCachedRoundedBox(1.06, 0.92, 1.02, 0.1, 2),
  batCap: createChamferPlate(1.12, 1.08, 0.12, 0.26, 0.03),
  batCellGlass: getCachedLathe(
    'veh_bat_glass',
    [
      [0.02, 0.0],
      [0.26, 0.03],
      [0.28, 0.12],
      [0.28, 0.62],
      [0.26, 0.71],
      [0.02, 0.74],
    ],
    18,
    'y',
  ),
  batBusbar: createCableTube(
    [
      [-0.38, 0.86, 0],
      [-0.38, 1.02, 0],
      [-0.22, 1.06, 0],
    ],
    0.036,
    10,
    7,
  ),
  // 6. Kinetic Ram Bumper (2.6 × 0.9 × 0.8) — beveled wedge plow, bull-bar hoop, side wings
  ramPlowHalf: createBeveledExtrude(
    [
      [0.0, -0.36],
      [1.26, -0.02],
      [1.12, 0.34],
      [0.0, 0.34],
    ],
    0.58,
    0.055,
    0.05,
    2,
    false,
  ),
  ramBullBar: createCableTube(
    [
      [-1.12, 0.24, 0.22],
      [-1.1, 0.72, 0.08],
      [-0.68, 0.86, -0.18],
      [0.68, 0.86, -0.18],
      [1.1, 0.72, 0.08],
      [1.12, 0.24, 0.22],
    ],
    0.055,
    20,
    8,
  ),
  ramLowerSkid: createChamferPlate(2.15, 0.56, 0.14, 0.18, 0.03),
  ramGusset: getCachedRoundedBox(0.14, 0.52, 0.42, 0.03, 1),
  // 7. Mobile Cargo Pod (1.6 × 1.3 × 1.8) — ribbed armored container, hydraulic latches, roof rails
  podBody: getCachedRoundedBox(1.56, 1.18, 1.76, 0.12, 2),
  podCap: createChamferPlate(1.64, 1.82, 0.12, 0.22, 0.035),
  podRib: getCachedRoundedBox(1.64, 1.06, 0.14, 0.03, 1),
  podLatch: createCableTube(
    [
      [0.82, 0.22, 0],
      [0.86, 0.62, 0],
      [0.82, 1.04, 0],
    ],
    0.032,
    10,
    7,
  ),
  podRoofRail: createCableTube(
    [
      [-0.62, 1.28, -0.74],
      [-0.62, 1.4, -0.58],
      [-0.62, 1.4, 0.58],
      [-0.62, 1.28, 0.74],
    ],
    0.034,
    14,
    7,
  ),
  // 8. Aether Lift Balloon (2.4 × 3.2 × 2.4) — lathed ribbed envelope, woven tension cables, burner ring
  balloonMount: createChamferPlate(1.06, 1.06, 0.14, 0.28, 0.03),
  balloonEnvelope: getCachedLathe(
    'veh_balloon_env',
    [
      [0.18, 0.72],
      [0.44, 0.88],
      [0.78, 1.18],
      [1.06, 1.56],
      [1.18, 1.98],
      [1.16, 2.34],
      [1.04, 2.66],
      [0.76, 2.94],
      [0.36, 3.12],
      [0.02, 3.2],
    ],
    20,
    'y',
  ),
  balloonStrap: createCableTube(
    [
      [0.32, 0.62, 0],
      [0.86, 1.25, 0],
      [1.19, 1.98, 0],
      [1.05, 2.64, 0],
      [0.36, 3.12, 0],
    ],
    0.036,
    18,
    7,
  ),
  balloonCable: createCableTube(
    [
      [0.36, 0.08, 0],
      [0.42, 0.42, 0],
      [0.34, 0.76, 0],
    ],
    0.024,
    8,
    6,
  ),
  // 9. Aero Glider Wing (3.2 × 0.35 × 1.8) — swept beveled airfoil blade, upturned winglet, twin struts
  wingBlade: createBeveledExtrude(
    [
      [-1.58, -0.78],
      [1.58, -0.18],
      [1.52, 0.48],
      [-1.58, 0.84],
    ],
    0.16,
    0.045,
    0.045,
    2,
    false,
  ),
  wingWinglet: createBeveledExtrude(
    [
      [-0.38, -0.28],
      [0.42, -0.2],
      [0.24, 0.48],
      [-0.28, 0.42],
    ],
    0.09,
    0.025,
    0.025,
    2,
    true,
  ),
  wingStrut: createCableTube(
    [
      [-1.52, -0.16, -0.28],
      [-1.08, 0.0, -0.28],
      [-0.45, 0.14, -0.28],
    ],
    0.042,
    10,
    7,
  ),
  // 10. Rotary Mining Drill (1.6 × 1.3 × 1.9) — stepped helical auger cone (-Z tip), hydraulic shroud, twin piston tubes
  drillBase: createChamferPlate(1.52, 0.94, 0.14, 0.22, 0.03),
  drillHousing: getCachedRoundedBox(1.38, 1.02, 0.86, 0.12, 2),
  drillCollar: createChamferPlate(1.48, 1.18, 0.14, 0.28, 0.03),
  drillPiston: createCableTube(
    [
      [0.64, 0.28, 0.68],
      [0.74, 0.44, 0.34],
      [0.68, 0.56, 0.0],
    ],
    0.042,
    12,
    7,
  ),
  drillAuger: getCachedLathe(
    'veh_drill_auger',
    [
      [0.54, 0.0],
      [0.58, -0.08],
      [0.44, -0.22],
      [0.51, -0.28],
      [0.37, -0.44],
      [0.43, -0.5],
      [0.29, -0.68],
      [0.34, -0.74],
      [0.2, -0.94],
      [0.23, -0.99],
      [0.09, -1.2],
      [0.015, -1.32],
    ],
    18,
    'z',
  ),
  drillHelixBlade: createCableTube(
    [
      [0.52, 0.0, -0.06],
      [0.32, 0.36, -0.34],
      [-0.24, 0.3, -0.64],
      [-0.26, -0.14, -0.94],
      [0.04, -0.12, -1.2],
    ],
    0.048,
    18,
    6,
  ),
  // 11. Mounted Pulse Cannon (1.4 × 1.5 × 1.6) — armored swivel base, twin beveled rail-barrels, cobalt coils
  vTurBase: getCachedLathe('veh_tur_base', COMMON_PROFILES.turretBase, 16, 'y'),
  vTurHead: getCachedRoundedBox(1.12, 0.64, 1.02, 0.12, 2),
  vTurCheek: createBeveledExtrude(
    [
      [-0.42, -0.28],
      [0.42, -0.24],
      [0.34, 0.28],
      [-0.3, 0.28],
    ],
    0.16,
    0.03,
    0.03,
    2,
    true,
  ),
  vTurBarrel: getCachedLathe('veh_tur_barrel', COMMON_PROFILES.muzzleBrake, 14, 'z'),
  vTurBarrelShroud: getCachedRoundedBox(0.22, 0.26, 0.92, 0.045, 1),
  vTurFeed: createCableTube(
    [
      [0.48, 0.02, -0.18],
      [0.62, -0.12, 0.08],
      [0.46, -0.34, 0.26],
    ],
    0.036,
    12,
    7,
  ),
};

VEH_GEOM.chassisDeck.rotateX(Math.PI / 2);
VEH_GEOM.chassisBumper.rotateX(Math.PI / 2);
VEH_GEOM.seatPedestal.rotateX(Math.PI / 2);
VEH_GEOM.batCap.rotateX(Math.PI / 2);
VEH_GEOM.ramPlowHalf.rotateX(Math.PI / 2);
VEH_GEOM.ramLowerSkid.rotateX(Math.PI / 2);
VEH_GEOM.podCap.rotateX(Math.PI / 2);
VEH_GEOM.balloonMount.rotateX(Math.PI / 2);
VEH_GEOM.wingBlade.rotateX(Math.PI / 2);
VEH_GEOM.drillBase.rotateX(Math.PI / 2);

/** Renders any of the 5 modular Dynamic Contraption vehicle parts across all 7 build themes. */
export const ContraptionPieceVisual = React.memo(function ContraptionPieceVisual({
  type,
  theme,
  hpRatio = 1,
  wheelSpinRef,
  wheelSteerRef,
  plumeRef,
  batteryFillRef,
  balloonCoreRef,
  drillSpinRef,
  drillGlowRef,
  turretHeadRef,
  turretBarrelsRef,
}: {
  type: BuildPieceType;
  theme: BuildTheme;
  hpRatio?: number;
  wheelSpinRef?: (el: THREE.Group | null) => void;
  wheelSteerRef?: (el: THREE.Group | null) => void;
  plumeRef?: (el: THREE.Mesh | null) => void;
  batteryFillRef?: (el: THREE.Mesh | null) => void;
  balloonCoreRef?: (el: THREE.Mesh | null) => void;
  drillSpinRef?: (el: THREE.Group | null) => void;
  drillGlowRef?: (el: THREE.Mesh | null) => void;
  turretHeadRef?: (el: THREE.Group | null) => void;
  turretBarrelsRef?: (el: THREE.Group | null) => void;
}) {
  const damaged = hpRatio < 0.5;
  const th = BUILD_THEMES[theme];
  const matMain = getVehicleThemeMat(theme, damaged);
  const mats = getSharedVehMats();
  const matAcc = getAccentMat(damaged ? '#fb7185' : th.accent);

  if (type === 'dynamic_chassis') {
    return (
      <group>
        {/* Lower chamfered skid pan resting cleanly at Y = 0 */}
        <mesh geometry={VEH_GEOM.chassisLowerSkid} position={[0, 0.08, 0]} material={mats.darkIron} castShadow receiveShadow />
        {/* Beveled primary frame deck */}
        <mesh geometry={VEH_GEOM.chassisDeck} position={[0, 0.29, 0]} material={matMain} castShadow receiveShadow />
        {/* Forward beveled bumper wedge (-Z is front!) */}
        <mesh geometry={VEH_GEOM.chassisBumper} position={[0, 0.26, -2.14]} material={mats.darkIron} castShadow />
        {/* Dual front LED headlight bars */}
        <mesh position={[-0.78, 0.28, -2.3]} material={getAccentMat('#fef08a')}>
          <capsuleGeometry args={[0.045, 0.28, 4, 8]} />
        </mesh>
        <mesh position={[0.78, 0.28, -2.3]} material={getAccentMat('#fef08a')}>
          <capsuleGeometry args={[0.045, 0.28, 4, 8]} />
        </mesh>
        {/* Cross-structural steel ribs */}
        {[-1.4, -0.45, 0.45, 1.4].map((rz, idx) => (
          <mesh key={idx} geometry={VEH_GEOM.chassisRib} position={[0, 0.46, rz]} material={mats.steel} receiveShadow />
        ))}
        {/* Curved tubular tie-down rails on both flanks */}
        <mesh geometry={VEH_GEOM.chassisRail} material={mats.brass} castShadow />
        <mesh geometry={VEH_GEOM.chassisRail} scale={[-1, 1, 1]} material={mats.brass} castShadow />
        {/* Glowing corner snap-socket nodes */}
        {[
          [-1.52, -1.4],
          [1.52, -1.4],
          [-1.52, 1.4],
          [1.52, 1.4],
        ].map(([sx, sz], i) => (
          <mesh key={i} position={[sx, 0.32, sz]} rotation={[0, 0, Math.PI / 2]} material={matAcc}>
            <torusGeometry args={[0.14, 0.032, 8, 14]} />
          </mesh>
        ))}
        {/* Center rear thruster socket trim */}
        <mesh position={[0, 0.46, 2.08]} material={matAcc}>
          <torusGeometry args={[0.2, 0.028, 8, 14]} />
        </mesh>
      </group>
    );
  }

  if (type === 'power_wheel') {
    return (
      <group>
        {/* Coilover suspension strut attached to top chassis knuckle */}
        <mesh geometry={VEH_GEOM.wheelCoil} position={[0, 0.22, 0]} material={mats.brass} />
        <mesh position={[0, 0.62, 0]} material={mats.steel}>
          <cylinderGeometry args={[0.055, 0.055, 0.56, 10]} />
        </mesh>
        {/* Steerable hub pivot (rotates around Y on front wheels while driving) */}
        <group ref={wheelSteerRef} position={[0, 0.55, 0]}>
          {/* Spinning tire & spoked rim assembly (rotates around local X) */}
          <group ref={wheelSpinRef}>
            <mesh geometry={VEH_GEOM.wheelTire} material={mats.rubber} castShadow receiveShadow />
            <mesh geometry={VEH_GEOM.wheelRim} material={matMain} castShadow />
            {/* 4-spoke metallic rim bars visible on both sides */}
            <mesh geometry={VEH_GEOM.wheelSpoke} rotation={[0, 0, 0]} material={mats.steel} />
            <mesh geometry={VEH_GEOM.wheelSpoke} rotation={[Math.PI / 2, 0, 0]} material={mats.steel} />
            {/* Emissive motorized hub rings */}
            <mesh position={[-0.25, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={matAcc}>
              <torusGeometry args={[0.22, 0.026, 8, 18]} />
            </mesh>
            <mesh position={[0.25, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={matAcc}>
              <torusGeometry args={[0.22, 0.026, 8, 18]} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }

  if (type === 'rocket_thruster') {
    return (
      <group position={[0, 0.45, 0]}>
        {/* Armored rounded fuel manifold shroud */}
        <mesh geometry={VEH_GEOM.thrusterShroud} position={[0, 0, -0.14]} material={matMain} castShadow />
        {/* Heat-baffled collar rings */}
        <mesh geometry={VEH_GEOM.thrusterBaffle} position={[0, 0, -0.44]} material={mats.darkIron} />
        <mesh geometry={VEH_GEOM.thrusterBaffle} position={[0, 0, 0.16]} material={mats.darkIron} />
        {/* Twin curved fuel feed pipes */}
        <mesh geometry={VEH_GEOM.thrusterTubeL} material={mats.brass} />
        <mesh geometry={VEH_GEOM.thrusterTubeR} material={mats.brass} />
        {/* Lathed rear thruster bell nozzle (pointing +Z so thrust drives -Z forward!) */}
        <mesh geometry={VEH_GEOM.thrusterBell} position={[0, 0, 0.44]} scale={[1.38, 1.38, 1.38]} material={mats.steel} castShadow />
        {/* Inner glowing plasma throat disc */}
        <mesh position={[0, 0, 0.62]} material={matAcc}>
          <circleGeometry args={[0.26, 16]} />
        </mesh>
        {/* Dynamic plasma exhaust cone scaled imperatively when Shift boost fires */}
        <mesh ref={plumeRef} visible={false} position={[0, 0, 1.32]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.28, 1.55, 12]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.86}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    );
  }

  if (type === 'driver_seat') {
    return (
      <group>
        {/* Heavy chamfered cockpit pedestal resting at Y = 0 */}
        <mesh geometry={VEH_GEOM.seatPedestal} position={[0, 0.08, 0]} material={mats.darkIron} castShadow />
        {/* Contoured bucket seat cushion + side bolsters */}
        <mesh geometry={VEH_GEOM.seatCushion} position={[0, 0.24, 0.04]} material={mats.seatLeather} castShadow />
        <mesh geometry={VEH_GEOM.seatBolster} position={[-0.36, 0.34, 0.04]} material={matMain} />
        <mesh geometry={VEH_GEOM.seatBolster} position={[0.36, 0.34, 0.04]} material={matMain} />
        {/* Reclined beveled backrest facing -Z */}
        <mesh geometry={VEH_GEOM.seatBack} position={[0, 0.68, 0.3]} rotation={[-0.18, 0, 0]} material={mats.seatLeather} castShadow />
        {/* Overhead curved roll-bar safety hoop */}
        <mesh geometry={VEH_GEOM.seatRollbar} material={mats.steel} castShadow />
        {/* Dual curved control levers */}
        <mesh geometry={VEH_GEOM.seatLever} position={[-0.42, 0.28, -0.18]} material={mats.brass} />
        <mesh geometry={VEH_GEOM.seatLever} position={[0.42, 0.28, -0.18]} material={mats.brass} />
        {/* Mini holographic dash visor facing -Z */}
        <group position={[0, 0.66, -0.38]} rotation={[0.36, 0, 0]}>
          <mesh geometry={VEH_GEOM.seatPedestal} scale={[0.72, 0.44, 0.36]} rotation={[Math.PI / 2, 0, 0]} material={mats.darkIron} />
          <mesh position={[0, 0, 0.04]} material={mats.glassDash}>
            <planeGeometry args={[0.52, 0.26]} />
          </mesh>
        </group>
      </group>
    );
  }

  if (type === 'ram_bumper') {
    return (
      <group>
        {/* Lower chamfered skid brace resting near Y = 0 */}
        <mesh geometry={VEH_GEOM.ramLowerSkid} position={[0, 0.08, 0.06]} material={mats.darkIron} castShadow receiveShadow />
        {/* Twin angled beveled V-plow wedge blades pointing forward along -Z */}
        <mesh geometry={VEH_GEOM.ramPlowHalf} position={[0, 0.36, -0.02]} material={matMain} castShadow receiveShadow />
        <mesh geometry={VEH_GEOM.ramPlowHalf} position={[0, 0.36, -0.02]} scale={[-1, 1, 1]} material={matMain} castShadow receiveShadow />
        {/* Center forged impact keel */}
        <mesh geometry={VEH_GEOM.ramGusset} position={[0, 0.38, -0.34]} scale={[1.6, 1.08, 0.72]} material={mats.steel} castShadow />
        {/* Left/right reinforced gusset ribs */}
        <mesh geometry={VEH_GEOM.ramGusset} position={[-0.78, 0.34, 0.1]} material={mats.darkIron} />
        <mesh geometry={VEH_GEOM.ramGusset} position={[0.78, 0.34, 0.1]} material={mats.darkIron} />
        {/* Curved tubular bull-bar safety hoop */}
        <mesh geometry={VEH_GEOM.ramBullBar} material={mats.steel} castShadow />
        {/* High-visibility kinetic accent strips & LED headlamp lenses */}
        <mesh position={[-0.74, 0.62, -0.18]} rotation={[Math.PI / 2, 0, 0]} material={getAccentMat('#fef9c3')}>
          <cylinderGeometry args={[0.11, 0.13, 0.08, 12]} />
        </mesh>
        <mesh position={[0.74, 0.62, -0.18]} rotation={[Math.PI / 2, 0, 0]} material={getAccentMat('#fef9c3')}>
          <cylinderGeometry args={[0.11, 0.13, 0.08, 12]} />
        </mesh>
        <mesh position={[-0.74, 0.62, -0.22]} rotation={[0, 0, 0]} material={mats.brass}>
          <torusGeometry args={[0.115, 0.018, 6, 14]} />
        </mesh>
        <mesh position={[0.74, 0.62, -0.22]} rotation={[0, 0, 0]} material={mats.brass}>
          <torusGeometry args={[0.115, 0.018, 6, 14]} />
        </mesh>
        <mesh position={[0, 0.16, -0.42]} material={matAcc}>
          <capsuleGeometry args={[0.032, 0.68, 4, 8]} />
        </mesh>
      </group>
    );
  }

  if (type === 'cargo_pod') {
    return (
      <group>
        {/* Chamfered armored lower base resting cleanly at Y = 0 */}
        <mesh geometry={VEH_GEOM.podCap} position={[0, 0.06, 0]} material={mats.darkIron} castShadow receiveShadow />
        {/* Beveled rounded storage hull */}
        <mesh geometry={VEH_GEOM.podBody} position={[0, 0.65, 0]} material={matMain} castShadow receiveShadow />
        {/* Armored chamfered roof cap (flat mounting deck for Solar Panel / Turret!) */}
        <mesh geometry={VEH_GEOM.podCap} position={[0, 1.24, 0]} material={mats.darkIron} castShadow receiveShadow />
        {/* Ribbed reinforcement bands along container depth */}
        {[-0.58, 0, 0.58].map((rz, idx) => (
          <mesh key={idx} geometry={VEH_GEOM.podRib} position={[0, 0.65, rz]} material={mats.steel} castShadow />
        ))}
        {/* Twin hydraulic side latch bars */}
        <mesh geometry={VEH_GEOM.podLatch} position={[0, 0, -0.32]} material={mats.brass} />
        <mesh geometry={VEH_GEOM.podLatch} position={[0, 0, 0.32]} material={mats.brass} />
        <mesh geometry={VEH_GEOM.podLatch} position={[0, 0, -0.32]} scale={[-1, 1, 1]} material={mats.brass} />
        <mesh geometry={VEH_GEOM.podLatch} position={[0, 0, 0.32]} scale={[-1, 1, 1]} material={mats.brass} />
        {/* Curved roof cargo tie-down rails */}
        <mesh geometry={VEH_GEOM.podRoofRail} material={mats.steel} />
        <mesh geometry={VEH_GEOM.podRoofRail} scale={[-1, 1, 1]} material={mats.steel} />
        {/* Glowing cyan mobile-stash capacity strips on both flanks & rear door */}
        <mesh position={[-0.8, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={getAccentMat('#22d3ee')}>
          <capsuleGeometry args={[0.028, 1.28, 4, 8]} />
        </mesh>
        <mesh position={[0.8, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} material={getAccentMat('#22d3ee')}>
          <capsuleGeometry args={[0.028, 1.28, 4, 8]} />
        </mesh>
        <mesh position={[0, 0.65, 0.91]} material={matAcc}>
          <torusGeometry args={[0.24, 0.03, 8, 16]} />
        </mesh>
      </group>
    );
  }

  if (type === 'lift_balloon') {
    return (
      <group>
        {/* Chamfered anchor collar plate resting cleanly at Y = 0 */}
        <mesh geometry={VEH_GEOM.balloonMount} position={[0, 0.07, 0]} material={mats.darkIron} castShadow receiveShadow />
        {/* Brass burner ring & glowing Aether buoyancy core */}
        <mesh position={[0, 0.66, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.brass}>
          <torusGeometry args={[0.42, 0.055, 8, 18]} />
        </mesh>
        <mesh ref={balloonCoreRef} position={[0, 0.66, 0]} material={getAccentMat('#c084fc')}>
          <octahedronGeometry args={[0.28, 1]} />
        </mesh>
        {/* Four woven brass tension rigging cables linking collar to burner ring */}
        {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, idx) => (
          <mesh key={idx} geometry={VEH_GEOM.balloonCable} rotation={[0, ang + Math.PI * 0.25, 0]} material={mats.brass} />
        ))}
        {/* Lathed ribbed gas envelope with paired PBR maps & IBL across all 7 themes */}
        <mesh geometry={VEH_GEOM.balloonEnvelope} material={matMain} castShadow receiveShadow />
        {/* Four curved meridian harness straps hugging the ribbed envelope */}
        {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, idx) => (
          <mesh key={idx} geometry={VEH_GEOM.balloonStrap} rotation={[0, ang, 0]} material={mats.darkIron} />
        ))}
        {/* Equatorial emissive buoyancy trim ring */}
        <mesh position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]} material={matAcc}>
          <torusGeometry args={[1.19, 0.036, 8, 24]} />
        </mesh>
        {/* Crown finial cap */}
        <mesh position={[0, 3.16, 0]} material={mats.brass}>
          <coneGeometry args={[0.18, 0.26, 10]} />
        </mesh>
      </group>
    );
  }

  if (type === 'glider_wing') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* Swept beveled airfoil blade extending outward along +X (rotate Y by PI for left wing!) */}
        <mesh geometry={VEH_GEOM.wingBlade} material={matMain} castShadow receiveShadow />
        {/* Twin steel root mounting struts */}
        <mesh geometry={VEH_GEOM.wingStrut} material={mats.steel} castShadow />
        <mesh geometry={VEH_GEOM.wingStrut} position={[0, 0, 0.62]} material={mats.steel} castShadow />
        {/* Armored leading-edge trim spar */}
        <mesh position={[0, 0.02, -0.46]} rotation={[0, -0.18, Math.PI / 2]} material={mats.darkIron}>
          <capsuleGeometry args={[0.045, 2.95, 4, 8]} />
        </mesh>
        {/* Upturned aerodynamic winglet at outer tip (+X) */}
        <mesh geometry={VEH_GEOM.wingWinglet} position={[1.54, 0.34, 0.18]} rotation={[0, 0, -0.14]} material={mats.darkIron} castShadow />
        {/* Glowing cyan navigation tip strobe */}
        <mesh position={[1.6, 0.64, 0.18]} material={getAccentMat('#22d3ee')}>
          <sphereGeometry args={[0.085, 10, 10]} />
        </mesh>
        {/* Theme accent trailing strip */}
        <mesh position={[0.15, 0.06, 0.56]} rotation={[0, 0.11, Math.PI / 2]} material={matAcc}>
          <capsuleGeometry args={[0.024, 2.55, 4, 8]} />
        </mesh>
      </group>
    );
  }

  if (type === 'mining_drill') {
    return (
      <group>
        {/* Heavy chamfered mounting skid resting cleanly at Y = 0 */}
        <mesh geometry={VEH_GEOM.drillBase} position={[0, 0.07, 0.42]} material={mats.darkIron} castShadow receiveShadow />
        {/* Beveled hydraulic motor housing */}
        <mesh geometry={VEH_GEOM.drillHousing} position={[0, 0.62, 0.44]} material={matMain} castShadow receiveShadow />
        {/* Armored front bearing collar plate */}
        <mesh geometry={VEH_GEOM.drillCollar} position={[0, 0.62, 0.02]} material={mats.darkIron} castShadow />
        {/* Twin hydraulic side piston feed tubes */}
        <mesh geometry={VEH_GEOM.drillPiston} material={mats.brass} />
        <mesh geometry={VEH_GEOM.drillPiston} scale={[-1, 1, 1]} material={mats.brass} />
        {/* Glowing plasma cutter rim halo around the front bearing collar */}
        <mesh ref={drillGlowRef} position={[0, 0.62, -0.05]} material={getAccentMat('#fbbf24')}>
          <torusGeometry args={[0.56, 0.036, 8, 22]} />
        </mesh>
        {/* High-RPM spinning stepped helical auger cone pointing forward along -Z */}
        <group ref={drillSpinRef} position={[0, 0.62, -0.05]}>
          <mesh geometry={VEH_GEOM.drillAuger} material={mats.steel} castShadow />
          <mesh geometry={VEH_GEOM.drillHelixBlade} material={mats.brass} />
          <mesh geometry={VEH_GEOM.drillHelixBlade} rotation={[0, 0, (Math.PI * 2) / 3]} material={mats.brass} />
          <mesh geometry={VEH_GEOM.drillHelixBlade} rotation={[0, 0, (Math.PI * 4) / 3]} material={mats.brass} />
          {/* Glowing heated carbide tip */}
          <mesh position={[0, 0, -1.28]} material={getAccentMat('#fb923c')}>
            <octahedronGeometry args={[0.095, 0]} />
          </mesh>
        </group>
      </group>
    );
  }

  if (type === 'vehicle_turret') {
    return (
      <group>
        {/* Chamfered lathed armored swivel pedestal resting cleanly at Y = 0 */}
        <mesh geometry={VEH_GEOM.vTurBase} scale={[0.82, 0.62, 0.82]} material={mats.darkIron} castShadow receiveShadow />
        {/* Azimuth tracking turret ring & gun head */}
        <group ref={turretHeadRef} position={[0, 0.88, 0]}>
          <mesh geometry={VEH_GEOM.vTurHead} material={matMain} castShadow receiveShadow />
          <mesh geometry={VEH_GEOM.vTurCheek} position={[-0.58, 0.04, -0.04]} material={mats.darkIron} castShadow />
          <mesh geometry={VEH_GEOM.vTurCheek} position={[0.58, 0.04, -0.04]} material={mats.darkIron} castShadow />
          <mesh geometry={VEH_GEOM.vTurFeed} material={mats.brass} />
          <mesh geometry={VEH_GEOM.vTurFeed} scale={[-1, 1, 1]} material={mats.brass} />
          {/* Top optics pod */}
          <mesh position={[0, 0.38, -0.22]} material={mats.glassDash}>
            <capsuleGeometry args={[0.085, 0.24, 4, 8]} />
          </mesh>
          {/* Twin beveled rail-barrels with pitch & recoil tracking pointing -Z */}
          <group ref={turretBarrelsRef} position={[0, 0.06, -0.34]}>
            {[-0.28, 0.28].map((bx, idx) => (
              <group key={idx} position={[bx, 0, 0]}>
                <mesh geometry={VEH_GEOM.vTurBarrelShroud} position={[0, 0, -0.36]} material={mats.darkIron} castShadow />
                <mesh
                  geometry={VEH_GEOM.vTurBarrel}
                  position={[0, 0, -0.82]}
                  scale={[3.2, 3.2, 3.4]}
                  rotation={[Math.PI, 0, 0]}
                  material={mats.steel}
                  castShadow
                />
                {/* Glowing cobalt accelerator capacitor coils */}
                <mesh position={[0, 0, -0.28]} material={getAccentMat('#38bdf8')}>
                  <torusGeometry args={[0.125, 0.02, 6, 14]} />
                </mesh>
                <mesh position={[0, 0, -0.58]} material={getAccentMat('#38bdf8')}>
                  <torusGeometry args={[0.115, 0.02, 6, 14]} />
                </mesh>
                <mesh position={[0, 0, -1.04]} material={matAcc}>
                  <torusGeometry args={[0.075, 0.016, 6, 12]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      </group>
    );
  }

  // rift_battery
  return (
    <group>
      {/* Armored chamfered bottom base plate resting at Y = 0 */}
      <mesh geometry={VEH_GEOM.batCap} position={[0, 0.06, 0]} material={mats.darkIron} castShadow receiveShadow />
      {/* Rounded armored casing */}
      <mesh geometry={VEH_GEOM.batPack} position={[0, 0.5, 0]} material={matMain} castShadow receiveShadow />
      {/* Armored top cap */}
      <mesh geometry={VEH_GEOM.batCap} position={[0, 0.94, 0]} material={mats.darkIron} castShadow />
      {/* Clearcoat vertical glass energy cell bar reflecting live charge */}
      <mesh geometry={VEH_GEOM.batCellGlass} position={[0, 0.14, 0.36]} scale={[0.68, 1.0, 0.68]} material={mats.glassCyan} />
      <mesh ref={batteryFillRef} position={[0, 0.5, 0.36]}>
        <cylinderGeometry args={[0.145, 0.145, 0.66, 14]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
      {/* Rear accent charge ring */}
      <mesh position={[0, 0.5, -0.53]} material={matAcc}>
        <torusGeometry args={[0.24, 0.032, 8, 18]} />
      </mesh>
      {/* Twin brass/cyan busbars on top crown */}
      <mesh geometry={VEH_GEOM.batBusbar} material={mats.brass} />
      <mesh geometry={VEH_GEOM.batBusbar} scale={[-1, 1, 1]} material={mats.brass} />
      <mesh position={[0, 1.04, 0]} material={getAccentMat('#22d3ee')}>
        <octahedronGeometry args={[0.12, 0]} />
      </mesh>
    </group>
  );
});

/**
 * Active Driven Contraption Rig (`useFrame` imperative animations — ZERO React re-renders!).
 * Hides static placed parts while piloted, syncs world transform + pitch/roll/yaw,
 * spins wheels, turns front wheels, fires rocket thruster plumes, scales Rift Battery bars,
 * and drives the single pooled headlight SpotLight + volumetric beam cones!
 */
export const ActiveContraptionRig = React.memo(function ActiveContraptionRig({
  assembly,
  groupRef,
  stateRef,
  renderAuxPart,
}: {
  assembly: ContraptionAssembly;
  groupRef: React.RefObject<THREE.Group | null>;
  stateRef: React.MutableRefObject<ContraptionState | null>;
  renderAuxPart?: (part: ContraptionLocalPart) => React.ReactNode;
}) {
  const wheelSpinRefs = useRef<Array<{ el: THREE.Group | null; front: boolean }>>([]);
  const wheelSteerRefs = useRef<Array<{ el: THREE.Group | null; front: boolean }>>([]);
  const plumeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const batteryBarRefs = useRef<Array<THREE.Mesh | null>>([]);
  const balloonCoreRefs = useRef<Array<THREE.Mesh | null>>([]);
  const drillSpinRefs = useRef<Array<THREE.Group | null>>([]);
  const drillGlowRefs = useRef<Array<THREE.Mesh | null>>([]);
  const turretHeadRefs = useRef<Array<THREE.Group | null>>([]);
  const turretBarrelsRefs = useRef<Array<THREE.Group | null>>([]);
  const headlightGroupRef = useRef<THREE.Group>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const spotTargetObj = useRef(new THREE.Object3D());

  useFrame(({ clock }) => {
    const cState = stateRef.current;
    if (!cState) return;
    const t = clock.getElapsedTime();

    // Animate wheels (all spin; front wheels with lz < 0 steer smoothly)
    for (let i = 0; i < wheelSpinRefs.current.length; i++) {
      const w = wheelSpinRefs.current[i];
      if (w?.el) w.el.rotation.x = cState.wheelSpinAngle;
    }
    for (let i = 0; i < wheelSteerRefs.current.length; i++) {
      const w = wheelSteerRefs.current[i];
      if (w?.el && w.front) w.el.rotation.y = cState.steerAngle;
    }

    // Animate thruster plasma exhaust plumes
    for (let i = 0; i < plumeRefs.current.length; i++) {
      const p = plumeRefs.current[i];
      if (!p) continue;
      if (cState.boosting) {
        p.visible = true;
        const flick = 0.88 + Math.sin(t * 48 + i * 2.1) * 0.24;
        p.scale.set(0.95 + Math.sin(t * 32) * 0.12, flick * 1.45, 0.95 + Math.cos(t * 36) * 0.12);
      } else if (Math.abs(cState.forwardSpeed) > 2.5) {
        p.visible = true;
        p.scale.set(0.55, 0.35 + Math.sin(t * 24 + i) * 0.08, 0.55);
      } else {
        p.visible = false;
      }
    }

    // Animate live Rift Battery energy bars
    const batPct = cState.batteryCapacity > 0
      ? Math.max(0.06, Math.min(1, cState.battery / cState.batteryCapacity))
      : 0.08;
    for (let i = 0; i < batteryBarRefs.current.length; i++) {
      const b = batteryBarRefs.current[i];
      if (!b) continue;
      b.scale.y = batPct;
      b.position.y = 0.17 + 0.33 * batPct;
    }

    // Pulse Aether Lift Balloon buoyancy cores (faster when climbing!)
    const climbBoost = cState.vy > 0.6 ? 1.38 : 1.0;
    for (let i = 0; i < balloonCoreRefs.current.length; i++) {
      const core = balloonCoreRefs.current[i];
      if (!core) continue;
      const pulse = (0.92 + Math.sin(t * 7.5 + i * 1.4) * 0.16) * climbBoost;
      core.scale.set(pulse, pulse, pulse);
      core.rotation.y = t * 2.2 + i;
    }

    // Spin Rotary Mining Drill augers & flare plasma cutter rim when RMB is active!
    for (let i = 0; i < drillSpinRefs.current.length; i++) {
      const ds = drillSpinRefs.current[i];
      if (ds) ds.rotation.z = cState.drillSpinAngle;
    }
    for (let i = 0; i < drillGlowRefs.current.length; i++) {
      const dg = drillGlowRefs.current[i];
      if (!dg) continue;
      const gScale = cState.drilling ? 1.06 + Math.sin(t * 44 + i) * 0.09 : 1.0;
      dg.scale.set(gScale, gScale, gScale);
    }

    // Track live Mounted Pulse Cannon aim yaw, pitch & barrel kick recoil!
    for (let i = 0; i < turretHeadRefs.current.length; i++) {
      const th = turretHeadRefs.current[i];
      if (th) th.rotation.y = cState.turretAimYaw;
    }
    for (let i = 0; i < turretBarrelsRefs.current.length; i++) {
      const tb = turretBarrelsRefs.current[i];
      if (!tb) continue;
      tb.rotation.x = Math.max(-0.42, Math.min(0.55, cState.turretAimPitch));
      tb.position.z = -0.34 + cState.turretRecoil * 0.14;
    }

    // Toggle pooled headlights SpotLight + twin volumetric cones cleanly (zero React re-renders!)
    if (headlightGroupRef.current) {
      headlightGroupRef.current.visible = cState.headlightsOn;
    }
    if (spotLightRef.current) {
      spotLightRef.current.intensity = cState.headlightsOn ? 38 : 0;
      spotLightRef.current.target = spotTargetObj.current;
    }
  });

  // Reset ref lists cleanly per mounted assembly
  wheelSpinRefs.current = [];
  wheelSteerRefs.current = [];
  plumeRefs.current = [];
  batteryBarRefs.current = [];
  balloonCoreRefs.current = [];
  drillSpinRefs.current = [];
  drillGlowRefs.current = [];
  turretHeadRefs.current = [];
  turretBarrelsRefs.current = [];
  const frontZ = -Math.max(2.2, assembly.halfLength - 0.15);

  return (
    <group
      ref={groupRef}
      position={[assembly.originX, assembly.originY, assembly.originZ]}
      rotation={[0, assembly.originRotY, 0]}>
      {/* Single pooled vehicle headlight SpotLight + volumetric twin light cones pointing -Z */}
      <group ref={headlightGroupRef} position={[0, 0.78, frontZ]}>
        <primitive object={spotTargetObj.current} position={[0, -0.5, -18]} />
        <spotLight
          ref={spotLightRef}
          color="#fef3c7"
          intensity={38}
          distance={34}
          angle={0.56}
          penumbra={0.62}
          decay={1.4}
          castShadow={false}
        />
        <mesh position={[-0.78, -0.04, -5.2]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[2.1, 10.2, 12, 1, true]} />
          <meshBasicMaterial
            color="#fef9c3"
            transparent
            opacity={0.11}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0.78, -0.04, -5.2]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[2.1, 10.2, 12, 1, true]} />
          <meshBasicMaterial
            color="#fef9c3"
            transparent
            opacity={0.11}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {assembly.parts.map((part, idx) => {
        const isFront = part.lz < -0.1;
        return (
          <group
            key={part.id}
            position={[part.lx, part.ly, part.lz]}
            rotation={[0, part.rotY, 0]}>
            {isContraptionPiece(part.type) ? (
              <ContraptionPieceVisual
                type={part.type}
                theme={part.theme}
                hpRatio={part.hp / Math.max(1, part.maxHp)}
                wheelSpinRef={
                  part.type === 'power_wheel'
                    ? (el) => { wheelSpinRefs.current[idx] = { el, front: isFront }; }
                    : undefined
                }
                wheelSteerRef={
                  part.type === 'power_wheel'
                    ? (el) => { wheelSteerRefs.current[idx] = { el, front: isFront }; }
                    : undefined
                }
                plumeRef={
                  part.type === 'rocket_thruster'
                    ? (el) => { plumeRefs.current[idx] = el; }
                    : undefined
                }
                batteryFillRef={
                  part.type === 'rift_battery'
                    ? (el) => { batteryBarRefs.current[idx] = el; }
                    : undefined
                }
                balloonCoreRef={
                  part.type === 'lift_balloon'
                    ? (el) => { balloonCoreRefs.current[idx] = el; }
                    : undefined
                }
                drillSpinRef={
                  part.type === 'mining_drill'
                    ? (el) => { drillSpinRefs.current[idx] = el; }
                    : undefined
                }
                drillGlowRef={
                  part.type === 'mining_drill'
                    ? (el) => { drillGlowRefs.current[idx] = el; }
                    : undefined
                }
                turretHeadRef={
                  part.type === 'vehicle_turret'
                    ? (el) => { turretHeadRefs.current[idx] = el; }
                    : undefined
                }
                turretBarrelsRef={
                  part.type === 'vehicle_turret'
                    ? (el) => { turretBarrelsRefs.current[idx] = el; }
                    : undefined
                }
              />
            ) : renderAuxPart ? (
              renderAuxPart(part)
            ) : null}
          </group>
        );
      })}
    </group>
  );
});
