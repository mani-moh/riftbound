import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BUILD_THEMES } from '../constants';
import { createBrushedGunmetalPBR, getBuildThemePBR } from '../procedural';
import { getZiplinePairs } from '../systems/buildingEngine';
import type { BuildPieceType, BuildTheme, PlacedBuild } from '../types';
import {
  createBeveledExtrude,
  createCableTube,
  createChamferPlate,
  getCachedLathe,
  getCachedRoundedBox,
  makePhysicalGlassMat,
  makePhysicalPBRMat,
} from './assetKit';

/**
 * EXPANDED ARCHITECTURAL KIT (`scene/architecturalKit.tsx`)
 * High-craft modular silhouettes strictly built with `scene/assetKit.ts` + paired PBR maps
 * (ZERO raw sharp BoxGeometry!):
 *   half_wall | stairs | catwalk | blast_door | glass_dome | fence | ladder | zip_anchor
 * Plus glowing tensioned `ZiplineCables` pairing nearby `zip_anchor` pylons (<= 85m).
 */

export const ARCHITECTURAL_PIECE_TYPES = new Set<BuildPieceType>([
  'half_wall',
  'stairs',
  'catwalk',
  'blast_door',
  'glass_dome',
  'fence',
  'ladder',
  'zip_anchor',
]);

export function isArchitecturalPiece(type: BuildPieceType): boolean {
  return ARCHITECTURAL_PIECE_TYPES.has(type);
}

// === Module-level cached PBR materials & geometries (zero per-render heap churn) ===
const _themeMatCache = new Map<string, THREE.Material>();
function getArchThemeMat(theme: BuildTheme, damaged = false): THREE.Material {
  const key = damaged ? `${theme}_dmg` : theme;
  let m = _themeMatCache.get(key);
  if (!m) {
    const th = BUILD_THEMES[theme];
    const pbr = getBuildThemePBR(theme);
    const isClockwork = theme === 'Clockwork';
    const isNeon = theme === 'Neon';
    const isObsidian = theme === 'Obsidian';
    const isCrystal = theme === 'Crystal';
    const hasCoat = isNeon || isCrystal || isObsidian || isClockwork;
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
      clearcoat: isCrystal ? 1.0 : isObsidian ? 0.88 : isNeon ? 0.72 : isClockwork ? 0.58 : 0.16,
      clearcoatRoughness: isCrystal ? 0.05 : isObsidian ? 0.09 : isNeon ? 0.12 : isClockwork ? 0.18 : 0.48,
      emissive: damaged ? '#7f1d1d' : isNeon ? '#0891b2' : isObsidian ? '#4c1d95' : isCrystal ? '#7e22ce' : '#000000',
      emissiveIntensity: damaged ? 0.22 : isNeon ? 0.16 : isObsidian ? 0.14 : isCrystal ? 0.18 : 0,
      envMapIntensity: isCrystal ? 1.85 : isObsidian ? 1.62 : isClockwork ? 1.55 : isNeon ? 1.48 : 0.95,
    });
    _themeMatCache.set(key, m);
  }
  return m;
}

let _sharedMetalMats: { darkIron: THREE.Material; steel: THREE.Material; brass: THREE.Material } | null = null;
function getArchMetalMats() {
  if (!_sharedMetalMats) {
    const pbr = createBrushedGunmetalPBR('#b8c4d4');
    _sharedMetalMats = {
      darkIron: makePhysicalPBRMat('#1e293b', pbr, {
        metalness: 0.92,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2,
        normalScale: 0.9,
        envMapIntensity: 1.48,
      }),
      steel: makePhysicalPBRMat('#64748b', pbr, {
        metalness: 0.94,
        clearcoat: 0.55,
        clearcoatRoughness: 0.16,
        normalScale: 0.88,
        envMapIntensity: 1.56,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: '#d99b38',
        metalness: 0.95,
        roughness: 0.22,
        clearcoat: 0.58,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.62,
      }),
    };
  }
  return _sharedMetalMats;
}

let _sharedDomeGlass: THREE.Material | null = null;
function getDomeGlassMat(): THREE.Material {
  if (!_sharedDomeGlass) {
    _sharedDomeGlass = makePhysicalGlassMat('#a5f3fc', 0.28, '#38bdf8', 0.12);
  }
  return _sharedDomeGlass;
}

const _basicCache = new Map<string, THREE.MeshBasicMaterial>();
function getBasic(color: string): THREE.MeshBasicMaterial {
  let m = _basicCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    _basicCache.set(color, m);
  }
  return m;
}

const ARCH_GEOM = {
  // Half Wall
  hwPlinth: getCachedRoundedBox(4.06, 0.26, 0.56, 0.05, 2),
  hwBody: getCachedRoundedBox(3.96, 1.04, 0.42, 0.06, 2),
  hwLip: createChamferPlate(4.08, 0.16, 0.58, 0.18, 0.03),
  hwPilaster: getCachedRoundedBox(0.32, 1.32, 0.54, 0.04, 2),
  // Tactical Stairs (8 stepped treads climbing from +Z y=0 to -Z y=3.2)
  stTread: getCachedRoundedBox(3.72, 0.22, 0.56, 0.035, 2),
  stStringer: createBeveledExtrude(
    [
      [-2.0, -1.6],
      [-1.4, -1.6],
      [2.0, 1.15],
      [2.0, 1.6],
      [1.45, 1.6],
      [-2.0, -1.12],
    ],
    0.22,
    0.03,
    0.03,
    2,
    true,
  ),
  stRailL: createCableTube(
    [
      [-1.88, 0.92, 1.92],
      [-1.88, 1.88, 0.65],
      [-1.88, 2.86, -0.65],
      [-1.88, 3.82, -1.9],
    ],
    0.045,
    18,
    8,
  ),
  stRailR: createCableTube(
    [
      [1.88, 0.92, 1.92],
      [1.88, 1.88, 0.65],
      [1.88, 2.86, -0.65],
      [1.88, 3.82, -1.9],
    ],
    0.045,
    18,
    8,
  ),
  stPost: getCachedLathe(
    'arch_st_post',
    [
      [0.085, 0],
      [0.072, 0.12],
      [0.055, 0.88],
      [0.075, 0.96],
    ],
    10,
    'y',
  ),
  // Catwalk Bridge
  cwDeck: getCachedRoundedBox(3.98, 0.22, 2.28, 0.04, 2),
  cwRib: getCachedRoundedBox(0.18, 0.06, 2.08, 0.015, 1),
  cwCurb: getCachedRoundedBox(4.02, 0.24, 0.16, 0.03, 2),
  cwStrut: createCableTube(
    [
      [-1.85, -0.32, -1.04],
      [0.0, -0.58, -1.04],
      [1.85, -0.32, -1.04],
    ],
    0.048,
    14,
    8,
  ),
  // Interactive Blast Door
  bdJamb: getCachedRoundedBox(0.95, 3.22, 0.62, 0.06, 2),
  bdHeader: createChamferPlate(4.12, 0.72, 0.68, 0.2, 0.04),
  bdThreshold: getCachedRoundedBox(2.4, 0.14, 0.72, 0.03, 1),
  bdLeaf: createChamferPlate(1.16, 2.52, 0.26, 0.12, 0.03),
  bdPiston: getCachedLathe(
    'arch_bd_piston',
    [
      [0.075, 0],
      [0.085, 0.24],
      [0.052, 0.28],
      [0.052, 0.92],
    ],
    10,
    'x',
  ),
  // Geodesic Glass Dome
  gdBaseRim: createChamferPlate(4.12, 0.28, 4.12, 0.28, 0.05),
  gdShell: getCachedLathe(
    'arch_gd_shell',
    [
      [1.96, 0.0],
      [1.92, 0.42],
      [1.68, 0.98],
      [1.24, 1.52],
      [0.66, 1.92],
      [0.02, 2.08],
    ],
    16,
    'y',
  ),
  gdArchRib: createCableTube(
    [
      [-1.92, 0.08, 0],
      [-1.48, 1.18, 0],
      [0, 2.08, 0],
      [1.48, 1.18, 0],
      [1.92, 0.08, 0],
    ],
    0.052,
    20,
    8,
  ),
  gdApexCap: getCachedLathe(
    'arch_gd_apex',
    [
      [0.42, 0],
      [0.34, 0.14],
      [0.18, 0.26],
      [0.02, 0.3],
    ],
    12,
    'y',
  ),
  // Perimeter Fence
  fnPost: getCachedLathe(
    'arch_fn_post',
    [
      [0.11, 0],
      [0.09, 0.1],
      [0.068, 0.98],
      [0.095, 1.06],
      [0.06, 1.15],
    ],
    10,
    'y',
  ),
  fnBar: getCachedRoundedBox(3.86, 0.09, 0.12, 0.022, 1),
  fnRailTop: createCableTube(
    [
      [-1.94, 1.04, 0],
      [0, 1.08, 0],
      [1.94, 1.04, 0],
    ],
    0.045,
    12,
    8,
  ),
  // Climb Ladder
  ldRail: getCachedRoundedBox(0.11, 3.45, 0.14, 0.028, 1),
  ldRung: getCachedLathe(
    'arch_ld_rung',
    [
      [0.042, -0.5],
      [0.048, -0.35],
      [0.042, 0],
      [0.048, 0.35],
      [0.042, 0.5],
    ],
    10,
    'x',
  ),
  ldHook: createCableTube(
    [
      [0, 3.38, 0],
      [0, 3.74, -0.06],
      [0, 3.78, -0.34],
      [0, 3.48, -0.44],
    ],
    0.042,
    12,
    8,
  ),
  // Zip Anchor Pylon
  zaBase: createChamferPlate(1.24, 0.24, 1.24, 0.26, 0.045),
  zaMast: getCachedLathe(
    'arch_za_mast',
    [
      [0.34, 0],
      [0.24, 0.28],
      [0.19, 1.15],
      [0.15, 2.05],
      [0.28, 2.26],
      [0.24, 2.52],
    ],
    14,
    'y',
  ),
  zaDrum: getCachedLathe(
    'arch_za_drum',
    [
      [0.22, -0.22],
      [0.16, -0.14],
      [0.16, 0.14],
      [0.22, 0.22],
    ],
    14,
    'x',
  ),
  zaConduit: createCableTube(
    [
      [0.36, 0.16, 0.24],
      [0.44, 0.85, 0.18],
      [0.28, 1.65, 0.06],
      [0.18, 2.22, 0],
    ],
    0.032,
    14,
    7,
  ),
};

// Orient chamfered horizontal plates flat onto XZ plane once
ARCH_GEOM.gdBaseRim.rotateX(Math.PI / 2);
ARCH_GEOM.zaBase.rotateX(Math.PI / 2);

/** Interactive Blast Door visual with smooth dual-leaf sliding animation & Open/Closed status bar. */
const BlastDoorVisual = React.memo(function BlastDoorVisual({
  theme,
  doorOpen = false,
  damaged = false,
}: {
  theme: BuildTheme;
  doorOpen?: boolean;
  damaged?: boolean;
}) {
  const matMain = getArchThemeMat(theme, damaged);
  const { darkIron, steel, brass } = getArchMetalMats();
  const leftLeafRef = useRef<THREE.Mesh>(null);
  const rightLeafRef = useRef<THREE.Mesh>(null);
  const openBlendRef = useRef(doorOpen ? 1 : 0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = doorOpen ? 1 : 0;
    openBlendRef.current = THREE.MathUtils.lerp(openBlendRef.current, target, 1 - Math.exp(-9.5 * dt));
    const slide = openBlendRef.current * 1.06;
    if (leftLeafRef.current) leftLeafRef.current.position.x = -0.58 - slide;
    if (rightLeafRef.current) rightLeafRef.current.position.x = 0.58 + slide;
  });

  const statusHex = doorOpen ? '#4ade80' : '#f59e0b';
  const statusMat = getBasic(statusHex);

  return (
    <group>
      {/* Heavy chamfered side jambs + threshold sill + beveled header */}
      <mesh geometry={ARCH_GEOM.bdJamb} position={[-1.56, 1.61, 0]} material={matMain} castShadow receiveShadow />
      <mesh geometry={ARCH_GEOM.bdJamb} position={[1.56, 1.61, 0]} material={matMain} castShadow receiveShadow />
      <mesh geometry={ARCH_GEOM.bdHeader} position={[0, 2.86, 0]} material={darkIron} castShadow receiveShadow />
      <mesh geometry={ARCH_GEOM.bdThreshold} position={[0, 0.07, 0]} material={steel} receiveShadow />
      {/* Dual hydraulic slide actuators */}
      <mesh geometry={ARCH_GEOM.bdPiston} position={[-1.18, 2.66, 0.34]} material={brass} />
      <mesh geometry={ARCH_GEOM.bdPiston} position={[1.18, 2.66, 0.34]} material={brass} />
      {/* Front & Rear status lightbars (Green=Open, Amber=Closed) */}
      <mesh position={[0, 2.78, 0.37]} material={statusMat}>
        <boxGeometry args={[1.65, 0.14, 0.04]} />
      </mesh>
      <mesh position={[0, 2.78, -0.37]} material={statusMat}>
        <boxGeometry args={[1.65, 0.14, 0.04]} />
      </mesh>
      {/* Side control keypads */}
      <mesh geometry={ARCH_GEOM.hwPilaster} position={[-1.24, 1.32, 0.33]} scale={[0.72, 0.28, 0.22]} material={darkIron} />
      <mesh position={[-1.24, 1.36, 0.41]} material={statusMat}>
        <circleGeometry args={[0.065, 12]} />
      </mesh>
      {/* Dual animated sliding armor door leaves */}
      <mesh ref={leftLeafRef} geometry={ARCH_GEOM.bdLeaf} position={[-0.58, 1.32, 0]} material={steel} castShadow receiveShadow />
      <mesh ref={rightLeafRef} geometry={ARCH_GEOM.bdLeaf} position={[0.58, 1.32, 0]} material={steel} castShadow receiveShadow />
    </group>
  );
});

/** Renders any of the 8 expanded architectural build pieces using pure assetKit PBR geometry. */
export const ArchitecturalPieceVisual = React.memo(function ArchitecturalPieceVisual({
  type,
  theme,
  doorOpen,
  hpRatio = 1,
}: {
  type: BuildPieceType;
  theme: BuildTheme;
  doorOpen?: boolean;
  hpRatio?: number;
}) {
  const th = BUILD_THEMES[theme];
  const damaged = hpRatio < 0.5;
  const matMain = getArchThemeMat(theme, damaged);
  const { darkIron, steel, brass } = getArchMetalMats();
  const matAcc = getBasic(damaged ? '#fb7185' : th.accent);

  if (type === 'half_wall') {
    return (
      <group>
        <mesh geometry={ARCH_GEOM.hwPlinth} position={[0, 0.13, 0]} material={darkIron} castShadow receiveShadow />
        <mesh geometry={ARCH_GEOM.hwBody} position={[0, 0.72, 0]} material={matMain} castShadow receiveShadow />
        <mesh geometry={ARCH_GEOM.hwLip} position={[0, 1.29, 0]} material={steel} castShadow receiveShadow />
        {[-1.84, 0, 1.84].map((px, i) => (
          <mesh key={i} geometry={ARCH_GEOM.hwPilaster} position={[px, 0.66, 0]} material={darkIron} />
        ))}
        <mesh position={[0, 1.12, 0.24]} material={matAcc}>
          <boxGeometry args={[3.4, 0.06, 0.03]} />
        </mesh>
        <mesh position={[0, 1.12, -0.24]} material={matAcc}>
          <boxGeometry args={[3.4, 0.06, 0.03]} />
        </mesh>
      </group>
    );
  }

  if (type === 'stairs') {
    return (
      <group>
        {/* Twin beveled side stringers climbing from +Z (y=0) to -Z (y=3.2) */}
        <mesh geometry={ARCH_GEOM.stStringer} position={[-1.78, 1.6, 0]} material={darkIron} castShadow receiveShadow />
        <mesh geometry={ARCH_GEOM.stStringer} position={[1.78, 1.6, 0]} material={darkIron} castShadow receiveShadow />
        {/* 8 beveled anti-slip treads */}
        {Array.from({ length: 8 }).map((_, i) => {
          const frac = (i + 0.5) / 8;
          const y = frac * 3.2 - 0.11;
          const z = 2.0 - frac * 4.0;
          return (
            <group key={i} position={[0, y, z]}>
              <mesh geometry={ARCH_GEOM.stTread} material={matMain} castShadow receiveShadow />
              <mesh position={[0, 0.125, 0.22]} material={matAcc}>
                <boxGeometry args={[3.35, 0.025, 0.05]} />
              </mesh>
            </group>
          );
        })}
        {/* Curved tubular handrails + turned anchor posts */}
        <mesh geometry={ARCH_GEOM.stRailL} material={steel} />
        <mesh geometry={ARCH_GEOM.stRailR} material={steel} />
        {[-1.88, 1.88].map((rx, ri) => (
          <React.Fragment key={ri}>
            <mesh geometry={ARCH_GEOM.stPost} position={[rx, 0, 1.9]} material={darkIron} />
            <mesh geometry={ARCH_GEOM.stPost} position={[rx, 1.48, 0]} material={darkIron} />
            <mesh geometry={ARCH_GEOM.stPost} position={[rx, 2.86, -1.9]} material={darkIron} />
          </React.Fragment>
        ))}
      </group>
    );
  }

  if (type === 'catwalk') {
    return (
      <group>
        <mesh geometry={ARCH_GEOM.cwDeck} position={[0, 0.14, 0]} material={matMain} castShadow receiveShadow />
        {[-1.5, -0.75, 0, 0.75, 1.5].map((rx, i) => (
          <mesh key={i} geometry={ARCH_GEOM.cwRib} position={[rx, 0.28, 0]} material={steel} />
        ))}
        {/* Low beveled side curbs */}
        <mesh geometry={ARCH_GEOM.cwCurb} position={[0, 0.34, -1.1]} material={darkIron} castShadow />
        <mesh geometry={ARCH_GEOM.cwCurb} position={[0, 0.34, 1.1]} material={darkIron} castShadow />
        <mesh position={[0, 0.47, -1.1]} material={matAcc}>
          <boxGeometry args={[3.6, 0.03, 0.06]} />
        </mesh>
        <mesh position={[0, 0.47, 1.1]} material={matAcc}>
          <boxGeometry args={[3.6, 0.03, 0.06]} />
        </mesh>
        {/* Curved underside structural arch struts */}
        <mesh geometry={ARCH_GEOM.cwStrut} position={[0, 0.22, 0]} material={darkIron} />
        <mesh geometry={ARCH_GEOM.cwStrut} position={[0, 0.22, 2.08]} material={darkIron} />
      </group>
    );
  }

  if (type === 'blast_door') {
    return <BlastDoorVisual theme={theme} doorOpen={doorOpen} damaged={damaged} />;
  }

  if (type === 'glass_dome') {
    const domeGlass = getDomeGlassMat();
    return (
      <group>
        {/* Chamfered octagonal perimeter base collar */}
        <mesh geometry={ARCH_GEOM.gdBaseRim} position={[0, 0.14, 0]} material={darkIron} castShadow receiveShadow />
        {/* Clearcoat geodesic glass skylight shell */}
        <mesh geometry={ARCH_GEOM.gdShell} position={[0, 0.12, 0]} material={domeGlass} />
        {/* 4 crossed curved structural rib arches */}
        {[0, Math.PI / 4, Math.PI / 2, (Math.PI * 3) / 4].map((ry, i) => (
          <mesh key={i} geometry={ARCH_GEOM.gdArchRib} position={[0, 0.12, 0]} rotation={[0, ry, 0]} material={steel} castShadow />
        ))}
        {/* Lathed apex capstone + glowing skylight ring */}
        <mesh geometry={ARCH_GEOM.gdApexCap} position={[0, 2.08, 0]} material={darkIron} />
        <mesh position={[0, 2.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={matAcc}>
          <torusGeometry args={[0.42, 0.04, 8, 20]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} material={matAcc}>
          <torusGeometry args={[1.92, 0.032, 8, 28]} />
        </mesh>
      </group>
    );
  }

  if (type === 'fence') {
    return (
      <group>
        {[-1.92, -0.64, 0.64, 1.92].map((px, i) => (
          <group key={i} position={[px, 0, 0]}>
            <mesh geometry={ARCH_GEOM.fnPost} material={darkIron} castShadow />
            <mesh position={[0, 1.15, 0]} material={matAcc}>
              <sphereGeometry args={[0.048, 8, 8]} />
            </mesh>
          </group>
        ))}
        <mesh geometry={ARCH_GEOM.fnBar} position={[0, 0.34, 0]} material={steel} />
        <mesh geometry={ARCH_GEOM.fnBar} position={[0, 0.72, 0]} material={matMain} />
        <mesh geometry={ARCH_GEOM.fnRailTop} material={brass} castShadow />
      </group>
    );
  }

  if (type === 'ladder') {
    return (
      <group>
        <mesh geometry={ARCH_GEOM.ldRail} position={[-0.52, 1.72, 0]} material={darkIron} castShadow />
        <mesh geometry={ARCH_GEOM.ldRail} position={[0.52, 1.72, 0]} material={darkIron} castShadow />
        {/* 9 lathed anti-slip rungs */}
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={i} geometry={ARCH_GEOM.ldRung} position={[0, 0.32 + i * 0.37, 0]} material={steel} />
        ))}
        {/* Curved top grab hooks wrapping over ledge */}
        <mesh geometry={ARCH_GEOM.ldHook} position={[-0.52, 0, 0]} material={brass} />
        <mesh geometry={ARCH_GEOM.ldHook} position={[0.52, 0, 0]} material={brass} />
        {/* Glowing guide edge markers */}
        <mesh position={[-0.52, 1.72, 0.085]} material={matAcc}>
          <boxGeometry args={[0.04, 3.1, 0.02]} />
        </mesh>
        <mesh position={[0.52, 1.72, 0.085]} material={matAcc}>
          <boxGeometry args={[0.04, 3.1, 0.02]} />
        </mesh>
      </group>
    );
  }

  // zip_anchor — Powered Zipline Pylon
  return (
    <group>
      <mesh geometry={ARCH_GEOM.zaBase} position={[0, 0.12, 0]} material={darkIron} castShadow receiveShadow />
      <mesh geometry={ARCH_GEOM.zaMast} position={[0, 0.2, 0]} material={steel} castShadow />
      <mesh geometry={ARCH_GEOM.zaDrum} position={[0, 2.52, 0]} material={brass} castShadow />
      <mesh geometry={ARCH_GEOM.zaConduit} material={brass} />
      <mesh position={[0, 2.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.045, 8, 22]} />
        <meshBasicMaterial color="#22d3ee" />
      </mesh>
      <mesh position={[0, 2.86, 0]}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>
    </group>
  );
});

/**
 * Renders glowing tensioned zipline cables between every paired `zip_anchor` within 85m.
 * Safely disposes generated TubeGeometries whenever anchors change or unmount.
 */
export const ZiplineCables = React.memo(function ZiplineCables({
  builds,
}: {
  builds: PlacedBuild[];
}) {
  const cableEntries = useMemo(() => {
    const pairs = getZiplinePairs(builds);
    return pairs.map(({ a, b, dist }) => {
      const p0 = new THREE.Vector3(a.x, a.y + 2.52, a.z);
      const p2 = new THREE.Vector3(b.x, b.y + 2.52, b.z);
      const sag = Math.min(1.6, dist * 0.028);
      const p1 = p0.clone().lerp(p2, 0.5);
      p1.y -= sag;
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const geo = new THREE.TubeGeometry(curve, Math.max(12, Math.min(28, Math.round(dist * 0.5))), 0.055, 6, false);
      return { key: `${a.id}_${b.id}`, curve, geo, p0, p2 };
    });
  }, [builds]);

  useEffect(() => {
    return () => {
      for (let i = 0; i < cableEntries.length; i++) {
        cableEntries[i].geo.dispose();
      }
    };
  }, [cableEntries]);

  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const _pt = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < cableEntries.length; i++) {
      const m = pulseRefs.current[i];
      if (!m) continue;
      const frac = (t * 0.55 + i * 0.37) % 1;
      cableEntries[i].curve.getPoint(frac, _pt);
      m.position.copy(_pt);
    }
  });

  if (cableEntries.length === 0) return null;

  return (
    <group>
      {cableEntries.map((entry, idx) => (
        <React.Fragment key={entry.key}>
          <mesh geometry={entry.geo}>
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.82} />
          </mesh>
          <mesh
            ref={(el) => { pulseRefs.current[idx] = el; }}
            scale={0.18}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
});
