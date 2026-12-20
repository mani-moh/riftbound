import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import { BUILD_THEMES } from '../constants';
import {
  createBrushedGunmetalPBR,
  createConcreteBarrierTexture,
  createCargoContainerTexture,
  createHexArmorTexture,
  createRoadTexture,
  getBuildThemePBR,
} from '../procedural';
import type { SalvageArchetypeId } from '../systems/salvageEngine';
import type { BiomeDef, BuildPieceType, BuildTheme } from '../types';
import { ArchitecturalPieceVisual, isArchitecturalPiece } from './architecturalKit';
import { isPowerPiece, PowerPieceVisual } from './powerKit';
import { ContraptionPieceVisual, isContraptionPiece } from './contraptionKit';
import type { PowerStatus } from '../systems/powerGridEngine';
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

let _sharedEnemyHexTex: ReturnType<typeof createHexArmorTexture> | null = null;
function getEnemyHexTex() {
  if (!_sharedEnemyHexTex) {
    _sharedEnemyHexTex = createHexArmorTexture('#ffffff');
  }
  return _sharedEnemyHexTex;
}

let _sharedFurnaceMetalPBR: ReturnType<typeof createBrushedGunmetalPBR> | null = null;
function getFurnaceMetalPBR() {
  if (!_sharedFurnaceMetalPBR) {
    _sharedFurnaceMetalPBR = createBrushedGunmetalPBR('#9aa5b4');
  }
  return _sharedFurnaceMetalPBR;
}

let _sharedFurnaceBrickPBR: ReturnType<typeof createConcreteBarrierTexture> | null = null;
function getFurnaceBrickPBR() {
  if (!_sharedFurnaceBrickPBR) {
    _sharedFurnaceBrickPBR = createConcreteBarrierTexture();
  }
  return _sharedFurnaceBrickPBR;
}

let _sharedArcaneObsidianMat: THREE.Material | null = null;
function getSharedArcaneObsidianMat(): THREE.Material {
  if (!_sharedArcaneObsidianMat) {
    const obsPBR = getBuildThemePBR('Obsidian');
    _sharedArcaneObsidianMat = new THREE.MeshPhysicalMaterial({
      color: '#2e164a',
      map: obsPBR.map,
      normalMap: obsPBR.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: obsPBR.roughnessMap,
      roughness: 1.0,
      metalness: 0.72,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.65,
    });
  }
  return _sharedArcaneObsidianMat;
}

let _sharedFurnaceMats: {
  kiln: THREE.Material;
  iron: THREE.Material;
  brass: THREE.Material;
  steel: THREE.Material;
} | null = null;
function getSharedFurnaceMats() {
  if (!_sharedFurnaceMats) {
    const metalPBR = getFurnaceMetalPBR();
    const brickPBR = getFurnaceBrickPBR();
    _sharedFurnaceMats = {
      kiln: new THREE.MeshPhysicalMaterial({
        color: '#4b5563',
        map: brickPBR.map,
        normalMap: brickPBR.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: brickPBR.roughnessMap,
        roughness: 1.0,
        metalness: 0.35,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45,
        envMapIntensity: 0.95,
      }),
      iron: makePhysicalPBRMat('#2a3441', metalPBR, {
        metalness: 0.92,
        clearcoat: 0.42,
        clearcoatRoughness: 0.22,
        normalScale: 0.95,
        envMapIntensity: 1.5,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: '#d99b38',
        metalness: 0.95,
        roughness: 0.22,
        clearcoat: 0.55,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.6,
      }),
      steel: makePhysicalPBRMat('#cbd5e1', metalPBR, {
        metalness: 0.92,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        normalScale: 0.9,
        envMapIntensity: 1.55,
      }),
    };
  }
  return _sharedFurnaceMats;
}

let _sharedGlassMat: THREE.Material | null = null;
function getSharedGlassMat(): THREE.Material {
  if (!_sharedGlassMat) {
    _sharedGlassMat = makePhysicalGlassMat('#7dd3fc', 0.34);
  }
  return _sharedGlassMat;
}

const _themeMatCache = new Map<string, THREE.Material>();
function getBuildThemeMat(theme: BuildTheme, damaged = false): THREE.Material {
  const key = damaged ? `${theme}_dmg` : theme;
  let m = _themeMatCache.get(key);
  if (!m) {
    const th = BUILD_THEMES[theme];
    const pbr = getBuildThemePBR(theme);
    const isClockwork = theme === 'Clockwork';
    const isNeon = theme === 'Neon';
    const isObsidian = theme === 'Obsidian';
    const isCrystal = theme === 'Crystal';
    const tintHex = damaged
      ? '#9e6b6b'
      : isClockwork
        ? '#ffd9a8'
        : isObsidian
          ? '#d8b4fe'
          : isCrystal
            ? '#e0f7ff'
            : '#ffffff';
    m = new THREE.MeshPhysicalMaterial({
      color: tintHex,
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(isCrystal ? 0.5 : 1.0, isCrystal ? 0.5 : 1.0),
      roughnessMap: pbr.roughnessMap,
      roughness: 1.0,
      metalness: isClockwork ? 0.88 : isObsidian ? 0.72 : th.metal,
      clearcoat: isCrystal ? 1.0 : isObsidian ? 0.88 : isNeon ? 0.72 : isClockwork ? 0.58 : 0.12,
      clearcoatRoughness: isCrystal ? 0.05 : isObsidian ? 0.09 : isNeon ? 0.12 : isClockwork ? 0.18 : 0.55,
      emissive: damaged ? '#7f1d1d' : isNeon ? '#0891b2' : isObsidian ? '#4c1d95' : isCrystal ? '#7e22ce' : '#000000',
      emissiveIntensity: damaged ? 0.22 : isNeon ? 0.16 : isObsidian ? 0.14 : isCrystal ? 0.18 : 0,
      envMapIntensity: isCrystal ? 1.85 : isObsidian ? 1.62 : isClockwork ? 1.55 : isNeon ? 1.48 : 0.9,
    });
    _themeMatCache.set(key, m);
  }
  return m;
}

/** Shared immutable high-craft geometries created ONCE at module load (InstancedMesh & 60fps safe!). */
export const SHARED_GEOM = {
  box1: new THREE.BoxGeometry(1, 1, 1),
  unitPlane: new THREE.PlaneGeometry(1, 1),
  circleDisc: new THREE.CircleGeometry(1, 16),
  trunkCyl: new THREE.CylinderGeometry(0.24, 0.44, 1, 7),
  canopyCone: new THREE.ConeGeometry(1, 1, 7),
  crystalOcta: new THREE.OctahedronGeometry(1, 0),
  rockDodeca: new THREE.DodecahedronGeometry(1, 0),
  gearCyl: new THREE.CylinderGeometry(1, 1, 0.35, 12),
  pillarCyl: new THREE.CylinderGeometry(0.55, 0.72, 1, 10),
  barrelCyl: new THREE.CylinderGeometry(0.46, 0.46, 1, 16),
  ringUnit: new THREE.RingGeometry(0.75, 1.0, 20),
  tracerCyl: new THREE.BoxGeometry(0.06, 0.06, 1),
  // High-craft beveled/chamfered enemy silhouette pieces (zero sharp cubes!)
  eTorso: createChamferPlate(0.66, 0.76, 0.38, 0.24, 0.045),
  eChestPlate: createChamferPlate(0.58, 0.42, 0.44, 0.28, 0.04),
  eBackpack: getCachedRoundedBox(0.46, 0.54, 0.24, 0.04, 2),
  eHead: getCachedRoundedBox(0.38, 0.36, 0.38, 0.06, 2),
  eVisor: getCachedRoundedBox(0.33, 0.1, 0.08, 0.02, 2),
  eShoulder: createChamferPlate(0.28, 0.26, 0.34, 0.3, 0.035),
  eArm: getCachedRoundedBox(0.18, 0.62, 0.18, 0.038, 2),
  eLeg: getCachedRoundedBox(0.21, 0.72, 0.23, 0.04, 2),
  eKnee: createChamferPlate(0.22, 0.16, 0.22, 0.28, 0.028),
  eBoot: createChamferPlate(0.23, 0.15, 0.3, 0.26, 0.026),
  eDroneSphere: new THREE.OctahedronGeometry(0.6, 2),
  eWing: createBeveledExtrude([
    [-0.82, -0.06], [0.82, -0.06], [0.68, 0.18], [-0.68, 0.18],
  ], 0.08, 0.015, 0.015, 2, false),
  eShield: createChamferPlate(0.68, 1.14, 0.09, 0.22, 0.024),
  // Hero Hover-Skiff & Station sculpted pieces
  skiffHull: createBeveledExtrude([
    [-1.12, -1.9], [1.12, -1.9], [1.28, 0.5], [1.02, 2.05], [-1.02, 2.05], [-1.28, 0.5],
  ], 0.46, 0.09, 0.09, 2, false),
  skiffNose: createBeveledExtrude([
    [-0.92, -0.45], [0.92, -0.45], [0.68, 0.42], [-0.68, 0.42],
  ], 0.28, 0.06, 0.06, 2, false),
  skiffPontoon: getCachedRoundedBox(0.46, 0.4, 3.08, 0.08, 2),
  skiffCanopy: createBeveledExtrude([
    [-0.72, -0.78], [0.72, -0.78], [0.58, 0.85], [-0.58, 0.85],
  ], 0.46, 0.1, 0.1, 2, false),
  skiffFin: createBeveledExtrude([
    [-0.45, -0.35], [0.45, -0.35], [0.35, 0.38], [-0.1, 0.38],
  ], 0.12, 0.025, 0.025, 2, true),
  skiffRollbar: createCableTube([
    [-0.68, 0.28, 0.42],
    [-0.62, 0.82, 0.28],
    [0.62, 0.82, 0.28],
    [0.68, 0.28, 0.42],
  ], 0.042, 16, 8),
  thrusterBell: getCachedLathe('thruster_bell', COMMON_PROFILES.thrusterBell, 14, 'z'),
  turretBase: getCachedLathe('turret_base', COMMON_PROFILES.turretBase, 16, 'y'),
  turretHead: getCachedRoundedBox(0.68, 0.46, 0.86, 0.07, 2),
  crateBody: getCachedRoundedBox(1.6, 0.82, 1.05, 0.06, 2),
  roundedUnit: getCachedRoundedBox(1, 1, 1, 0.08, 2),
  // High-craft sculpted Blast Furnace pieces (strictly assetKit.ts, ZERO raw BoxGeometry!)
  furnacePlinth: getCachedRoundedBox(2.26, 0.34, 1.98, 0.07, 2),
  furnaceKiln: getCachedRoundedBox(1.88, 1.62, 1.62, 0.16, 2),
  furnaceHood: createBeveledExtrude([
    [-0.98, -0.34], [0.98, -0.34], [0.68, 0.34], [-0.68, 0.34],
  ], 1.68, 0.09, 0.09, 2, false),
  furnaceChimney: getCachedLathe(
    'furnace_chimney',
    [
      [0.48, 0],
      [0.42, 0.18],
      [0.34, 0.5],
      [0.32, 0.92],
      [0.44, 1.04],
      [0.44, 1.16],
      [0.3, 1.24],
    ],
    16,
    'y',
  ),
  furnaceFuelTank: getCachedLathe(
    'furnace_fuel_tank',
    [
      [0.02, 0],
      [0.24, 0.06],
      [0.26, 0.2],
      [0.26, 0.96],
      [0.22, 1.08],
      [0.02, 1.14],
    ],
    14,
    'y',
  ),
  furnaceFuelPipe: createCableTube(
    [
      [1.04, 0.88, 0.08],
      [1.18, 1.12, 0.18],
      [0.98, 1.28, 0.42],
      [0.72, 1.14, 0.54],
    ],
    0.06,
    14,
    8,
  ),
  furnaceGrateBar: getCachedRoundedBox(0.92, 0.055, 0.075, 0.015, 1),
  furnaceArchFrame: createBeveledExtrude([
    [-0.56, -0.44], [0.56, -0.44], [0.56, 0.22], [0.36, 0.44], [-0.36, 0.44], [-0.56, 0.22],
  ], 0.12, 0.025, 0.025, 2, false),
  // High-craft sculpted Anvil Reforger pieces (strictly assetKit.ts, ZERO raw BoxGeometry!)
  anvilBaseBlock: getCachedRoundedBox(1.12, 0.54, 0.86, 0.08, 2),
  anvilIronBand: getCachedRoundedBox(1.18, 0.1, 0.92, 0.025, 1),
  anvilBody: createBeveledExtrude([
    [-0.46, 0.0],
    [0.44, 0.0],
    [0.34, 0.16],
    [0.2, 0.26],
    [0.26, 0.46],
    [0.62, 0.52],
    [0.86, 0.48],
    [0.54, 0.34],
    [0.36, 0.52],
    [-0.48, 0.52],
    [-0.64, 0.48],
    [-0.64, 0.38],
    [-0.36, 0.32],
    [-0.24, 0.22],
  ], 0.34, 0.032, 0.032, 2, false),
  anvilHammerHead: createBeveledExtrude([
    [-0.08, -0.055],
    [0.08, -0.055],
    [0.105, -0.02],
    [0.105, 0.02],
    [0.08, 0.055],
    [-0.08, 0.055],
    [-0.105, 0.02],
    [-0.105, -0.02],
  ], 0.22, 0.014, 0.014, 2, true),
  quenchBarrel: getCachedLathe(
    'quench_barrel',
    [
      [0.02, 0.0],
      [0.32, 0.02],
      [0.38, 0.34],
      [0.36, 0.72],
      [0.39, 0.8],
      [0.32, 0.8],
      [0.29, 0.68],
    ],
    16,
    'y',
  ),
  anvilTongsCable: createCableTube(
    [
      [-0.42, 0.56, 0.42],
      [-0.28, 0.72, 0.44],
      [-0.12, 0.56, 0.38],
    ],
    0.022,
    10,
    7,
  ),
  // High-craft sculpted Chemistry / Brewing Lab pieces (strictly assetKit.ts, ZERO raw BoxGeometry!)
  brewBenchTop: getCachedRoundedBox(2.38, 0.14, 1.32, 0.05, 2),
  brewBenchBase: getCachedRoundedBox(2.14, 0.78, 1.12, 0.08, 2),
  brewFlaskTall: getCachedLathe(
    'brew_flask_tall',
    [
      [0.01, 0.0],
      [0.26, 0.02],
      [0.28, 0.1],
      [0.14, 0.4],
      [0.09, 0.52],
      [0.09, 0.74],
      [0.13, 0.78],
      [0.10, 0.8],
    ],
    18,
    'y',
  ),
  brewFlaskBulb: getCachedLathe(
    'brew_flask_bulb',
    [
      [0.01, 0.0],
      [0.18, 0.02],
      [0.24, 0.18],
      [0.21, 0.34],
      [0.08, 0.44],
      [0.08, 0.62],
      [0.115, 0.66],
      [0.09, 0.68],
    ],
    18,
    'y',
  ),
  brewBurnerStand: getCachedLathe(
    'brew_burner_stand',
    [
      [0.24, 0.0],
      [0.22, 0.06],
      [0.12, 0.12],
      [0.1, 0.24],
      [0.2, 0.28],
    ],
    14,
    'y',
  ),
  brewCoilA: createCableTube(
    [
      [-0.68, 1.66, 0.02],
      [-0.45, 1.98, 0.16],
      [-0.18, 1.88, -0.06],
      [0.0, 1.62, 0.04],
    ],
    0.032,
    18,
    8,
  ),
  brewCoilB: createCableTube(
    [
      [0.0, 1.56, 0.0],
      [0.26, 1.84, -0.14],
      [0.52, 1.76, 0.12],
      [0.7, 1.56, 0.02],
    ],
    0.032,
    18,
    8,
  ),
  brewRailBar: getCachedRoundedBox(2.26, 0.08, 0.08, 0.02, 1),
  // High-craft sculpted Arcane Enchanting Table pieces (strictly assetKit.ts, ZERO raw BoxGeometry!)
  arcaneBasePlinth: getCachedRoundedBox(1.86, 0.28, 1.86, 0.08, 2),
  arcanePedestal: createChamferPlate(1.38, 1.38, 0.74, 0.28, 0.08),
  arcaneAltarTop: createChamferPlate(1.64, 1.64, 0.22, 0.26, 0.05),
  arcaneGoldCorner: createChamferPlate(0.32, 0.32, 0.84, 0.3, 0.03),
  arcaneCrystalCore: getCachedLathe(
    'arcane_crystal_core',
    [
      [0.01, 0.0],
      [0.24, 0.14],
      [0.32, 0.44],
      [0.18, 0.76],
      [0.01, 0.92],
    ],
    8,
    'y',
  ),
  arcaneCodexCover: getCachedRoundedBox(0.56, 0.08, 0.4, 0.025, 2),
  arcaneCodexSpine: getCachedRoundedBox(0.58, 0.095, 0.09, 0.02, 1),
  arcaneConduit: createCableTube(
    [
      [-0.62, 0.26, 0.62],
      [-0.52, 0.68, 0.52],
      [-0.3, 1.02, 0.3],
    ],
    0.036,
    12,
    7,
  ),
  // High-craft sculpted Loom / Exo-Armor Tailor pieces (strictly assetKit.ts, ZERO raw BoxGeometry!)
  loomPlinth: getCachedRoundedBox(2.14, 0.24, 1.32, 0.06, 2),
  loomArchSide: getCachedRoundedBox(0.22, 1.66, 0.34, 0.05, 2),
  loomCrown: createChamferPlate(2.04, 0.22, 0.38, 0.26, 0.04),
  loomShuttle: getCachedRoundedBox(1.56, 0.075, 0.14, 0.02, 1),
  loomSpool: getCachedLathe(
    'loom_spool',
    [
      [0.24, 0.0],
      [0.24, 0.06],
      [0.14, 0.1],
      [0.14, 0.44],
      [0.24, 0.48],
      [0.24, 0.54],
    ],
    16,
    'y',
  ),
  loomBustTorso: createBeveledExtrude([
    [-0.18, -0.26],
    [0.18, -0.26],
    [0.28, 0.12],
    [0.16, 0.28],
    [-0.16, 0.28],
    [-0.28, 0.12],
  ], 0.18, 0.04, 0.04, 2, false),
  loomBustHelm: getCachedLathe(
    'loom_bust_helm',
    [
      [0.01, 0.0],
      [0.13, 0.04],
      [0.16, 0.16],
      [0.12, 0.3],
      [0.01, 0.34],
    ],
    14,
    'y',
  ),
  loomFiberTubeL: createCableTube(
    [
      [-0.84, 0.72, 0.0],
      [-0.64, 1.38, 0.14],
      [-0.36, 1.56, 0.04],
      [-0.14, 1.32, 0.0],
    ],
    0.026,
    14,
    7,
  ),
  loomFiberTubeR: createCableTube(
    [
      [0.84, 0.72, 0.0],
      [0.64, 1.38, 0.14],
      [0.36, 1.56, 0.04],
      [0.14, 1.32, 0.0],
    ],
    0.026,
    14,
    7,
  ),
  // High-craft sculpted Destructible Salvage Prop geometries (strictly assetKit.ts, ZERO raw BoxGeometry!)
  salvCrateBody: getCachedRoundedBox(1.42, 0.96, 1.24, 0.08, 2),
  salvCrateSlat: getCachedRoundedBox(1.48, 0.14, 1.3, 0.025, 1),
  salvCrateLatch: createChamferPlate(0.32, 0.24, 0.1, 0.26, 0.02),
  salvChassisHull: createBeveledExtrude([
    [-0.92, -0.34], [0.92, -0.34], [1.08, 0.06], [0.64, 0.44], [-0.52, 0.44], [-1.04, 0.08],
  ], 1.18, 0.06, 0.06, 2, false),
  salvChassisBeam: getCachedRoundedBox(1.92, 0.14, 0.16, 0.03, 1),
  salvConduitBox: getCachedRoundedBox(1.12, 1.38, 0.76, 0.08, 2),
  salvConduitCableA: createCableTube([
    [-0.4, 1.28, 0.18], [-0.72, 1.62, 0.26], [-0.88, 0.94, 0.16], [-0.62, 0.12, 0.06],
  ], 0.055, 14, 8),
  salvConduitCableB: createCableTube([
    [0.42, 1.24, -0.14], [0.76, 1.54, 0.04], [0.84, 0.72, 0.18], [0.58, 0.08, 0.1],
  ], 0.048, 14, 8),
  salvFossilBase: getCachedLathe('salv_fossil_base', [
    [0.01, 0.0], [1.18, 0.04], [1.04, 0.36], [0.68, 0.68], [0.22, 0.84], [0.01, 0.88],
  ], 12, 'y'),
  salvFossilRib: createCableTube([
    [-0.58, 0.22, 0.0], [-0.46, 0.86, 0.08], [0.0, 1.14, 0.0], [0.46, 0.86, -0.06], [0.58, 0.22, 0.0],
  ], 0.075, 14, 8),
  salvTimberLog: getCachedLathe('salv_timber_log', [
    [0.01, -0.78], [0.2, -0.76], [0.22, 0.0], [0.2, 0.76], [0.01, 0.78],
  ], 10, 'z'),
  salvPalletDeck: getCachedRoundedBox(1.64, 0.12, 1.62, 0.03, 1),
  salvGeodeBase: getCachedLathe('salv_geode_base', [
    [0.01, 0.0], [0.98, 0.04], [0.88, 0.38], [0.64, 0.56], [0.01, 0.52],
  ], 10, 'y'),
  salvGeodeShard: getCachedLathe('salv_geode_shard', [
    [0.01, 0.0], [0.28, 0.22], [0.24, 0.82], [0.01, 1.24],
  ], 7, 'y'),
  // High-craft sculpted Electronics Bench & Collector Drone geometries (strictly assetKit.ts, ZERO raw BoxGeometry!)
  elecDeskBase: getCachedRoundedBox(2.2, 0.78, 1.18, 0.08, 2),
  elecDeskTop: createChamferPlate(2.38, 1.34, 0.14, 0.24, 0.045),
  elecScopeFrame: getCachedRoundedBox(0.76, 0.52, 0.09, 0.028, 2),
  elecSolderBase: getCachedLathe('elec_solder_base', [
    [0.01, 0.0], [0.18, 0.02], [0.16, 0.1], [0.09, 0.18], [0.07, 0.42], [0.11, 0.48], [0.01, 0.52],
  ], 14, 'y'),
  elecSolderArm: createCableTube([
    [-0.78, 1.26, -0.18], [-0.62, 1.56, 0.08], [-0.34, 1.48, 0.18], [-0.14, 1.24, 0.08],
  ], 0.032, 14, 8),
  elecCableA: createCableTube([
    [-0.95, 0.94, 0.24], [-1.1, 1.22, 0.05], [-0.88, 1.34, -0.32], [-0.46, 1.22, -0.44],
  ], 0.028, 14, 7),
  elecCableB: createCableTube([
    [0.95, 0.94, 0.2], [1.08, 1.18, -0.04], [0.86, 1.36, -0.34], [0.46, 1.26, -0.44],
  ], 0.028, 14, 7),
  droneCoreShell: createChamferPlate(0.66, 0.66, 0.26, 0.3, 0.045),
  droneRotorShroud: getCachedLathe('drone_rotor_shroud', [
    [0.24, 0.0], [0.28, 0.02], [0.28, 0.1], [0.24, 0.12], [0.22, 0.1], [0.22, 0.02],
  ], 16, 'y'),
  droneArmStrut: getCachedRoundedBox(0.11, 0.06, 0.44, 0.015, 1),
  droneLaserCone: getCachedLathe('drone_laser_cone', [
    [0.01, 0.0], [0.06, 0.06], [0.11, 0.18], [0.13, 0.24],
  ], 12, 'y'),
  rampWedge: (() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setY(i, -0.46);
    }
    g.computeVertexNormals();
    return g;
  })(),
};

// Orient extruded horizontal hull/canopy shapes cleanly onto XZ plane
SHARED_GEOM.skiffHull.rotateX(Math.PI / 2);
SHARED_GEOM.skiffNose.rotateX(Math.PI / 2);
SHARED_GEOM.skiffCanopy.rotateX(Math.PI / 2);

const _stdMatCache = new Map<string, THREE.Material>();
const _basicMatCache = new Map<string, THREE.MeshBasicMaterial>();

function getStdMat(color: string, roughness = 0.42, metalness = 0.55): THREE.Material {
  const key = `${color}_${roughness}_${metalness}`;
  let m = _stdMatCache.get(key);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      color, roughness, metalness,
      clearcoat: metalness > 0.65 ? 0.35 : 0.08,
      clearcoatRoughness: 0.22,
      envMapIntensity: metalness > 0.5 ? 1.35 : 0.9,
    });
    _stdMatCache.set(key, m);
  }
  return m;
}

function getBasicMat(color: string): THREE.MeshBasicMaterial {
  let m = _basicMatCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    _basicMatCache.set(color, m);
  }
  return m;
}

export interface PropItem {
  x: number; z: number; h: number; r: number;
  kind: 'tree' | 'rock' | 'crystal' | 'gear' | 'pillar' | 'coral' | 'spire';
  color: string; accent: string;
}

export interface CargoItem {
  x: number; y: number; z: number; rotY: number;
  w: number; h: number; d: number; color: string;
}

export interface RoadSegment {
  x1: number; z1: number; x2: number; z2: number; width: number;
}

const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();

/** Batches 240+ multi-tier scenery props + secondary shards + contact shadows into ~9 draw calls! */
export const InstancedPropField = React.memo(function InstancedPropField({
  props, shadowTex, accentColor,
}: {
  props: PropItem[];
  shadowTex: THREE.CanvasTexture;
  accentColor: string;
}) {
  const trees = useMemo(() => props.filter((p) => p.kind === 'tree'), [props]);
  const crystals = useMemo(() => props.filter((p) => p.kind === 'crystal'), [props]);
  const gears = useMemo(() => props.filter((p) => p.kind === 'gear'), [props]);
  const rocks = useMemo(
    () => props.filter((p) => p.kind === 'rock' || p.kind === 'coral' || p.kind === 'spire' || p.kind === 'pillar'),
    [props],
  );

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopy1Ref = useRef<THREE.InstancedMesh>(null);
  const canopy2Ref = useRef<THREE.InstancedMesh>(null);
  const crystal1Ref = useRef<THREE.InstancedMesh>(null);
  const crystal2Ref = useRef<THREE.InstancedMesh>(null);
  const gearRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const shadowRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (trunkRef.current && canopy1Ref.current && canopy2Ref.current) {
      trees.forEach((p, i) => {
        _dummy.position.set(p.x, p.h * 0.35, p.z);
        _dummy.rotation.set(0, p.x * 0.7, 0);
        _dummy.scale.set(1, p.h * 0.7, 1);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(p.x, p.h * 0.62, p.z);
        _dummy.scale.set(p.r * 1.65, p.h * 0.48, p.r * 1.65);
        _dummy.updateMatrix();
        canopy1Ref.current!.setMatrixAt(i, _dummy.matrix);
        _tmpCol.set(p.color).multiplyScalar(0.86);
        canopy1Ref.current!.setColorAt(i, _tmpCol);

        _dummy.position.set(p.x, p.h * 0.9, p.z);
        _dummy.scale.set(p.r * 1.12, p.h * 0.44, p.r * 1.12);
        _dummy.updateMatrix();
        canopy2Ref.current!.setMatrixAt(i, _dummy.matrix);
        _tmpCol.set(p.color).multiplyScalar(1.12);
        canopy2Ref.current!.setColorAt(i, _tmpCol);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopy1Ref.current.instanceMatrix.needsUpdate = true;
      canopy2Ref.current.instanceMatrix.needsUpdate = true;
      if (canopy1Ref.current.instanceColor) canopy1Ref.current.instanceColor.needsUpdate = true;
      if (canopy2Ref.current.instanceColor) canopy2Ref.current.instanceColor.needsUpdate = true;
    }

    if (crystal1Ref.current && crystal2Ref.current) {
      crystals.forEach((p, i) => {
        _dummy.position.set(p.x, p.h * 0.46, p.z);
        _dummy.rotation.set(0.16 * Math.sin(p.x), p.z * 0.5, 0.1 * Math.cos(p.z));
        _dummy.scale.set(p.r * 0.78, p.h * 0.54, p.r * 0.78);
        _dummy.updateMatrix();
        crystal1Ref.current!.setMatrixAt(i, _dummy.matrix);
        _tmpCol.set(p.color); crystal1Ref.current!.setColorAt(i, _tmpCol);

        _dummy.position.set(p.x + p.r * 0.65, p.h * 0.28, p.z + p.r * 0.35);
        _dummy.rotation.set(0.42, p.x * 0.8, -0.34);
        _dummy.scale.set(p.r * 0.44, p.h * 0.34, p.r * 0.44);
        _dummy.updateMatrix();
        crystal2Ref.current!.setMatrixAt(i, _dummy.matrix);
        _tmpCol.set(p.accent); crystal2Ref.current!.setColorAt(i, _tmpCol);
      });
      crystal1Ref.current.instanceMatrix.needsUpdate = true;
      crystal2Ref.current.instanceMatrix.needsUpdate = true;
      if (crystal1Ref.current.instanceColor) crystal1Ref.current.instanceColor.needsUpdate = true;
      if (crystal2Ref.current.instanceColor) crystal2Ref.current.instanceColor.needsUpdate = true;
    }

    if (gearRef.current) {
      gears.forEach((p, i) => {
        _dummy.position.set(p.x, p.r * 1.25, p.z);
        _dummy.rotation.set(0, p.x * 0.5, Math.PI / 2);
        _dummy.scale.set(p.r * 1.45, 1, p.r * 1.45);
        _dummy.updateMatrix();
        gearRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      gearRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rockRef.current) {
      rocks.forEach((p, i) => {
        _dummy.position.set(p.x, p.h * 0.36, p.z);
        _dummy.rotation.set(0.08 * Math.sin(p.x), p.x * 0.9, 0);
        if (p.kind === 'spire' || p.kind === 'pillar') _dummy.scale.set(p.r * 0.95, p.h * 0.95, p.r * 0.95);
        else _dummy.scale.set(p.r * 1.22, p.h * 0.54, p.r * 1.05);
        _dummy.updateMatrix();
        rockRef.current!.setMatrixAt(i, _dummy.matrix);
        _tmpCol.set(p.color); rockRef.current!.setColorAt(i, _tmpCol);
      });
      rockRef.current.instanceMatrix.needsUpdate = true;
      if (rockRef.current.instanceColor) rockRef.current.instanceColor.needsUpdate = true;
    }

    if (shadowRef.current) {
      props.forEach((p, i) => {
        _dummy.position.set(p.x, 0.14 + (i % 5) * 0.004, p.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        const rad = p.r * 2.4;
        _dummy.scale.set(rad, rad, 1);
        _dummy.updateMatrix();
        shadowRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      shadowRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [props, trees, crystals, gears, rocks]);

  return (
    <group>
      {trees.length > 0 && (
        <>
          <instancedMesh ref={trunkRef} args={[SHARED_GEOM.trunkCyl, undefined, trees.length]} frustumCulled={false} receiveShadow>
            <meshStandardMaterial color="#4e3622" roughness={0.95} />
          </instancedMesh>
          <instancedMesh ref={canopy1Ref} args={[SHARED_GEOM.canopyCone, undefined, trees.length]} frustumCulled={false} receiveShadow>
            <meshStandardMaterial roughness={0.86} flatShading />
          </instancedMesh>
          <instancedMesh ref={canopy2Ref} args={[SHARED_GEOM.canopyCone, undefined, trees.length]} frustumCulled={false}>
            <meshStandardMaterial roughness={0.82} flatShading />
          </instancedMesh>
        </>
      )}
      {crystals.length > 0 && (
        <>
          <instancedMesh ref={crystal1Ref} args={[SHARED_GEOM.crystalOcta, undefined, crystals.length]} frustumCulled={false}>
            <meshPhysicalMaterial emissive={accentColor} emissiveIntensity={0.68} roughness={0.14} metalness={0.5} clearcoat={1.0} clearcoatRoughness={0.08} envMapIntensity={1.6} />
          </instancedMesh>
          <instancedMesh ref={crystal2Ref} args={[SHARED_GEOM.crystalOcta, undefined, crystals.length]} frustumCulled={false}>
            <meshPhysicalMaterial emissive={accentColor} emissiveIntensity={0.85} roughness={0.12} metalness={0.55} clearcoat={1.0} clearcoatRoughness={0.06} envMapIntensity={1.6} />
          </instancedMesh>
        </>
      )}
      {gears.length > 0 && (
        <instancedMesh ref={gearRef} args={[SHARED_GEOM.gearCyl, undefined, gears.length]} frustumCulled={false}>
          <meshPhysicalMaterial color="#b48342" metalness={0.9} roughness={0.24} clearcoat={0.4} envMapIntensity={1.5} />
        </instancedMesh>
      )}
      {rocks.length > 0 && (
        <instancedMesh ref={rockRef} args={[SHARED_GEOM.rockDodeca, undefined, rocks.length]} frustumCulled={false} receiveShadow>
          <meshStandardMaterial roughness={0.84} flatShading />
        </instancedMesh>
      )}
      {props.length > 0 && (
        <instancedMesh ref={shadowRef} args={[SHARED_GEOM.unitPlane, undefined, props.length]} frustumCulled={false}>
          <meshBasicMaterial map={shadowTex} transparent opacity={0.52} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </instancedMesh>
      )}
    </group>
  );
});

/** Batched corrugated industrial shipping containers with Sobel normalMap & roughnessMap! */
export const InstancedCargoContainers = React.memo(function InstancedCargoContainers({
  items, accentColor,
}: {
  items: CargoItem[];
  accentColor: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cargoTex = useMemo(() => createCargoContainerTexture('#cbd5e1', accentColor), [accentColor]);
  useEffect(() => () => cargoTex.dispose(), [cargoTex]);

  useEffect(() => {
    const inst = ref.current;
    if (!inst || items.length === 0) return;
    items.forEach((c, i) => {
      _dummy.position.set(c.x, c.y + c.h * 0.5, c.z);
      _dummy.rotation.set(0, c.rotY, 0);
      _dummy.scale.set(c.w, c.h, c.d);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
      _tmpCol.set(c.color); inst.setColorAt(i, _tmpCol);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[SHARED_GEOM.roundedUnit, undefined, items.length]} frustumCulled={false} receiveShadow>
      <meshStandardMaterial
        map={cargoTex.map}
        normalMap={cargoTex.normalMap}
        roughnessMap={cargoTex.roughnessMap}
        metalness={0.58}
        roughness={1.0}
        envMapIntensity={1.15}
      />
    </instancedMesh>
  );
});

/** Weathered sci-fi transit highway network with tire-wear roughnessMap & normalMap! */
export const RoadNetwork = React.memo(function RoadNetwork({
  roads, accentColor,
}: {
  roads: RoadSegment[];
  accentColor: string;
}) {
  const tex = useMemo(() => createRoadTexture(accentColor), [accentColor]);
  useEffect(() => () => tex.dispose(), [tex]);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);

  const lamps = useMemo(() => {
    const arr: Array<{ x: number; z: number; rotY: number }> = [];
    roads.forEach((r) => {
      const dx = r.x2 - r.x1; const dz = r.z2 - r.z1;
      const len = Math.hypot(dx, dz); const ang = Math.atan2(dx, dz);
      const nx = -dz / Math.max(1, len); const nz = dx / Math.max(1, len);
      const steps = Math.max(1, Math.floor(len / 72));
      for (let i = 1; i < steps; i++) {
        const t = i / steps; const side = i % 2 === 0 ? 1 : -1;
        arr.push({ x: r.x1 + dx * t + nx * (r.width * 0.5 + 1.8) * side, z: r.z1 + dz * t + nz * (r.width * 0.5 + 1.8) * side, rotY: ang });
      }
    });
    return arr;
  }, [roads]);

  useEffect(() => {
    if (poleRef.current && lampRef.current && lamps.length > 0) {
      lamps.forEach((l, i) => {
        _dummy.position.set(l.x, 3.8, l.z); _dummy.rotation.set(0, l.rotY, 0);
        _dummy.scale.set(0.32, 7.6, 0.32); _dummy.updateMatrix();
        poleRef.current!.setMatrixAt(i, _dummy.matrix);
        _dummy.position.set(l.x, 7.75, l.z); _dummy.scale.set(1.6, 0.24, 0.45);
        _dummy.updateMatrix(); lampRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      poleRef.current.instanceMatrix.needsUpdate = true;
      lampRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lamps]);

  return (
    <group>
      {roads.map((r, i) => {
        const dx = r.x2 - r.x1; const dz = r.z2 - r.z1;
        const len = Math.hypot(dx, dz); const ang = Math.atan2(dx, dz);
        const roadY = 0.02 + i * 0.014;
        return (
          <mesh key={i} position={[(r.x1 + r.x2) * 0.5, roadY, (r.z1 + r.z2) * 0.5]} rotation={[-Math.PI / 2, 0, ang]} receiveShadow>
            <planeGeometry args={[r.width, len]} />
            <meshStandardMaterial
              map={tex.map}
              normalMap={tex.normalMap}
              roughnessMap={tex.roughnessMap}
              roughness={1.0}
              metalness={0.22}
              polygonOffset
              polygonOffsetFactor={-1 - i * 0.25}
              polygonOffsetUnits={-2 - i}
            />
          </mesh>
        );
      })}
      {lamps.length > 0 && (
        <>
          <instancedMesh ref={poleRef} args={[SHARED_GEOM.roundedUnit, undefined, lamps.length]} frustumCulled={false}>
            <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.28} />
          </instancedMesh>
          <instancedMesh ref={lampRef} args={[SHARED_GEOM.roundedUnit, undefined, lamps.length]} frustumCulled={false}>
            <meshBasicMaterial color={accentColor} />
          </instancedMesh>
        </>
      )}
    </group>
  );
});

/** Authored multi-part 3D build silhouettes with chamfered/beveled/lathed hero pieces & PBR maps! */
export const BuildPieceVisual = React.memo(function BuildPieceVisual({
  type, theme, size, turretRef, doorOpen, hpRatio = 1, powerStatus,
}: {
  type: BuildPieceType;
  theme: BuildTheme;
  size: [number, number, number];
  turretRef?: (el: THREE.Group | null) => void;
  doorOpen?: boolean;
  hpRatio?: number;
  powerStatus?: PowerStatus;
}) {
  const th = BUILD_THEMES[theme];
  const damaged = hpRatio < 0.5;
  const matMain = getBuildThemeMat(theme, damaged);
  const matTrim = getStdMat('#0f172a', 0.34, 0.82);
  const matSteel = getStdMat('#64748b', 0.26, 0.88);
  const matAcc = getBasicMat(damaged ? '#fb7185' : th.accent);
  const matGlass = getSharedGlassMat();
  const spinRingRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (spinRingRef.current) {
      spinRingRef.current.rotation.y = t * 1.6;
      spinRingRef.current.rotation.x = Math.sin(t * 1.1) * 0.45;
    }
    if (flameRef.current) {
      const f = 0.92 + Math.sin(t * 18) * 0.14;
      flameRef.current.scale.set(f, 0.95 + Math.cos(t * 21) * 0.16, f);
    }
  });

  if (isArchitecturalPiece(type)) {
    return <ArchitecturalPieceVisual type={type} theme={theme} doorOpen={doorOpen} hpRatio={hpRatio} />;
  }
  if (isPowerPiece(type)) {
    return <PowerPieceVisual type={type} theme={theme} turretRef={turretRef} powerStatus={powerStatus} hpRatio={hpRatio} />;
  }
  if (isContraptionPiece(type)) {
    return <ContraptionPieceVisual type={type} theme={theme} hpRatio={hpRatio} />;
  }

  if (type === 'foundation') {
    return (
      <group>
        <mesh position={[0, size[1] * 0.5, 0]} material={matMain} receiveShadow><boxGeometry args={[size[0], size[1], size[2]]} /></mesh>
        <mesh position={[0, size[1] + 0.03, -size[2] * 0.48]} material={matTrim}><boxGeometry args={[size[0], 0.06, 0.16]} /></mesh>
        <mesh position={[0, size[1] + 0.03, size[2] * 0.48]} material={matTrim}><boxGeometry args={[size[0], 0.06, 0.16]} /></mesh>
        <mesh position={[-size[0] * 0.48, size[1] + 0.03, 0]} material={matTrim}><boxGeometry args={[0.16, 0.06, size[2] - 0.34]} /></mesh>
        <mesh position={[size[0] * 0.48, size[1] + 0.03, 0]} material={matTrim}><boxGeometry args={[0.16, 0.06, size[2] - 0.34]} /></mesh>
        {[-1, 1].map((sx) => [-1, 1].map((sz) => (
          <mesh key={`${sx}_${sz}`} geometry={SHARED_GEOM.roundedUnit} position={[sx * (size[0] * 0.42), size[1] + 0.055, sz * (size[2] * 0.42)]} scale={[0.45, 0.05, 0.45]} material={matSteel} />
        )))}
        <mesh position={[0, size[1] + 0.04, 0]} material={matAcc}><boxGeometry args={[size[0] * 0.22, 0.03, size[2] * 0.22]} /></mesh>
      </group>
    );
  }
  if (type === 'roof') {
    return (
      <group>
        <mesh position={[0, size[1] * 0.5, 0]} material={matMain} receiveShadow><boxGeometry args={[size[0], size[1], size[2]]} /></mesh>
        <mesh position={[0, size[1] + 0.08, -size[2] * 0.46]} material={matTrim}><boxGeometry args={[size[0], 0.16, 0.24]} /></mesh>
        <mesh position={[0, size[1] + 0.08, size[2] * 0.46]} material={matTrim}><boxGeometry args={[size[0], 0.16, 0.24]} /></mesh>
        {[-0.95, 0.95].map((ox, i) => (
          <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[ox, size[1] + 0.05, 0]} scale={[1.25, 0.06, size[2] * 0.68]} material={matSteel} />
        ))}
        <mesh position={[0, size[1] + 0.06, 0]} material={matAcc}><boxGeometry args={[0.24, 0.04, size[2] * 0.72]} /></mesh>
      </group>
    );
  }
  if (type === 'wall') {
    return (
      <group>
        <mesh position={[0, size[1] * 0.5, 0]} material={matMain} castShadow receiveShadow><boxGeometry args={[size[0], size[1], size[2]]} /></mesh>
        <mesh position={[0, 0.18, 0]} material={matTrim}><boxGeometry args={[size[0] + 0.06, 0.36, size[2] + 0.12]} /></mesh>
        <mesh position={[0, size[1] - 0.16, 0]} material={matTrim}><boxGeometry args={[size[0] + 0.06, 0.32, size[2] + 0.12]} /></mesh>
        {[-size[0] * 0.46, 0, size[0] * 0.46].map((rx, i) => (
          <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[rx, size[1] * 0.5, 0]} scale={[i === 1 ? 0.16 : 0.32, size[1] + 0.02, size[2] + (i === 1 ? 0.08 : 0.2)]} material={i === 1 ? matSteel : matTrim} />
        ))}
        <mesh position={[0, size[1] * 0.65, -size[2] * 0.58]} material={matAcc}><boxGeometry args={[size[0] * 0.72, 0.09, 0.04]} /></mesh>
        <mesh position={[0, size[1] * 0.65, size[2] * 0.58]} material={matAcc}><boxGeometry args={[size[0] * 0.72, 0.09, 0.04]} /></mesh>
      </group>
    );
  }
  if (type === 'window') {
    return (
      <group>
        <mesh position={[0, 0.52, 0]} material={matMain} receiveShadow><boxGeometry args={[size[0], 1.04, size[2]]} /></mesh>
        <mesh position={[0, 1.06, 0]} material={matSteel}><boxGeometry args={[size[0] * 0.62, 0.08, size[2] + 0.24]} /></mesh>
        <mesh position={[0, size[1] - 0.35, 0]} material={matMain}><boxGeometry args={[size[0], 0.7, size[2]]} /></mesh>
        <mesh position={[-size[0] * 0.4, size[1] * 0.5, 0]} material={matTrim}><boxGeometry args={[0.8, size[1], size[2] + 0.12]} /></mesh>
        <mesh position={[size[0] * 0.4, size[1] * 0.5, 0]} material={matTrim}><boxGeometry args={[0.8, size[1], size[2] + 0.12]} /></mesh>
        <mesh position={[0, 1.78, 0]} material={matGlass}><boxGeometry args={[size[0] * 0.6, 1.48, 0.06]} /></mesh>
        <mesh position={[0, 1.78, 0]} material={matTrim}><boxGeometry args={[0.1, 1.5, 0.22]} /></mesh>
        <mesh position={[0, 1.78, 0]} material={matTrim}><boxGeometry args={[size[0] * 0.6, 0.09, 0.16]} /></mesh>
      </group>
    );
  }
  if (type === 'doorway') {
    return (
      <group>
        <mesh position={[-1.4, size[1] * 0.5, 0]} material={matMain} receiveShadow><boxGeometry args={[1.2, size[1], size[2]]} /></mesh>
        <mesh position={[1.4, size[1] * 0.5, 0]} material={matMain} receiveShadow><boxGeometry args={[1.2, size[1], size[2]]} /></mesh>
        <mesh position={[0, size[1] - 0.45, 0]} material={matMain}><boxGeometry args={[1.6, 0.9, size[2]]} /></mesh>
        <mesh position={[0, 0.05, 0]} material={matSteel}><boxGeometry args={[1.62, 0.1, size[2] + 0.28]} /></mesh>
        <mesh position={[0, 2.32, 0]} material={matTrim}><boxGeometry args={[1.76, 0.18, size[2] + 0.22]} /></mesh>
        <mesh position={[-0.78, 1.15, 0]} material={matAcc}><boxGeometry args={[0.08, 2.18, size[2] + 0.12]} /></mesh>
        <mesh position={[0.78, 1.15, 0]} material={matAcc}><boxGeometry args={[0.08, 2.18, size[2] + 0.12]} /></mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[1.12, 1.32, size[2] * 0.58]} scale={[0.18, 0.3, 0.08]} material={matTrim} />
        <mesh position={[1.12, 1.38, size[2] * 0.64]} material={matAcc}><boxGeometry args={[0.11, 0.11, 0.02]} /></mesh>
      </group>
    );
  }
  if (type === 'ramp') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.rampWedge} position={[0, size[1] * 0.5, 0]} scale={[size[0], size[1], size[2]]} material={matMain} receiveShadow />
        {[0, 1, 2, 3, 4, 5].map((si) => {
          const f = (si + 0.5) / 6;
          return <mesh key={si} position={[0, f * size[1] + 0.03, (0.5 - f) * size[2]]} material={matTrim}><boxGeometry args={[size[0] * 0.88, 0.06, 0.2]} /></mesh>;
        })}
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * size[0] * 0.48, size[1] * 0.52 + 0.42, 0]} rotation={[0.56, 0, 0]} material={matAcc}><boxGeometry args={[0.09, 0.07, Math.hypot(size[1], size[2]) * 0.96]} /></mesh>
            <mesh position={[side * size[0] * 0.48, 0.25, size[2] * 0.42]} material={matTrim}><cylinderGeometry args={[0.06, 0.07, 0.5, 8]} /></mesh>
            <mesh position={[side * size[0] * 0.48, size[1] + 0.22, -size[2] * 0.42]} material={matTrim}><cylinderGeometry args={[0.06, 0.07, 0.45, 8]} /></mesh>
          </group>
        ))}
      </group>
    );
  }
  if (type === 'pillar') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.pillarCyl} position={[0, size[1] * 0.5, 0]} scale={[size[0] * 0.9, size[1], size[2] * 0.9]} material={matMain} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.2, 0]} scale={[size[0] * 1.65, 0.4, size[2] * 1.65]} material={matTrim} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, size[1] - 0.18, 0]} scale={[size[0] * 1.65, 0.36, size[2] * 1.65]} material={matTrim} />
        <mesh position={[0, size[1] * 0.5, 0]} material={matAcc}><torusGeometry args={[size[0] * 0.62, 0.06, 8, 16]} /></mesh>
      </group>
    );
  }
  if (type === 'workbench') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.44, 0]} scale={[size[0] * 0.9, 0.88, size[2] * 0.84]} material={matTrim} />
        {[-0.55, 0.55].map((dx, i) => (
          <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[dx, 0.52, size[2] * 0.44]} scale={[0.72, 0.28, 0.07]} material={matSteel} />
        ))}
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.94, 0]} scale={[size[0], 0.14, size[2]]} material={matMain} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-0.78, 1.08, 0.22]} scale={[0.24, 0.18, 0.32]} material={matSteel} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.15, 1.38, -0.38]} rotation={[0.15, 0, 0]} scale={[1.46, 0.62, 0.08]} material={matTrim} />
        <mesh position={[0.15, 1.38, -0.32]} rotation={[0.15, 0, 0]} material={matAcc}><boxGeometry args={[1.32, 0.5, 0.03]} /></mesh>
      </group>
    );
  }
  if (type === 'turret') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.turretBase} material={matTrim} />
        {[0, 1, 2].map((li) => {
          const a = (li / 3) * Math.PI * 2;
          return <mesh key={li} geometry={SHARED_GEOM.roundedUnit} position={[Math.cos(a) * 0.62, 0.24, Math.sin(a) * 0.62]} rotation={[0, -a, -0.35]} scale={[0.48, 0.18, 0.24]} material={matSteel} />;
        })}
        <group ref={turretRef} position={[0, 1.24, 0]}>
          <mesh geometry={SHARED_GEOM.turretHead} material={matMain} />
          <mesh position={[-0.44, -0.02, 0.05]} rotation={[0, 0, Math.PI / 2]} material={matSteel}><cylinderGeometry args={[0.2, 0.2, 0.24, 14]} /></mesh>
          <mesh position={[-0.14, -0.02, -0.64]} rotation={[Math.PI / 2, 0, 0]} material={matTrim}><cylinderGeometry args={[0.06, 0.075, 0.74, 12]} /></mesh>
          <mesh position={[0.14, -0.02, -0.64]} rotation={[Math.PI / 2, 0, 0]} material={matTrim}><cylinderGeometry args={[0.06, 0.075, 0.74, 12]} /></mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.14, -0.44]} scale={[0.26, 0.12, 0.08]} material={matAcc} />
          <mesh position={[0, 0.29, -0.14]} material={matAcc}><sphereGeometry args={[0.11, 10, 10]} /></mesh>
        </group>
      </group>
    );
  }
  if (type === 'shield_gen') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.turretBase} scale={[1.05, 1.2, 1.05]} material={matTrim} />
        {[0, 1, 2].map((fi) => {
          const a = (fi / 3) * Math.PI * 2;
          return <mesh key={fi} geometry={SHARED_GEOM.skiffFin} position={[Math.cos(a) * 0.72, 0.85, Math.sin(a) * 0.72]} rotation={[0, -a, 0.18]} scale={[0.65, 1.45, 0.8]} material={matSteel} />;
        })}
        <mesh position={[0, 1.18, 0]} material={matMain}><cylinderGeometry args={[0.42, 0.56, 0.68, 14]} /></mesh>
        <mesh position={[0, 1.92, 0]}><octahedronGeometry args={[0.38, 1]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.9} /></mesh>
        <group ref={spinRingRef} position={[0, 1.92, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.64, 0.048, 8, 22]} /><meshBasicMaterial color="#22d3ee" /></mesh>
          <mesh rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[0.52, 0.036, 8, 20]} /><meshBasicMaterial color="#a855f7" /></mesh>
        </group>
      </group>
    );
  }
  if (type === 'hover_skiff') {
    return (
      <group position={[0, 0.52, 0]}>
        <mesh geometry={SHARED_GEOM.skiffHull} material={matMain} castShadow />
        <mesh geometry={SHARED_GEOM.skiffNose} position={[0, -0.02, -2.28]} material={matTrim} />
        <mesh position={[-0.64, 0.06, -2.74]}><boxGeometry args={[0.34, 0.1, 0.08]} /><meshBasicMaterial color="#fef08a" /></mesh>
        <mesh position={[0.64, 0.06, -2.74]}><boxGeometry args={[0.34, 0.1, 0.08]} /><meshBasicMaterial color="#fef08a" /></mesh>
        {/* Twin hull-mounted energy repeater cannons */}
        <mesh position={[-1.24, 0.18, -1.95]} rotation={[Math.PI / 2, 0, 0]} material={matSteel}><cylinderGeometry args={[0.075, 0.095, 1.35, 12]} /></mesh>
        <mesh position={[1.24, 0.18, -1.95]} rotation={[Math.PI / 2, 0, 0]} material={matSteel}><cylinderGeometry args={[0.075, 0.095, 1.35, 12]} /></mesh>
        <mesh position={[-1.24, 0.18, -2.66]}><torusGeometry args={[0.085, 0.024, 8, 12]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        <mesh position={[1.24, 0.18, -2.66]}><torusGeometry args={[0.085, 0.024, 8, 12]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        {/* Curved rollcage + physical clearcoat canopy glass */}
        <mesh geometry={SHARED_GEOM.skiffRollbar} material={matSteel} />
        <mesh geometry={SHARED_GEOM.skiffCanopy} position={[0, 0.44, -0.1]} material={matGlass} />
        {/* Beveled side pontoons & intake rings */}
        <mesh geometry={SHARED_GEOM.skiffPontoon} position={[-1.3, -0.05, 0.2]} material={matTrim} />
        <mesh geometry={SHARED_GEOM.skiffPontoon} position={[1.3, -0.05, 0.2]} material={matTrim} />
        <mesh position={[-1.3, -0.05, -1.36]}><torusGeometry args={[0.18, 0.04, 8, 14]} /><meshBasicMaterial color={th.accent} /></mesh>
        <mesh position={[1.3, -0.05, -1.36]}><torusGeometry args={[0.18, 0.04, 8, 14]} /><meshBasicMaterial color={th.accent} /></mesh>
        {/* Swept rear stabilizer fins & spoiler wing */}
        <mesh geometry={SHARED_GEOM.skiffFin} position={[-1.38, 0.44, 1.38]} material={matMain} />
        <mesh geometry={SHARED_GEOM.skiffFin} position={[1.38, 0.44, 1.38]} material={matMain} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.78, 1.56]} scale={[2.9, 0.11, 0.44]} material={matSteel} />
        <mesh position={[-1.3, -0.27, 0.2]} material={matAcc}><boxGeometry args={[0.28, 0.06, 2.5]} /></mesh>
        <mesh position={[1.3, -0.27, 0.2]} material={matAcc}><boxGeometry args={[0.28, 0.06, 2.5]} /></mesh>
        {/* Lathed rear thruster nozzle bells */}
        <mesh geometry={SHARED_GEOM.thrusterBell} position={[-0.6, 0.04, 2.26]} scale={1.1} material={matSteel} />
        <mesh geometry={SHARED_GEOM.thrusterBell} position={[0.6, 0.04, 2.26]} scale={1.1} material={matSteel} />
        <mesh position={[-0.6, 0.04, 2.48]} material={matAcc}><circleGeometry args={[0.22, 12]} /></mesh>
        <mesh position={[0.6, 0.04, 2.48]} material={matAcc}><circleGeometry args={[0.22, 12]} /></mesh>
      </group>
    );
  }
  if (type === 'solar_panel') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.12, 0]} scale={[1.6, 0.24, 1.4]} material={matTrim} />
        <mesh position={[0, 0.76, 0]} material={matSteel}><cylinderGeometry args={[0.14, 0.22, 1.15, 12]} /></mesh>
        <group position={[0, 1.38, 0]} rotation={[0.42, 0, 0]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} scale={[2.45, 0.12, 1.85]} material={matTrim} />
          <mesh position={[0, 0.075, 0]}>
            <boxGeometry args={[2.22, 0.04, 1.62]} />
            <meshPhysicalMaterial color="#0c4a6e" emissive="#0284c7" emissiveIntensity={0.42} metalness={0.92} roughness={0.1} clearcoat={1.0} clearcoatRoughness={0.05} envMapIntensity={1.8} />
          </mesh>
          {[-0.72, 0, 0.72].map((gx, i) => (
            <mesh key={i} position={[gx, 0.102, 0]} material={matSteel}><boxGeometry args={[0.045, 0.02, 1.62]} /></mesh>
          ))}
          <mesh position={[0, 0.102, 0]} material={matSteel}><boxGeometry args={[2.22, 0.02, 0.045]} /></mesh>
        </group>
        <mesh position={[0, 0.56, 0.58]} material={matAcc}><boxGeometry args={[0.24, 0.12, 0.08]} /></mesh>
      </group>
    );
  }
  if (type === 'healing_beacon') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.turretBase} scale={[0.92, 1.3, 0.92]} material={matTrim} />
        <mesh position={[0, 0.92, 0]} material={matMain}><cylinderGeometry args={[0.3, 0.48, 1.04, 12]} /></mesh>
        <group position={[0, 1.72, 0]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} scale={[0.18, 0.62, 0.18]}><meshBasicMaterial color="#4ade80" /></mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} scale={[0.62, 0.18, 0.18]}><meshBasicMaterial color="#4ade80" /></mesh>
        </group>
        <group ref={spinRingRef} position={[0, 1.72, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.62, 0.045, 8, 22]} /><meshBasicMaterial color="#34d399" /></mesh>
        </group>
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.1, 2.45, 24]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    );
  }
  if (type === 'loot_crate_storage') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.58, 0]} scale={[size[0], 1.16, size[2]]} material={matTrim} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.62, size[2] * 0.51]} scale={[size[0] * 0.86, 0.82, 0.08]} material={matMain} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-0.45, 0.64, size[2] * 0.56]} scale={[0.14, 0.34, 0.06]} material={matSteel} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.45, 0.64, size[2] * 0.56]} scale={[0.14, 0.34, 0.06]} material={matSteel} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 1.18, 0]} scale={[size[0] + 0.08, 0.09, size[2] + 0.08]} material={matSteel} />
        <mesh position={[0, 0.94, size[2] * 0.57]}><boxGeometry args={[0.85, 0.24, 0.04]} /><meshBasicMaterial color="#38bdf8" /></mesh>
      </group>
    );
  }
  if (type === 'laser_tripwire') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-1.65, 0.55, 0]} scale={[0.28, 1.1, 0.28]} material={matTrim} />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[1.65, 0.55, 0]} scale={[0.28, 1.1, 0.28]} material={matTrim} />
        <mesh position={[-1.65, 1.15, 0]} material={matAcc}><sphereGeometry args={[0.11, 10, 10]} /></mesh>
        <mesh position={[1.65, 1.15, 0]} material={matAcc}><sphereGeometry args={[0.11, 10, 10]} /></mesh>
        <mesh position={[0, 0.72, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.04, 0.04, 3.16, 8]} /><meshBasicMaterial color="#fb7185" transparent opacity={0.9} /></mesh>
        <mesh position={[0, 0.38, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.032, 0.032, 3.16, 8]} /><meshBasicMaterial color="#f59e0b" transparent opacity={0.85} /></mesh>
      </group>
    );
  }
  if (type === 'blast_furnace') {
    const fMats = getSharedFurnaceMats();
    return (
      <group>
        {/* Heavy beveled foundation plinth (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.furnacePlinth} position={[0, 0.17, 0]} material={fMats.iron} castShadow receiveShadow />
        {/* Chamfered refractory kiln body */}
        <mesh geometry={SHARED_GEOM.furnaceKiln} position={[0, 1.12, -0.06]} material={fMats.kiln} castShadow receiveShadow />
        {/* Beveled tapered exhaust hood */}
        <mesh geometry={SHARED_GEOM.furnaceHood} position={[0, 2.08, -0.06]} material={fMats.iron} castShadow />
        {/* Lathed smokestack chimney with stepped vent collar */}
        <mesh geometry={SHARED_GEOM.furnaceChimney} position={[-0.22, 2.34, -0.26]} material={fMats.iron} castShadow />
        <mesh position={[-0.22, 3.58, -0.26]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.055, 8, 16]} />
          <meshBasicMaterial color="#fb923c" />
        </mesh>
        {/* Beveled iron hearth frame + glowing animated ember core */}
        <mesh geometry={SHARED_GEOM.furnaceArchFrame} position={[0, 0.88, 0.78]} material={fMats.iron} />
        <mesh ref={flameRef} position={[0, 0.84, 0.73]}>
          <sphereGeometry args={[0.36, 12, 10]} />
          <meshBasicMaterial color="#fb923c" />
        </mesh>
        <mesh position={[0, 0.82, 0.74]}>
          <sphereGeometry args={[0.22, 10, 8]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        {/* Horizontal beveled iron grate bars across hearth */}
        {[-0.14, 0.0, 0.14].map((gy, idx) => (
          <mesh key={idx} geometry={SHARED_GEOM.furnaceGrateBar} position={[0, 0.86 + gy, 0.85]} material={fMats.iron} />
        ))}
        {/* Side pressurized fuel canister + curved fuel feed pipe */}
        <mesh geometry={SHARED_GEOM.furnaceFuelTank} position={[1.04, 0.34, 0.04]} material={fMats.brass} castShadow />
        <mesh geometry={SHARED_GEOM.furnaceFuelPipe} material={fMats.brass} />
        {/* Brass pressure dial & trim ring */}
        <mesh position={[0.56, 1.56, 0.78]} rotation={[Math.PI / 2, 0, 0]} material={fMats.brass}>
          <cylinderGeometry args={[0.14, 0.14, 0.08, 14]} />
        </mesh>
        <mesh position={[0.56, 1.56, 0.83]}>
          <circleGeometry args={[0.095, 14]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
      </group>
    );
  }
  if (type === 'brewing_lab') {
    const fMats = getSharedFurnaceMats();
    const flaskGlass = getSharedGlassMat();
    return (
      <group>
        {/* Chamfered stainless lab bench & reinforced lower cabinet (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.brewBenchBase} position={[0, 0.39, 0]} material={fMats.iron} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.brewBenchTop} position={[0, 0.85, 0]} material={fMats.steel} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.brewRailBar} position={[0, 0.96, -0.56]} material={fMats.brass} />
        {/* Brass burner stand & animated flame under central distillation flask */}
        <group position={[-0.68, 0.92, 0.02]}>
          <mesh geometry={SHARED_GEOM.brewBurnerStand} material={fMats.brass} />
          <mesh ref={flameRef} position={[0, 0.34, 0]}>
            <coneGeometry args={[0.11, 0.24, 10]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh geometry={SHARED_GEOM.brewFlaskTall} position={[0, 0.32, 0]} material={flaskGlass} />
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.17, 0.22, 0.26, 16]} />
            <meshPhysicalMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.25} roughness={0.08} metalness={0.1} clearcoat={1.0} transparent opacity={0.88} />
          </mesh>
        </group>
        {/* Center Emerald Reagent Flask */}
        <group position={[0, 0.92, 0.04]}>
          <mesh geometry={SHARED_GEOM.brewFlaskBulb} material={flaskGlass} />
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.185, 16, 12]} />
            <meshPhysicalMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.3} roughness={0.08} metalness={0.1} clearcoat={1.0} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <octahedronGeometry args={[0.06, 0]} />
            <meshBasicMaterial color="#a7f3d0" />
          </mesh>
        </group>
        {/* Right Magenta Catalyst Flask */}
        <group position={[0.7, 0.92, 0.02]}>
          <mesh geometry={SHARED_GEOM.brewFlaskBulb} scale={[0.95, 0.92, 0.95]} material={flaskGlass} />
          <mesh position={[0, 0.19, 0]}>
            <sphereGeometry args={[0.175, 16, 12]} />
            <meshPhysicalMaterial color="#e879f9" emissive="#d946ef" emissiveIntensity={1.3} roughness={0.08} metalness={0.1} clearcoat={1.0} transparent opacity={0.9} />
          </mesh>
        </group>
        {/* Curved copper condenser coils linking all 3 distillation flasks */}
        <mesh geometry={SHARED_GEOM.brewCoilA} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.brewCoilB} material={fMats.brass} />
        {/* Floating alchemy holo-ring */}
        <group ref={spinRingRef} position={[0, 1.88, 0.04]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.26, 0.022, 8, 20]} />
            <meshBasicMaterial color="#2dd4bf" />
          </mesh>
        </group>
      </group>
    );
  }
  if (type === 'electronics_bench') {
    const fMats = getSharedFurnaceMats();
    const matDeskGreen = getStdMat('#0f3d3e', 0.48, 0.35);
    return (
      <group>
        {/* Anti-static chamfered tech cabinet & tabletop (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.elecDeskBase} position={[0, 0.39, 0]} material={fMats.iron} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.elecDeskTop} position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]} material={fMats.steel} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.brewRailBar} position={[0, 0.94, 0.08]} scale={[0.92, 0.24, 5.2]} material={matDeskGreen} />
        {/* Dual beveled holographic circuit oscilloscopes */}
        <group position={[-0.44, 1.32, -0.44]} rotation={[0.16, 0.12, 0]}>
          <mesh geometry={SHARED_GEOM.elecScopeFrame} material={fMats.iron} castShadow />
          <mesh position={[0, 0, 0.052]}>
            <planeGeometry args={[0.64, 0.4]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.86} />
          </mesh>
        </group>
        <group position={[0.44, 1.32, -0.44]} rotation={[0.16, -0.12, 0]}>
          <mesh geometry={SHARED_GEOM.elecScopeFrame} material={fMats.iron} castShadow />
          <mesh position={[0, 0, 0.052]}>
            <planeGeometry args={[0.64, 0.4]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.84} />
          </mesh>
        </group>
        {/* Lathed articulated soldering arm + curved power cables */}
        <mesh geometry={SHARED_GEOM.elecSolderBase} position={[-0.78, 0.92, -0.18]} material={fMats.brass} castShadow />
        <mesh geometry={SHARED_GEOM.elecSolderArm} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.elecCableA} material={fMats.iron} />
        <mesh geometry={SHARED_GEOM.elecCableB} material={fMats.brass} />
        {/* Miniature rotating collector drone chassis on illuminated bench pad */}
        <mesh position={[0.04, 0.94, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.36, 18]} />
          <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
        <group ref={spinRingRef} position={[0.04, 1.24, 0.1]} scale={0.55}>
          <mesh geometry={SHARED_GEOM.droneCoreShell} rotation={[Math.PI / 2, 0, 0]} material={fMats.steel} />
          {[[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].map(([rx, rz], ri) => (
            <mesh key={ri} geometry={SHARED_GEOM.droneRotorShroud} position={[rx, 0.02, rz]} material={fMats.brass} />
          ))}
          <mesh position={[0, 0, -0.36]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshBasicMaterial color="#22d3ee" />
          </mesh>
        </group>
      </group>
    );
  }
  if (type === 'loom_tailor') {
    const fMats = getSharedFurnaceMats();
    const loomGlass = getSharedGlassMat();
    return (
      <group>
        {/* Chamfered nano-loom reinforced plinth (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.loomPlinth} position={[0, 0.12, 0]} material={fMats.iron} castShadow receiveShadow />
        {/* Dual chamfered loom gantry side columns + beveled crown */}
        <mesh geometry={SHARED_GEOM.loomArchSide} position={[-0.84, 1.07, -0.06]} material={fMats.steel} castShadow />
        <mesh geometry={SHARED_GEOM.loomArchSide} position={[0.84, 1.07, -0.06]} material={fMats.steel} castShadow />
        <mesh geometry={SHARED_GEOM.loomCrown} position={[0, 1.88, -0.06]} material={fMats.iron} castShadow />
        {/* Beveled laser-weave shuttle bar across gantry */}
        <mesh ref={flameRef} geometry={SHARED_GEOM.loomShuttle} position={[0, 1.48, 0.08]} material={fMats.brass} />
        <mesh position={[0, 1.44, 0.12]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 1.44, 8]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
        {/* Dual lathed carbon-fiber thread spools */}
        <group position={[-0.84, 0.28, 0.26]}>
          <mesh geometry={SHARED_GEOM.loomSpool} material={fMats.brass} castShadow />
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.175, 0.175, 0.3, 14]} />
            <meshPhysicalMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.75} roughness={0.28} metalness={0.5} clearcoat={0.6} />
          </mesh>
        </group>
        <group position={[0.84, 0.28, 0.26]}>
          <mesh geometry={SHARED_GEOM.loomSpool} material={fMats.brass} castShadow />
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.175, 0.175, 0.3, 14]} />
            <meshPhysicalMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={0.75} roughness={0.28} metalness={0.5} clearcoat={0.6} />
          </mesh>
        </group>
        {/* Curved braided fiber feed conduits linking spools to mannequin crown */}
        <mesh geometry={SHARED_GEOM.loomFiberTubeL} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.loomFiberTubeR} material={fMats.brass} />
        {/* Beveled holo-mannequin pedestal & armor silhouette */}
        <mesh position={[0, 0.34, 0]} material={fMats.iron}>
          <cylinderGeometry args={[0.38, 0.44, 0.22, 16]} />
        </mesh>
        <mesh position={[0, 0.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.38, 20]} />
          <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
        </mesh>
        <group ref={spinRingRef} position={[0, 0.96, 0]}>
          <mesh geometry={SHARED_GEOM.loomBustTorso} position={[0, 0, -0.09]} material={loomGlass} />
          <mesh geometry={SHARED_GEOM.loomBustHelm} position={[0, 0.32, 0]} material={loomGlass} />
          <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.38, 0.02, 8, 22]} />
            <meshBasicMaterial color="#22d3ee" />
          </mesh>
        </group>
      </group>
    );
  }
  if (type === 'arcane_table') {
    const fMats = getSharedFurnaceMats();
    const obsMat = getSharedArcaneObsidianMat();
    return (
      <group>
        {/* Chamfered obsidian foundation plinth (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.arcaneBasePlinth} position={[0, 0.14, 0]} material={obsMat} castShadow receiveShadow />
        {/* Beveled obsidian altar pedestal rotated upright */}
        <mesh geometry={SHARED_GEOM.arcanePedestal} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} material={obsMat} castShadow receiveShadow />
        {/* 4 beveled gold filigree corner brackets */}
        {[[-0.56, -0.56], [0.56, -0.56], [-0.56, 0.56], [0.56, 0.56]].map(([cx, cz], i) => (
          <mesh key={i} geometry={SHARED_GEOM.arcaneGoldCorner} position={[cx, 0.64, cz]} rotation={[Math.PI / 2, 0, 0]} material={fMats.brass} castShadow />
        ))}
        {/* Curved brass rune energy conduits rising into the altar crown */}
        {[0, 1, 2, 3].map((ci) => (
          <mesh key={ci} geometry={SHARED_GEOM.arcaneConduit} rotation={[0, (ci * Math.PI) / 2, 0]} material={fMats.brass} />
        ))}
        {/* Chamfered obsidian altar tabletop */}
        <mesh geometry={SHARED_GEOM.arcaneAltarTop} position={[0, 1.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={obsMat} castShadow receiveShadow />
        {/* Recessed glowing arcane inlay ring on altar surface */}
        <mesh position={[0, 1.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.64, 24]} />
          <meshBasicMaterial color="#c084fc" side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
        {/* Lathed clearcoat crystal resonance core rising from the altar */}
        <mesh ref={flameRef} geometry={SHARED_GEOM.arcaneCrystalCore} position={[0, 1.18, 0]}>
          <meshPhysicalMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={1.55}
            metalness={0.4}
            roughness={0.08}
            clearcoat={1.0}
            clearcoatRoughness={0.04}
            transparent
            opacity={0.9}
            envMapIntensity={1.9}
          />
        </mesh>
        {/* Hovering slowly-rotating arcane codex & thin orbiting rune ring */}
        <group ref={spinRingRef} position={[0, 1.88, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.68, 0.026, 8, 28]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh rotation={[Math.PI / 3, 0, Math.PI / 4]}>
            <torusGeometry args={[0.52, 0.018, 6, 24]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          <group position={[0, 0.14, 0]} rotation={[0.38, 0.25, 0]}>
            <mesh geometry={SHARED_GEOM.arcaneCodexCover} position={[0, 0, 0]} material={obsMat} castShadow />
            <mesh geometry={SHARED_GEOM.arcaneCodexSpine} position={[0, 0.01, -0.19]} material={fMats.brass} />
            <mesh position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.42, 0.28]} />
              <meshBasicMaterial color="#e879f9" transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }
  if (type === 'anvil_reforger') {
    const fMats = getSharedFurnaceMats();
    const timberMat = getBuildThemeMat('Timber');
    return (
      <group>
        {/* Reinforced chamfered timber-and-iron pedestal block (rests cleanly at Y = 0) */}
        <mesh geometry={SHARED_GEOM.anvilBaseBlock} position={[-0.28, 0.27, 0]} material={timberMat} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.anvilIronBand} position={[-0.28, 0.14, 0]} material={fMats.iron} />
        <mesh geometry={SHARED_GEOM.anvilIronBand} position={[-0.28, 0.42, 0]} material={fMats.iron} />
        {/* Sculpted beveled horn-and-heel steel anvil body */}
        <mesh geometry={SHARED_GEOM.anvilBody} position={[-0.22, 0.8, 0]} material={fMats.iron} castShadow receiveShadow />
        {/* Glowing tempered edge inlay along face */}
        <mesh geometry={SHARED_GEOM.anvilIronBand} position={[-0.28, 1.07, 0]} scale={[0.72, 0.3, 0.24]} material={fMats.brass} />
        {/* Beveled forging hammer resting across anvil face */}
        <group position={[-0.36, 1.13, 0.04]} rotation={[0.04, 0.42, 0.06]}>
          <mesh geometry={SHARED_GEOM.anvilHammerHead} position={[0.16, 0, 0]} material={fMats.iron} castShadow />
          <mesh position={[-0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={timberMat}>
            <cylinderGeometry args={[0.026, 0.032, 0.56, 10]} />
          </mesh>
        </group>
        {/* Curved iron forging tongs resting on pedestal rim */}
        <mesh geometry={SHARED_GEOM.anvilTongsCable} material={fMats.brass} />
        {/* Lathed quenching water barrel with emissive heat-shimmer rim */}
        <group position={[0.76, 0, 0.06]}>
          <mesh geometry={SHARED_GEOM.quenchBarrel} material={timberMat} castShadow receiveShadow />
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} material={fMats.iron}>
            <torusGeometry args={[0.37, 0.024, 6, 18]} />
          </mesh>
          <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} material={fMats.iron}>
            <torusGeometry args={[0.37, 0.024, 6, 18]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.3, 16]} />
            <meshPhysicalMaterial color="#0284c7" emissive="#22d3ee" emissiveIntensity={0.62} roughness={0.08} metalness={0.2} clearcoat={1.0} envMapIntensity={1.8} />
          </mesh>
          <mesh position={[0, 0.79, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.33, 0.022, 6, 18]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      </group>
    );
  }
  if (type === 'teleporter') {
    return (
      <group>
        <mesh position={[0, 0.14, 0]} material={matTrim}><cylinderGeometry args={[1.38, 1.6, 0.28, 12]} /></mesh>
        {[0, 1, 2, 3].map((pi) => {
          const a = (pi / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <group key={pi} position={[Math.cos(a) * 1.24, 0, Math.sin(a) * 1.24]}>
              <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.42, 0]} scale={[0.2, 0.62, 0.2]} material={matSteel} />
              <mesh position={[0, 0.78, 0]} material={matAcc}><octahedronGeometry args={[0.14, 0]} /></mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.78, 1.15, 22]} /><meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
        <mesh position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.72, 22]} /><meshBasicMaterial color="#0ea5e9" transparent opacity={0.44} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
    );
  }
  return (
    <group>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} material={matTrim}><ringGeometry args={[0.6, 0.92, 12]} /></mesh>
      <mesh position={[0, 0.14, 0]} rotation={[0.1, 0.4, Math.PI / 2]} material={getStdMat('#5c3a21', 0.92, 0)}><cylinderGeometry args={[0.09, 0.1, 1.05, 8]} /></mesh>
      <mesh position={[0, 0.14, 0]} rotation={[0.1, -0.8, Math.PI / 2]} material={getStdMat('#4b2e19', 0.92, 0)}><cylinderGeometry args={[0.09, 0.1, 1.05, 8]} /></mesh>
      {[0, 1, 2].map((ti) => {
        const a = (ti / 3) * Math.PI * 2;
        return <mesh key={ti} position={[Math.cos(a) * 0.34, 0.72, Math.sin(a) * 0.34]} rotation={[Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36]} material={matTrim}><cylinderGeometry args={[0.025, 0.032, 1.6, 8]} /></mesh>;
      })}
      <mesh position={[0, 0.88, 0]} material={matSteel}><cylinderGeometry args={[0.24, 0.18, 0.24, 12]} /></mesh>
      <mesh ref={flameRef} position={[0, 0.46, 0]}><coneGeometry args={[0.38, 0.74, 8]} /><meshBasicMaterial color="#f97316" /></mesh>
      <mesh position={[0, 0.36, 0]}><coneGeometry args={[0.2, 0.46, 7]} /><meshBasicMaterial color="#fde047" /></mesh>
    </group>
  );
});

/** Colossal orbiting Sky-Carrier floating high overhead with beveled armor decks & turned thrusters! */
export const OrbitalSkyCarrier = React.memo(function OrbitalSkyCarrier({ biome }: { biome: BiomeDef }) {
  const carrierRef = useRef<THREE.Group>(null);
  const thrustersRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (carrierRef.current) {
      carrierRef.current.position.y = 115 + Math.sin(t * 0.25) * 3.5;
      carrierRef.current.rotation.y = Math.sin(t * 0.06) * 0.06 + 0.32;
    }
    if (thrustersRef.current) {
      const s = 0.92 + Math.sin(t * 14) * 0.08;
      thrustersRef.current.scale.set(1, s, 1);
    }
  });

  return (
    <group ref={carrierRef} position={[-64, 115, -140]} scale={2.4}>
      <mesh geometry={SHARED_GEOM.roundedUnit} scale={[14, 4.2, 42]}><meshPhysicalMaterial color="#1e293b" metalness={0.85} roughness={0.28} clearcoat={0.35} envMapIntensity={1.4} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 2.25, 0]} scale={[22, 1.2, 34]}><meshPhysicalMaterial color="#334155" metalness={0.78} roughness={0.32} envMapIntensity={1.3} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 5.4, 8]} scale={[6.8, 5.8, 8.4]}><meshPhysicalMaterial color="#0f172a" metalness={0.88} roughness={0.22} clearcoat={0.5} envMapIntensity={1.5} /></mesh>
      <mesh position={[0, 10.5, 9.5]}><cylinderGeometry args={[0.18, 0.42, 6.2, 8]} /><meshStandardMaterial color="#475569" metalness={0.85} /></mesh>
      <mesh position={[0, 13.7, 9.5]}><sphereGeometry args={[0.45, 8, 8]} /><meshBasicMaterial color="#fb7185" /></mesh>
      <mesh position={[-18, 0.9, -2]}><sphereGeometry args={[0.6, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
      <mesh position={[18, 0.9, -2]}><sphereGeometry args={[0.6, 8, 8]} /><meshBasicMaterial color="#22c55e" /></mesh>
      <mesh position={[0, 6.2, 3.7]}><boxGeometry args={[5.4, 0.95, 0.22]} /><meshBasicMaterial color={biome.accentColor} /></mesh>
      <mesh position={[-8.4, 2.95, 0]}><boxGeometry args={[0.48, 0.22, 30]} /><meshBasicMaterial color={biome.accentColor} /></mesh>
      <mesh position={[8.4, 2.95, 0]}><boxGeometry args={[0.48, 0.22, 30]} /><meshBasicMaterial color={biome.accentColor} /></mesh>
      <group ref={thrustersRef}>
        {[-12, -6, 6, 12].map((ox, i) => (
          <mesh key={i} position={[ox, -1.6, 16]}>
            <cylinderGeometry args={[1.6, 2.6, 4.4, 10]} />
            <meshBasicMaterial color={biome.accentColor} transparent opacity={0.82} />
          </mesh>
        ))}
      </group>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.6, -2]} scale={[36, 1.5, 10.5]}><meshPhysicalMaterial color="#27364b" metalness={0.8} roughness={0.32} envMapIntensity={1.3} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, -2.55, -2]} scale={[3.2, 1.8, 28]}><meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.28} /></mesh>
      <mesh position={[0, -2.18, -10]}><boxGeometry args={[8.5, 0.4, 9.5]} /><meshBasicMaterial color={biome.accentColor} transparent opacity={0.42} /></mesh>
      <mesh position={[0, 8.8, 2]} rotation={[0.4, 0, 0]}><cylinderGeometry args={[2.2, 0.3, 1.2, 12]} /><meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.22} /></mesh>
    </group>
  );
});

/** Animated Extraction Dropship with beveled fuselage, clearcoat visor & twin ducted pods. */
export function ExtractionDropship({
  posRef, activeRef, timerRef, holdSeconds, accentColor,
}: {
  posRef: MutableRefObject<{ x: number; z: number }>;
  activeRef: MutableRefObject<boolean>;
  timerRef: MutableRefObject<number>;
  holdSeconds: number;
  accentColor: string;
}) {
  const shipRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const g = shipRef.current;
    if (!g) return;
    if (!activeRef.current) { g.visible = false; return; }
    g.visible = true;
    const progress = 1 - Math.max(0, Math.min(1, timerRef.current / Math.max(1, holdSeconds)));
    const targetY = THREE.MathUtils.lerp(64, 3.2, Math.pow(progress, 0.72));
    g.position.set(posRef.current.x, targetY + Math.sin(clock.elapsedTime * 3) * 0.25, posRef.current.z);
    g.rotation.y = clock.elapsedTime * 0.12;
    if (rotorRef.current) rotorRef.current.rotation.y = clock.elapsedTime * 10;
  });

  return (
    <group ref={shipRef} visible={false} position={[0, 64, 0]}>
      <mesh geometry={SHARED_GEOM.roundedUnit} scale={[4.8, 2.3, 9.2]}><meshPhysicalMaterial color="#1e293b" metalness={0.88} roughness={0.22} clearcoat={0.55} envMapIntensity={1.5} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.25, -4.75]} scale={[3.4, 1.3, 1.4]}><meshPhysicalMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.65} clearcoat={1.0} roughness={0.08} envMapIntensity={1.8} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[-3.9, 0.1, 0]} scale={[3.5, 0.55, 3.6]}><meshPhysicalMaterial color="#334155" metalness={0.8} roughness={0.28} envMapIntensity={1.4} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[3.9, 0.1, 0]} scale={[3.5, 0.55, 3.6]}><meshPhysicalMaterial color="#334155" metalness={0.8} roughness={0.28} envMapIntensity={1.4} /></mesh>
      <mesh position={[-4.6, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.55, 16]} /><meshBasicMaterial color={accentColor} transparent opacity={0.84} side={THREE.DoubleSide} /></mesh>
      <mesh position={[4.6, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.55, 16]} /><meshBasicMaterial color={accentColor} transparent opacity={0.84} side={THREE.DoubleSide} /></mesh>
      <mesh position={[-5.6, 0.3, 0]}><sphereGeometry args={[0.24, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
      <mesh position={[5.6, 0.3, 0]}><sphereGeometry args={[0.24, 8, 8]} /><meshBasicMaterial color="#22c55e" /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[-2.1, -1.42, 0]} scale={[0.32, 0.22, 6.2]}><meshStandardMaterial color="#334155" metalness={0.85} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[2.1, -1.42, 0]} scale={[0.32, 0.22, 6.2]}><meshStandardMaterial color="#334155" metalness={0.85} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[-2.1, -0.95, -1.8]} rotation={[0, 0, 0.28]} scale={[0.2, 1.0, 0.24]}><meshStandardMaterial color="#475569" metalness={0.85} /></mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[2.1, -0.95, -1.8]} rotation={[0, 0, -0.28]} scale={[0.2, 1.0, 0.24]}><meshStandardMaterial color="#475569" metalness={0.85} /></mesh>
      <mesh position={[0, -2.0, 2.2]}><cylinderGeometry args={[1.35, 2.2, 4.2, 12, 1, true]} /><meshBasicMaterial color="#10b981" transparent opacity={0.22} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <group ref={rotorRef} position={[0, -1.8, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.25, 2.7, 24]} /><meshBasicMaterial color="#10b981" side={THREE.DoubleSide} transparent opacity={0.75} /></mesh>
      </group>
    </group>
  );
}

/**
 * High-detail articulated enemy rigs using shared chamfered/beveled/lathed geometries
 * + paired PBR MeshPhysicalMaterial (albedo + normalMap + roughnessMap + metalnessMap + clearcoat)!
 */
export const EnemyVisual = React.memo(function EnemyVisual({
  kind, factionColor, accentColor,
}: {
  kind: string;
  factionColor: string;
  accentColor: string;
}) {
  const hexTex = getEnemyHexTex();
  const bodyKey = `phys_hex_${factionColor}`;
  let matBody = _stdMatCache.get(bodyKey);
  if (!matBody) {
    matBody = makePhysicalPBRMat(factionColor, hexTex, {
      metalness: 0.85, clearcoat: 0.55, clearcoatRoughness: 0.16, normalScale: 0.95, envMapIntensity: 1.4,
    });
    _stdMatCache.set(bodyKey, matBody);
  }
  const matDark = getStdMat('#0f172a', 0.38, 0.72);
  const matSteel = getStdMat('#64748b', 0.25, 0.88);
  const matAccent = getBasicMat(accentColor);

  if (kind === 'drone') {
    return (
      <group position={[0, 0.2, 0]}>
        <mesh name="torso" geometry={SHARED_GEOM.eDroneSphere} material={matBody} />
        <mesh geometry={SHARED_GEOM.eWing} material={matDark} position={[0, 0.1, 0]} />
        <mesh geometry={SHARED_GEOM.pillarCyl} material={matSteel} position={[-0.86, 0.12, 0]} scale={[0.32, 0.32, 0.32]} />
        <mesh geometry={SHARED_GEOM.pillarCyl} material={matSteel} position={[0.86, 0.12, 0]} scale={[0.32, 0.32, 0.32]} />
        <mesh geometry={SHARED_GEOM.roundedUnit} material={matDark} position={[-0.22, -0.45, -0.22]} scale={[0.14, 0.14, 0.56]} />
        <mesh geometry={SHARED_GEOM.roundedUnit} material={matDark} position={[0.22, -0.45, -0.22]} scale={[0.14, 0.14, 0.56]} />
        <mesh name="telegraph" geometry={SHARED_GEOM.eVisor} material={matAccent} position={[0, 0, -0.62]} />
        <mesh name="ring" geometry={SHARED_GEOM.ringUnit} material={matAccent} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.08, 1.08, 1]} />
      </group>
    );
  }

  if (kind === 'hound') {
    return (
      <group>
        <group name="legL" position={[-0.26, 0.52, -0.42]}>
          <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0, -0.26, 0]} scale={[0.7, 0.72, 0.7]} />
        </group>
        <group name="legR" position={[0.26, 0.52, -0.42]}>
          <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0, -0.26, 0]} scale={[0.7, 0.72, 0.7]} />
        </group>
        <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[-0.26, 0.26, 0.42]} scale={[0.7, 0.72, 0.7]} />
        <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0.26, 0.26, 0.42]} scale={[0.7, 0.72, 0.7]} />
        <group name="torso" position={[0, 0.62, 0]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} material={matBody} scale={[0.62, 0.42, 1.24]} />
          {[-0.25, 0.05, 0.35].map((sz, i) => (
            <mesh key={i} geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[0, 0.32, sz]} scale={[0.09, 0.24, 0.14]} />
          ))}
          <mesh geometry={SHARED_GEOM.roundedUnit} material={matDark} position={[0, 0.14, -0.78]} scale={[0.42, 0.32, 0.48]} />
          <mesh name="telegraph" geometry={SHARED_GEOM.eVisor} material={matAccent} position={[0, 0.2, -1.03]} scale={[0.92, 0.9, 1]} />
          <mesh geometry={SHARED_GEOM.canopyCone} material={matDark} position={[0, 0.18, 0.78]} rotation={[1.1, 0, 0]} scale={[0.1, 0.52, 0.1]} />
        </group>
      </group>
    );
  }

  return (
    <group>
      <group name="legL" position={[-0.19, 0.72, 0]}>
        <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0, -0.36, 0]} />
        <mesh geometry={SHARED_GEOM.eKnee} material={matBody} position={[0, -0.32, -0.02]} />
        <mesh geometry={SHARED_GEOM.eBoot} material={matDark} position={[0, -0.66, -0.04]} />
      </group>
      <group name="legR" position={[0.19, 0.72, 0]}>
        <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0, -0.36, 0]} />
        <mesh geometry={SHARED_GEOM.eKnee} material={matBody} position={[0, -0.32, -0.02]} />
        <mesh geometry={SHARED_GEOM.eBoot} material={matDark} position={[0, -0.66, -0.04]} />
      </group>
      <group name="torso">
        <mesh geometry={SHARED_GEOM.eTorso} material={matBody} position={[0, 1.08, 0]} />
        <mesh geometry={SHARED_GEOM.eChestPlate} material={matDark} position={[0, 1.16, -0.02]} />
        <mesh geometry={SHARED_GEOM.eBackpack} material={matDark} position={[0, 1.14, 0.28]} />
        <mesh geometry={SHARED_GEOM.eShoulder} material={matDark} position={[-0.47, 1.32, 0]} />
        <mesh geometry={SHARED_GEOM.eShoulder} material={matDark} position={[0.47, 1.32, 0]} />
        <group name="armL" position={[-0.49, 1.24, 0]}>
          <mesh geometry={SHARED_GEOM.eArm} material={matBody} position={[0, -0.26, -0.08]} rotation={[0.45, 0, 0]} />
        </group>
        <group name="armR" position={[0.49, 1.24, 0]}>
          <mesh geometry={SHARED_GEOM.eArm} material={matBody} position={[0, -0.26, -0.14]} rotation={[1.05, 0, 0]} />
          <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0, -0.34, -0.46]} rotation={[Math.PI / 2, 0, 0]} scale={[0.36, 0.96, 0.36]} />
        </group>
        <mesh geometry={SHARED_GEOM.eHead} material={matBody} position={[0, 1.66, 0]} />
        <mesh geometry={SHARED_GEOM.eVisor} material={matAccent} position={[0, 1.68, -0.2]} />
        <mesh name="telegraph" geometry={SHARED_GEOM.eVisor} material={matAccent} position={[0, 1.16, -0.28]} />
        <mesh geometry={SHARED_GEOM.roundedUnit} material={matDark} position={[0, 0.72, 0]} scale={[0.62, 0.14, 0.38]} />
        {kind === 'sniper' && (
          <>
            <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0.49, 1.0, -0.92]} rotation={[Math.PI / 2, 0, 0]} scale={[0.28, 1.55, 0.28]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matBody} position={[0, 1.05, 0.4]} scale={[0.56, 0.92, 0.08]} />
            <mesh geometry={SHARED_GEOM.crystalOcta} material={matAccent} position={[-0.45, 1.58, 0]} scale={0.14} />
          </>
        )}
        {kind === 'cultist' && (
          <>
            <mesh name="bossHalo" geometry={SHARED_GEOM.ringUnit} material={matAccent} position={[0, 1.72, 0.36]} scale={[0.58, 0.58, 1]} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[-0.16, 2.04, 0]} scale={[0.1, 0.36, 0.1]} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[0.16, 2.04, 0]} scale={[0.1, 0.36, 0.1]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matSteel} position={[-0.64, 1.15, -0.3]} scale={[0.08, 1.65, 0.08]} />
            <mesh geometry={SHARED_GEOM.crystalOcta} material={matAccent} position={[-0.64, 2.04, -0.3]} scale={0.16} />
          </>
        )}
        {kind === 'assassin' && (
          <>
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[-0.22, 1.32, 0.38]} rotation={[0.55, 0, 0.25]} scale={[0.1, 0.65, 0.12]} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[0.22, 1.32, 0.38]} rotation={[0.55, 0, -0.25]} scale={[0.1, 0.65, 0.12]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matAccent} position={[-0.42, 0.72, 0.08]} rotation={[0.45, 0, 0]} scale={[0.06, 0.6, 0.1]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matAccent} position={[0.42, 0.72, 0.08]} rotation={[0.45, 0, 0]} scale={[0.06, 0.6, 0.1]} />
          </>
        )}
        {kind === 'rusher' && (
          <group position={[-0.52, 1.08, -0.44]}>
            <mesh geometry={SHARED_GEOM.eShield} material={matDark} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matAccent} position={[0, 0.28, -0.055]} scale={[0.46, 0.13, 0.03]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={matSteel} position={[0, -0.26, -0.05]} scale={[0.52, 0.08, 0.04]} />
          </group>
        )}
        {kind === 'boss' && (
          <>
            <mesh name="bossHalo" geometry={SHARED_GEOM.ringUnit} material={matAccent} position={[0, 1.34, 0.44]} scale={[1.3, 1.3, 1]} />
            {/* Glowing Boss Weakpoint Core (chest & crown — 2x CRIT when struck!) */}
            <mesh name="weakpointCore" position={[0, 1.24, -0.34]} scale={0.28}>
              <octahedronGeometry args={[1, 1]} />
              <meshPhysicalMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.65} metalness={0.85} roughness={0.08} clearcoat={1.0} envMapIntensity={1.8} />
            </mesh>
            <mesh name="weakpointRing" position={[0, 1.24, -0.34]}>
              <torusGeometry args={[0.36, 0.04, 8, 20]} />
              <meshBasicMaterial color="#fde047" />
            </mesh>
            <mesh name="weakpointCrown" position={[0, 2.28, -0.06]} scale={0.22}>
              <octahedronGeometry args={[1, 0]} />
              <meshPhysicalMaterial color="#fef08a" emissive="#fb7185" emissiveIntensity={1.7} metalness={0.85} roughness={0.1} clearcoat={1.0} envMapIntensity={1.8} />
            </mesh>
            <mesh geometry={SHARED_GEOM.eShoulder} material={matDark} position={[-0.38, 0.64, -0.06]} rotation={[0, 0, 0.22]} scale={[1.0, 1.6, 1.25]} />
            <mesh geometry={SHARED_GEOM.eShoulder} material={matDark} position={[0.38, 0.64, -0.06]} rotation={[0, 0, -0.22]} scale={[1.0, 1.6, 1.25]} />
            <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[-0.82, 1.66, -0.26]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 0.96, 0.92]} />
            <mesh geometry={SHARED_GEOM.eLeg} material={matDark} position={[0.82, 1.66, -0.26]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 0.96, 0.92]} />
            <mesh geometry={SHARED_GEOM.crystalOcta} material={matAccent} position={[-0.98, 1.94, 0]} scale={0.28} />
            <mesh geometry={SHARED_GEOM.crystalOcta} material={matAccent} position={[0.98, 1.94, 0]} scale={0.28} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[0, 2.12, 0]} scale={[0.22, 0.58, 0.22]} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[-0.22, 1.98, 0]} rotation={[0, 0, 0.35]} scale={[0.14, 0.38, 0.14]} />
            <mesh geometry={SHARED_GEOM.canopyCone} material={matAccent} position={[0.22, 1.98, 0]} rotation={[0, 0, -0.35]} scale={[0.14, 0.38, 0.14]} />
          </>
        )}
      </group>
    </group>
  );
});

/** Moving Hover-Skiff hull + twin cannons + glowing Turbo exhaust plumes synced to the player while piloting. */
export const PilotedSkiffRig = React.memo(function PilotedSkiffRig({
  groupRef, plumeLRef, plumeRRef, theme = 'Neon',
}: {
  groupRef: React.RefObject<THREE.Group | null>;
  plumeLRef: React.RefObject<THREE.Mesh | null>;
  plumeRRef: React.RefObject<THREE.Mesh | null>;
  theme?: BuildTheme;
}) {
  return (
    <group ref={groupRef} visible={false}>
      <BuildPieceVisual type="hover_skiff" theme={theme} size={[2.6, 1.2, 4.4]} />
      <mesh ref={plumeLRef} position={[-0.6, 0.54, 3.05]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.26, 1.6, 10]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.86} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={plumeRRef} position={[0.6, 0.54, 3.05]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.26, 1.6, 10]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.86} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
});

/**
 * Sculpted PBR Destructible World Salvage Prop Visual (6 archetypes, strictly assetKit.ts!).
 * Exposes a `seamMesh` child so Game.tsx can reveal/pulse glowing critical fracture seams
 * imperatively in `useFrame` with ZERO React re-renders.
 */
export const SalvagePropVisual = React.memo(function SalvagePropVisual({
  archetype,
  seamColor,
}: {
  archetype: SalvageArchetypeId;
  seamColor: string;
}) {
  const fMats = getSharedFurnaceMats();
  const timberMat = getBuildThemeMat('Timber');
  const sandstoneMat = getBuildThemeMat('Sandstone');
  const obsMat = getSharedArcaneObsidianMat();
  const seamMat = getBasicMat(seamColor);

  if (archetype === 'supply_crate') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.salvCrateBody} position={[0, 0.48, 0]} material={timberMat} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.salvCrateSlat} position={[0, 0.14, 0]} material={fMats.iron} />
        <mesh geometry={SHARED_GEOM.salvCrateSlat} position={[0, 0.84, 0]} material={fMats.iron} />
        <mesh geometry={SHARED_GEOM.salvCrateLatch} position={[0, 0.5, 0.65]} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.salvCrateLatch} position={[0, 0.5, -0.65]} material={fMats.brass} />
        <mesh name="seamMesh" visible={false} position={[0, 0.5, 0]} scale={[1.48, 0.12, 1.32]} geometry={SHARED_GEOM.roundedUnit} material={seamMat} />
      </group>
    );
  }
  if (archetype === 'derelict_chassis') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.salvChassisHull} position={[0, 0.52, 0]} material={fMats.iron} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.salvChassisBeam} position={[0, 0.14, -0.45]} material={fMats.kiln} />
        <mesh geometry={SHARED_GEOM.salvChassisBeam} position={[0, 0.14, 0.45]} material={fMats.kiln} />
        <mesh geometry={SHARED_GEOM.turretBase} position={[0.15, 0.78, 0]} scale={[0.42, 0.45, 0.42]} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.salvConduitCableA} position={[0.1, -0.25, 0]} scale={0.7} material={fMats.brass} />
        <mesh name="seamMesh" visible={false} position={[0, 0.56, 0]} rotation={[0.12, 0.3, 0]}>
          <octahedronGeometry args={[0.56, 0]} />
          <meshBasicMaterial color={seamColor} transparent opacity={0.85} />
        </mesh>
      </group>
    );
  }
  if (archetype === 'cable_conduit') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.salvConduitBox} position={[0, 0.69, 0]} material={fMats.steel} castShadow receiveShadow />
        <mesh geometry={SHARED_GEOM.salvCrateLatch} position={[0, 0.88, 0.4]} scale={[1.8, 1.3, 0.8]} material={fMats.iron} />
        <mesh geometry={SHARED_GEOM.salvConduitCableA} material={fMats.brass} />
        <mesh geometry={SHARED_GEOM.salvConduitCableB} material={fMats.brass} />
        <mesh position={[0, 1.12, 0.42]} material={seamMat}>
          <torusGeometry args={[0.14, 0.032, 6, 16]} />
        </mesh>
        <mesh name="seamMesh" visible={false} position={[0, 0.72, 0.42]} scale={[0.72, 0.9, 0.12]} geometry={SHARED_GEOM.roundedUnit} material={seamMat} />
      </group>
    );
  }
  if (archetype === 'fossil_mound') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.salvFossilBase} position={[0, 0, 0]} material={sandstoneMat} castShadow receiveShadow />
        {[-0.4, 0, 0.4].map((oz, idx) => (
          <mesh key={idx} geometry={SHARED_GEOM.salvFossilRib} position={[0, 0.18, oz]} scale={[1 - Math.abs(oz) * 0.4, 1 - Math.abs(oz) * 0.25, 1]} material={fMats.steel} />
        ))}
        <mesh name="seamMesh" visible={false} position={[0, 0.56, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshBasicMaterial color={seamColor} transparent opacity={0.85} />
        </mesh>
      </group>
    );
  }
  if (archetype === 'timber_stack') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.salvPalletDeck} position={[0, 0.06, 0]} material={timberMat} receiveShadow />
        {[-0.46, 0, 0.46].map((ox, idx) => (
          <mesh key={`b_${idx}`} geometry={SHARED_GEOM.salvTimberLog} position={[ox, 0.3, 0]} material={timberMat} castShadow />
        ))}
        {[-0.24, 0.24].map((ox, idx) => (
          <mesh key={`t_${idx}`} geometry={SHARED_GEOM.salvTimberLog} position={[ox, 0.66, 0]} material={timberMat} castShadow />
        ))}
        <mesh geometry={SHARED_GEOM.salvCrateSlat} position={[0, 0.42, 0]} scale={[1.05, 0.6, 0.18]} material={fMats.iron} />
        <mesh name="seamMesh" visible={false} position={[0, 0.48, 0]} scale={[1.38, 0.14, 1.32]} geometry={SHARED_GEOM.roundedUnit} material={seamMat} />
      </group>
    );
  }
  // crystal_geode
  return (
    <group>
      <mesh geometry={SHARED_GEOM.salvGeodeBase} position={[0, 0, 0]} material={obsMat} castShadow receiveShadow />
      <mesh geometry={SHARED_GEOM.salvGeodeShard} position={[0, 0.24, 0]} rotation={[0.1, 0.2, -0.08]}>
        <meshPhysicalMaterial color="#a855f7" emissive="#9333ea" emissiveIntensity={1.15} metalness={0.55} roughness={0.12} clearcoat={1.0} clearcoatRoughness={0.05} envMapIntensity={1.7} />
      </mesh>
      <mesh geometry={SHARED_GEOM.salvGeodeShard} position={[0.42, 0.18, 0.24]} rotation={[0.42, 0.8, -0.35]} scale={0.72}>
        <meshPhysicalMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.1} metalness={0.55} roughness={0.12} clearcoat={1.0} clearcoatRoughness={0.05} envMapIntensity={1.7} />
      </mesh>
      <mesh geometry={SHARED_GEOM.salvGeodeShard} position={[-0.38, 0.18, -0.22]} rotation={[-0.36, -0.5, 0.34]} scale={0.64}>
        <meshPhysicalMaterial color="#e879f9" emissive="#c026d3" emissiveIntensity={1.15} metalness={0.55} roughness={0.12} clearcoat={1.0} clearcoatRoughness={0.05} envMapIntensity={1.7} />
      </mesh>
      <mesh name="seamMesh" visible={false} position={[0, 0.72, 0]}>
        <octahedronGeometry args={[0.48, 0]} />
        <meshBasicMaterial color={seamColor} transparent opacity={0.9} />
      </mesh>
    </group>
  );
});

/**
 * High-craft flying Auto-Harvest Collector Drone visual (strictly assetKit.ts + PBR!).
 * 4 spinning ducted rotor rings + clearcoat optical eye + underside mining laser emitter cone.
 * Rotors spin imperatively in `useFrame` via ref — zero React re-renders!
 */
export const CollectorDroneVisual = React.memo(function CollectorDroneVisual({
  color,
  accent,
}: {
  color: string;
  accent: string;
}) {
  const fMats = getSharedFurnaceMats();
  const shellMat = useMemo(
    () =>
      makePhysicalPBRMat(color, getEnemyHexTex(), {
        metalness: 0.88,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
        normalScale: 0.9,
        envMapIntensity: 1.55,
      }),
    [color],
  );
  useEffect(() => () => { shellMat.dispose(); }, [shellMat]);
  const accentMat = getBasicMat(accent);
  const rotorRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 18;
    for (let i = 0; i < 4; i++) {
      const r = rotorRefs.current[i];
      if (r) r.rotation.y = i % 2 === 0 ? t : -t;
    }
  });

  const mounts: ReadonlyArray<readonly [number, number, number]> = [
    [-0.44, -0.44, Math.PI / 4],
    [0.44, -0.44, -Math.PI / 4],
    [-0.44, 0.44, -Math.PI / 4],
    [0.44, 0.44, Math.PI / 4],
  ];

  return (
    <group>
      {/* Beveled octagonal core shell */}
      <mesh geometry={SHARED_GEOM.droneCoreShell} rotation={[Math.PI / 2, 0, 0]} material={shellMat} castShadow />
      {/* 4 ducted lathed rotor shrouds + spinning glowing blade discs */}
      {mounts.map(([rx, rz, ang], idx) => (
        <group key={idx}>
          <mesh
            geometry={SHARED_GEOM.droneArmStrut}
            position={[rx * 0.52, 0.02, rz * 0.52]}
            rotation={[0, ang, 0]}
            material={fMats.iron}
          />
          <group position={[rx, -0.02, rz]}>
            <mesh geometry={SHARED_GEOM.droneRotorShroud} material={fMats.steel} />
            <mesh
              ref={(el) => { rotorRefs.current[idx] = el; }}
              position={[0, 0.06, 0]}
              rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.04, 0.21, 6]} />
              <meshBasicMaterial color={accent} transparent opacity={0.78} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      ))}
      {/* Clearcoat optical sensor eye facing -Z */}
      <mesh position={[0, 0.0, -0.35]}>
        <sphereGeometry args={[0.11, 12, 10]} />
        <meshPhysicalMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={1.65}
          metalness={0.35}
          roughness={0.05}
          clearcoat={1.0}
          envMapIntensity={1.9}
        />
      </mesh>
      {/* Underside mining laser emitter cone */}
      <mesh geometry={SHARED_GEOM.droneLaserCone} position={[0, -0.34, 0]} material={fMats.brass} />
      <mesh position={[0, -0.38, 0]} rotation={[Math.PI / 2, 0, 0]} material={accentMat}>
        <torusGeometry args={[0.085, 0.018, 6, 12]} />
      </mesh>
    </group>
  );
});
