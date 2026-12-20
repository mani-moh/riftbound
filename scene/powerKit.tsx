import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BUILD_THEMES } from '../constants';
import { createBrushedGunmetalPBR, getBuildThemePBR } from '../procedural';
import type { PowerLink, PowerStatus } from '../systems/powerGridEngine';
import type { BuildPieceType, BuildTheme } from '../types';
import {
  COMMON_PROFILES,
  createCableTube,
  createChamferPlate,
  getCachedLathe,
  getCachedRoundedBox,
  makePhysicalGlassMat,
  makePhysicalPBRMat,
} from './assetKit';

/**
 * SCULPTED PBR POWER & DEFENSE KIT (`scene/powerKit.tsx`)
 * Strictly authored with `scene/assetKit.ts` (chamfered plates, lathed containment rings,
 * rounded housings, curved CatmullRom conduits, clearcoat core glass + Sobel PBR maps —
 * ZERO raw sharp BoxGeometry hero silhouettes!).
 *   rift_generator | power_relay | cryo_turret
 * Plus animated sagging `PowerConduitLines` along active `powerLinks[]`.
 */

export const POWER_PIECE_TYPES = new Set<BuildPieceType>([
  'rift_generator',
  'power_relay',
  'cryo_turret',
]);

export function isPowerPiece(type: BuildPieceType): boolean {
  return POWER_PIECE_TYPES.has(type);
}

const _themeMatCache = new Map<string, THREE.Material>();
function getPowerThemeMat(theme: BuildTheme, damaged = false): THREE.Material {
  const key = damaged ? `${theme}_dmg` : theme;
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
      metalness: isClockwork ? 0.88 : isObsidian ? 0.72 : th.metal,
      clearcoat: isCrystal ? 1.0 : isObsidian ? 0.88 : isNeon ? 0.72 : isClockwork ? 0.58 : 0.25,
      clearcoatRoughness: isCrystal ? 0.05 : isObsidian ? 0.09 : isNeon ? 0.12 : isClockwork ? 0.18 : 0.36,
      emissive: damaged ? '#7f1d1d' : isNeon ? '#0891b2' : isObsidian ? '#4c1d95' : isCrystal ? '#7e22ce' : '#000000',
      emissiveIntensity: damaged ? 0.22 : isNeon ? 0.16 : isObsidian ? 0.14 : isCrystal ? 0.18 : 0,
      envMapIntensity: isCrystal ? 1.85 : isObsidian ? 1.62 : isClockwork ? 1.55 : isNeon ? 1.48 : 1.05,
    });
    _themeMatCache.set(key, m);
  }
  return m;
}

let _sharedPowerMetals: {
  obsidian: THREE.Material;
  darkIron: THREE.Material;
  steel: THREE.Material;
  brass: THREE.Material;
  frosted: THREE.Material;
  glassCyan: THREE.Material;
  glassCore: THREE.Material;
} | null = null;

function getSharedPowerMetals() {
  if (!_sharedPowerMetals) {
    const metalPBR = createBrushedGunmetalPBR('#b8c4d4');
    const obsPBR = getBuildThemePBR('Obsidian');
    _sharedPowerMetals = {
      obsidian: new THREE.MeshPhysicalMaterial({
        color: '#221436',
        map: obsPBR.map,
        normalMap: obsPBR.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: obsPBR.roughnessMap,
        roughness: 1.0,
        metalness: 0.78,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.65,
      }),
      darkIron: makePhysicalPBRMat('#1e293b', metalPBR, {
        metalness: 0.92,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2,
        normalScale: 0.9,
        envMapIntensity: 1.48,
      }),
      steel: makePhysicalPBRMat('#64748b', metalPBR, {
        metalness: 0.94,
        clearcoat: 0.58,
        clearcoatRoughness: 0.15,
        normalScale: 0.88,
        envMapIntensity: 1.58,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: '#d99b38',
        metalness: 0.95,
        roughness: 0.2,
        clearcoat: 0.62,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.68,
      }),
      frosted: makePhysicalPBRMat('#e0f2fe', metalPBR, {
        metalness: 0.68,
        clearcoat: 0.92,
        clearcoatRoughness: 0.09,
        normalScale: 0.7,
        envMapIntensity: 1.72,
      }),
      glassCyan: makePhysicalGlassMat('#7dd3fc', 0.36, '#0ea5e9', 0.32),
      glassCore: makePhysicalGlassMat('#a5f3fc', 0.28, '#22d3ee', 0.2),
    };
  }
  return _sharedPowerMetals;
}

const _statusMatCache = new Map<string, THREE.MeshBasicMaterial>();
function getStatusMat(color: string): THREE.MeshBasicMaterial {
  let m = _statusMatCache.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color });
    _statusMatCache.set(color, m);
  }
  return m;
}

function getStatusColor(status: PowerStatus | undefined): string {
  if (status === 'overclocked') return '#34d399';
  if (status === 'brownout') return '#fbbf24';
  return '#64748b';
}

const POWER_GEOM = {
  // Rift Generator (+85W reactor)
  genPlinth: createChamferPlate(2.14, 2.14, 0.32, 0.28, 0.06),
  genLowerCollar: getCachedLathe(
    'pwr_gen_lower',
    [
      [0.98, 0.0],
      [0.94, 0.16],
      [0.78, 0.32],
      [0.64, 0.44],
      [0.74, 0.56],
      [0.58, 0.62],
    ],
    18,
    'y',
  ),
  genUpperCap: getCachedLathe(
    'pwr_gen_upper',
    [
      [0.56, 0.0],
      [0.78, 0.12],
      [0.68, 0.28],
      [0.44, 0.44],
      [0.18, 0.54],
      [0.02, 0.58],
    ],
    18,
    'y',
  ),
  genConduit: createCableTube(
    [
      [0.82, 0.28, 0],
      [1.04, 0.85, 0],
      [0.96, 1.56, 0],
      [0.68, 2.18, 0],
    ],
    0.062,
    16,
    8,
  ),
  genCoreGlass: getCachedLathe(
    'pwr_gen_glass',
    [
      [0.54, 0.0],
      [0.62, 0.25],
      [0.62, 1.05],
      [0.54, 1.3],
    ],
    18,
    'y',
  ),
  // Power Relay Pylon (24m hop mast)
  relBase: createChamferPlate(1.04, 1.04, 0.26, 0.3, 0.045),
  relMast: getCachedLathe(
    'pwr_rel_mast',
    [
      [0.36, 0.0],
      [0.24, 0.24],
      [0.2, 0.85],
      [0.29, 0.96],
      [0.18, 1.06],
      [0.16, 1.58],
      [0.26, 1.68],
      [0.15, 1.78],
      [0.13, 2.3],
      [0.24, 2.48],
      [0.14, 2.62],
    ],
    14,
    'y',
  ),
  relHook: createCableTube(
    [
      [0.16, 2.28, 0],
      [0.42, 2.42, 0],
      [0.46, 2.64, 0],
    ],
    0.028,
    10,
    7,
  ),
  // Cryo-Pulse Turret (tracking twin-emitter + crystalline coolant tank)
  ctBase: getCachedLathe('pwr_ct_base', COMMON_PROFILES.turretBase, 16, 'y'),
  ctLeg: getCachedRoundedBox(0.52, 0.18, 0.24, 0.04, 2),
  ctHead: getCachedRoundedBox(0.76, 0.48, 0.88, 0.08, 2),
  ctBarrel: getCachedLathe(
    'pwr_ct_barrel',
    [
      [0.085, 0.0],
      [0.072, 0.25],
      [0.092, 0.38],
      [0.064, 0.56],
      [0.098, 0.72],
      [0.075, 0.78],
    ],
    12,
    'z',
  ),
  ctCoolant: getCachedLathe(
    'pwr_ct_coolant',
    [
      [0.02, 0.0],
      [0.18, 0.06],
      [0.21, 0.2],
      [0.21, 0.56],
      [0.17, 0.68],
      [0.02, 0.74],
    ],
    12,
    'y',
  ),
  ctTubeL: createCableTube(
    [
      [-0.18, 0.14, 0.42],
      [-0.36, 0.18, 0.16],
      [-0.28, 0.06, -0.14],
    ],
    0.028,
    10,
    7,
  ),
  ctTubeR: createCableTube(
    [
      [0.18, 0.14, 0.42],
      [0.36, 0.18, 0.16],
      [0.28, 0.06, -0.14],
    ],
    0.028,
    10,
    7,
  ),
};

POWER_GEOM.genPlinth.rotateX(Math.PI / 2);
POWER_GEOM.relBase.rotateX(Math.PI / 2);

/** Renders any of the 3 Phase 3 Pass 24 Power & Defense build pieces with live status cues. */
export const PowerPieceVisual = React.memo(function PowerPieceVisual({
  type,
  theme,
  turretRef,
  powerStatus = 'offline',
  hpRatio = 1,
}: {
  type: BuildPieceType;
  theme: BuildTheme;
  turretRef?: (el: THREE.Group | null) => void;
  powerStatus?: PowerStatus;
  hpRatio?: number;
}) {
  const damaged = hpRatio < 0.5;
  const matMain = getPowerThemeMat(theme, damaged);
  const mats = getSharedPowerMetals();
  const stColor = damaged ? '#fb7185' : getStatusColor(powerStatus);
  const stMat = getStatusMat(stColor);
  const coreSpinRef = useRef<THREE.Group>(null);
  const orbRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (coreSpinRef.current) {
      const rate = powerStatus === 'brownout' ? 1.1 : 2.6;
      coreSpinRef.current.rotation.y = t * rate;
      coreSpinRef.current.rotation.x = Math.sin(t * 1.4) * 0.35;
    }
    if (orbRef.current) {
      const p = powerStatus === 'overclocked' ? 1.08 + Math.sin(t * 7) * 0.14 : powerStatus === 'brownout' ? 0.94 + Math.sin(t * 14) * 0.12 : 0.9;
      orbRef.current.scale.set(p, p, p);
    }
  });

  if (type === 'rift_generator') {
    return (
      <group>
        {/* Heavy chamfered armored plinth resting cleanly at Y=0 */}
        <mesh geometry={POWER_GEOM.genPlinth} position={[0, 0.16, 0]} material={mats.obsidian} castShadow receiveShadow />
        {/* Lathed containment base & top crown */}
        <mesh geometry={POWER_GEOM.genLowerCollar} position={[0, 0.28, 0]} material={mats.brass} castShadow />
        <mesh geometry={POWER_GEOM.genUpperCap} position={[0, 2.18, 0]} material={mats.obsidian} castShadow />
        {/* 3 curved plasma containment conduits */}
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
          <mesh key={i} geometry={POWER_GEOM.genConduit} rotation={[0, ang, 0]} material={mats.brass} castShadow />
        ))}
        {/* Clearcoat glass containment cylinder */}
        <mesh geometry={POWER_GEOM.genCoreGlass} position={[0, 0.9, 0]} material={mats.glassCore} />
        {/* Rotating glowing Aether/cyan reactor core inside containment */}
        <group ref={coreSpinRef} position={[0, 1.54, 0]}>
          <mesh scale={0.34}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={powerStatus === 'brownout' ? '#fbbf24' : '#22d3ee'} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.48, 0.048, 8, 22]} />
            <meshBasicMaterial color="#c084fc" />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 3]}>
            <torusGeometry args={[0.44, 0.036, 8, 20]} />
            <meshBasicMaterial color={stColor} />
          </mesh>
        </group>
        {/* Base status ring */}
        <mesh position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} material={stMat}>
          <ringGeometry args={[0.88, 1.04, 24]} />
        </mesh>
      </group>
    );
  }

  if (type === 'power_relay') {
    return (
      <group>
        <mesh geometry={POWER_GEOM.relBase} position={[0, 0.13, 0]} material={mats.darkIron} castShadow receiveShadow />
        <mesh geometry={POWER_GEOM.relMast} position={[0, 0.24, 0]} material={matMain} castShadow />
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
          <mesh key={i} geometry={POWER_GEOM.relHook} rotation={[0, ang, 0]} material={mats.brass} />
        ))}
        {/* Pulsing status crown orb (emerald=overclocked, amber=brownout, slate=offline) */}
        <mesh ref={orbRef} position={[0, 2.94, 0]}>
          <sphereGeometry args={[0.24, 14, 12]} />
          <meshPhysicalMaterial
            color={stColor}
            emissive={stColor}
            emissiveIntensity={powerStatus === 'offline' ? 0.15 : 1.45}
            metalness={0.3}
            roughness={0.08}
            clearcoat={1.0}
            envMapIntensity={1.85}
          />
        </mesh>
        <mesh position={[0, 2.75, 0]} rotation={[Math.PI / 2, 0, 0]} material={stMat}>
          <torusGeometry args={[0.38, 0.03, 8, 20]} />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[-Math.PI / 2, 0, 0]} material={stMat}>
          <ringGeometry args={[0.38, 0.48, 18]} />
        </mesh>
      </group>
    );
  }

  // cryo_turret — Tracking frosted twin-emitter + clearcoat crystalline coolant canister
  const poweredRingHex = powerStatus === 'overclocked' ? '#38bdf8' : powerStatus === 'brownout' ? '#fbbf24' : '#64748b';
  return (
    <group>
      <mesh geometry={POWER_GEOM.ctBase} material={mats.darkIron} castShadow receiveShadow />
      {[0, 1, 2].map((li) => {
        const a = (li / 3) * Math.PI * 2;
        return (
          <mesh
            key={li}
            geometry={POWER_GEOM.ctLeg}
            position={[Math.cos(a) * 0.64, 0.24, Math.sin(a) * 0.64]}
            rotation={[0, -a, -0.34]}
            material={mats.steel}
            castShadow
          />
        );
      })}
      {/* Rotating head assembly driven imperatively via turretRef in Game.tsx */}
      <group ref={turretRef} position={[0, 1.24, 0]}>
        <mesh geometry={POWER_GEOM.ctHead} material={mats.frosted} castShadow />
        {/* Twin fluted cryo emitter barrels facing -Z */}
        <mesh geometry={POWER_GEOM.ctBarrel} position={[-0.18, 0.0, -0.78]} material={mats.steel} castShadow />
        <mesh geometry={POWER_GEOM.ctBarrel} position={[0.18, 0.0, -0.78]} material={mats.steel} castShadow />
        <mesh position={[-0.18, 0.0, -0.82]} material={getStatusMat('#38bdf8')}>
          <torusGeometry args={[0.095, 0.022, 8, 14]} />
        </mesh>
        <mesh position={[0.18, 0.0, -0.82]} material={getStatusMat('#38bdf8')}>
          <torusGeometry args={[0.095, 0.022, 8, 14]} />
        </mesh>
        {/* Rear clearcoat crystalline coolant canister */}
        <mesh geometry={POWER_GEOM.ctCoolant} position={[0, -0.22, 0.56]} material={mats.glassCyan} />
        <mesh position={[0, 0.14, 0.56]} scale={0.14}>
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#e0f2fe" />
        </mesh>
        {/* Curved coolant feed hoses */}
        <mesh geometry={POWER_GEOM.ctTubeL} material={mats.brass} />
        <mesh geometry={POWER_GEOM.ctTubeR} material={mats.brass} />
        {/* Top power status beacon */}
        <mesh position={[0, 0.3, -0.14]} material={getStatusMat(poweredRingHex)}>
          <sphereGeometry args={[0.11, 10, 10]} />
        </mesh>
      </group>
    </group>
  );
});

/**
 * Renders subtle sagging glowing energy conduit cables with animated flow pulses
 * across every deduplicated link in `powerLinks[]`. Disposes geometries cleanly!
 */
export const PowerConduitLines = React.memo(function PowerConduitLines({
  links,
}: {
  links: readonly PowerLink[];
}) {
  const cableEntries = useMemo(() => {
    return links.map((link) => {
      const p0 = new THREE.Vector3(link.fromPos[0], link.fromPos[1], link.fromPos[2]);
      const p2 = new THREE.Vector3(link.toPos[0], link.toPos[1], link.toPos[2]);
      const dist = p0.distanceTo(p2);
      const sag = Math.min(1.4, dist * 0.045);
      const p1 = p0.clone().lerp(p2, 0.5);
      p1.y -= sag;
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const segs = Math.max(10, Math.min(20, Math.round(dist * 0.45)));
      const geo = new THREE.TubeGeometry(curve, segs, link.active ? 0.036 : 0.026, 6, false);
      const color = !link.active ? '#475569' : link.overloaded ? '#fbbf24' : '#34d399';
      return { key: link.key, curve, geo, active: link.active, color };
    });
  }, [links]);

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
      if (!m || !cableEntries[i].active) continue;
      const frac = (t * 0.65 + i * 0.29) % 1;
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
            <meshBasicMaterial
              color={entry.color}
              transparent
              opacity={entry.active ? 0.72 : 0.35}
              depthWrite={false}
            />
          </mesh>
          {entry.active && (
            <mesh ref={(el) => { pulseRefs.current[idx] = el; }} scale={0.12}>
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial color={entry.color === '#fbbf24' ? '#fef08a' : '#a7f3d0'} />
            </mesh>
          )}
        </React.Fragment>
      ))}
    </group>
  );
});
