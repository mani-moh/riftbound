import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  createBrushedGunmetalPBR,
  createConcreteBarrierTexture,
  createHexArmorTexture,
  getBuildThemePBR,
  mulberry32,
} from '../procedural';
import type { BiomeDef } from '../types';
import {
  createBeveledExtrude,
  createCableTube,
  createChamferPlate,
  createLatheProfile,
  createRoundedBox,
  makePhysicalGlassMat,
  makePhysicalPBRMat,
} from './assetKit';

export interface BiomeLandmarkCollider {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  emissive?: string;
  isLandmarkProxy: true;
}

export interface BiomeAtmosphereTune {
  fogNearScale: number;
  fogFarScale: number;
  sunElev: number;
  sunAzimuth: number;
  particleKind: 'embers' | 'snow' | 'acid' | 'spores' | 'dust' | 'astral' | 'sparks' | 'neon_rain' | 'mist' | 'clear';
  particleColor: string;
  particleSpeedY: number; // negative falls, positive rises
  particleDriftX: number;
  particleSize: number;
  particleOpacity: number;
}

/** Distinct per-biome atmospheric fog, sun angle & drifting particle tuning (Maps 1–12). */
export const BIOME_ATMOSPHERE: Record<string, BiomeAtmosphereTune> = {
  shattered_metropolis: { fogNearScale: 1.0, fogFarScale: 1.0, sunElev: 46, sunAzimuth: 0.65, particleKind: 'dust', particleColor: '#cbd5e1', particleSpeedY: -1.4, particleDriftX: 0.8, particleSize: 0.11, particleOpacity: 0.28 },
  neon_undercity: { fogNearScale: 0.88, fogFarScale: 0.92, sunElev: 28, sunAzimuth: -0.95, particleKind: 'neon_rain', particleColor: '#22d3ee', particleSpeedY: -20.0, particleDriftX: 1.8, particleSize: 0.06, particleOpacity: 0.56 },
  verdant_canopy: { fogNearScale: 0.92, fogFarScale: 0.95, sunElev: 52, sunAzimuth: 0.42, particleKind: 'spores', particleColor: '#86efac', particleSpeedY: 1.2, particleDriftX: 0.7, particleSize: 0.16, particleOpacity: 0.58 },
  sunken_coral_atoll: { fogNearScale: 1.08, fogFarScale: 1.12, sunElev: 58, sunAzimuth: 0.18, particleKind: 'mist', particleColor: '#bae6fd', particleSpeedY: 0.8, particleDriftX: 1.4, particleSize: 0.18, particleOpacity: 0.34 },
  cinder_spire_caldera: { fogNearScale: 0.82, fogFarScale: 0.88, sunElev: 30, sunAzimuth: -1.25, particleKind: 'embers', particleColor: '#fb923c', particleSpeedY: 4.8, particleDriftX: 1.6, particleSize: 0.16, particleOpacity: 0.88 },
  glacier_drift_station: { fogNearScale: 0.86, fogFarScale: 0.9, sunElev: 24, sunAzimuth: 1.1, particleKind: 'snow', particleColor: '#e0f2fe', particleSpeedY: -5.2, particleDriftX: 4.2, particleSize: 0.16, particleOpacity: 0.76 },
  rustbelt_badlands: { fogNearScale: 0.9, fogFarScale: 0.94, sunElev: 34, sunAzimuth: -0.58, particleKind: 'dust', particleColor: '#fbbf24', particleSpeedY: -1.2, particleDriftX: 9.5, particleSize: 0.17, particleOpacity: 0.52 },
  gilded_sand_sea: { fogNearScale: 0.92, fogFarScale: 0.96, sunElev: 48, sunAzimuth: -0.35, particleKind: 'dust', particleColor: '#fde68a', particleSpeedY: -0.9, particleDriftX: 7.4, particleSize: 0.15, particleOpacity: 0.48 },
  astral_monolith: { fogNearScale: 1.04, fogFarScale: 1.08, sunElev: 36, sunAzimuth: 1.45, particleKind: 'astral', particleColor: '#c4b5fd', particleSpeedY: 1.5, particleDriftX: 0.5, particleSize: 0.19, particleOpacity: 0.74 },
  whispering_mire: { fogNearScale: 0.72, fogFarScale: 0.78, sunElev: 26, sunAzimuth: 0.92, particleKind: 'acid', particleColor: '#a3e635', particleSpeedY: -17.5, particleDriftX: 1.2, particleSize: 0.06, particleOpacity: 0.72 },
  clockwork_citadel: { fogNearScale: 0.96, fogFarScale: 1.0, sunElev: 32, sunAzimuth: -0.82, particleKind: 'sparks', particleColor: '#fbbf24', particleSpeedY: 2.6, particleDriftX: 1.1, particleSize: 0.14, particleOpacity: 0.72 },
  the_zero_rift: { fogNearScale: 0.85, fogFarScale: 0.92, sunElev: 22, sunAzimuth: 1.85, particleKind: 'astral', particleColor: '#f472b6', particleSpeedY: 2.2, particleDriftX: 1.4, particleSize: 0.21, particleOpacity: 0.82 },
};

/**
 * Exact solid AABB collider proxies matching each biome's central landmark footprint!
 * Keeps spawn [0,0,22], Central Vault [0,0,-10], and Boss Arena [0,0,-48] completely clear!
 */
export function getBiomeCentralColliders(biome: BiomeDef): BiomeLandmarkCollider[] {
  const c = biome.buildingColor;
  const a = biome.accentColor;
  const h = biome.hazardColor;
  switch (biome.id) {
    case 'neon_undercity':
      return [
        { x: -13, z: -16, w: 6, h: 18, d: 6, color: c, emissive: a, isLandmarkProxy: true },
        { x: 13, z: -16, w: 6, h: 18, d: 6, color: c, emissive: h, isLandmarkProxy: true },
        { x: -24, z: 4, w: 8, h: 12, d: 10, color: c, emissive: a, isLandmarkProxy: true },
        { x: 24, z: 4, w: 8, h: 12, d: 10, color: c, emissive: h, isLandmarkProxy: true },
      ];
    case 'verdant_canopy':
      return [
        { x: 0, z: -26, w: 20, h: 16, d: 12, color: c, emissive: a, isLandmarkProxy: true },
        { x: -16, z: -8, w: 6, h: 10, d: 6, color: c, emissive: a, isLandmarkProxy: true },
        { x: 16, z: -8, w: 6, h: 10, d: 6, color: c, emissive: a, isLandmarkProxy: true },
      ];
    case 'sunken_coral_atoll':
      return [
        { x: -22, z: -22, w: 9, h: 28, d: 9, color: c, emissive: h, isLandmarkProxy: true },
        { x: 22, z: -18, w: 10, h: 8, d: 22, color: c, emissive: a, isLandmarkProxy: true },
        { x: 0, z: -28, w: 14, h: 6, d: 6, color: c, emissive: a, isLandmarkProxy: true },
      ];
    case 'cinder_spire_caldera':
      return [
        { x: -16, z: -22, w: 9, h: 26, d: 9, color: c, emissive: h, isLandmarkProxy: true },
        { x: 16, z: -22, w: 9, h: 26, d: 9, color: c, emissive: h, isLandmarkProxy: true },
        { x: -24, z: 2, w: 7, h: 14, d: 7, color: c, emissive: a, isLandmarkProxy: true },
        { x: 24, z: 2, w: 7, h: 14, d: 7, color: c, emissive: a, isLandmarkProxy: true },
      ];
    case 'glacier_drift_station':
      return [
        { x: -18, z: -20, w: 14, h: 9, d: 14, color: c, emissive: a, isLandmarkProxy: true },
        { x: 20, z: -18, w: 10, h: 11, d: 20, color: c, emissive: a, isLandmarkProxy: true },
        { x: 0, z: -28, w: 12, h: 8, d: 8, color: c, emissive: h, isLandmarkProxy: true },
      ];
    case 'rustbelt_badlands':
      return [
        { x: -18, z: -20, w: 8, h: 22, d: 8, color: c, emissive: a, isLandmarkProxy: true },
        { x: 18, z: -20, w: 8, h: 22, d: 8, color: c, emissive: h, isLandmarkProxy: true },
        { x: -24, z: 6, w: 6, h: 6, d: 16, color: c, emissive: a, isLandmarkProxy: true },
        { x: 24, z: 6, w: 6, h: 6, d: 16, color: c, emissive: a, isLandmarkProxy: true },
      ];
    case 'gilded_sand_sea':
      return [
        { x: 0, z: -26, w: 22, h: 22, d: 14, color: c, emissive: a, isLandmarkProxy: true },
        { x: -14, z: -4, w: 4, h: 12, d: 4, color: c, emissive: a, isLandmarkProxy: true },
        { x: 14, z: -4, w: 4, h: 12, d: 4, color: c, emissive: a, isLandmarkProxy: true },
      ];
    case 'astral_monolith':
      return [
        { x: -18, z: -18, w: 6, h: 18, d: 6, color: c, emissive: a, isLandmarkProxy: true },
        { x: 18, z: -18, w: 6, h: 18, d: 6, color: c, emissive: a, isLandmarkProxy: true },
        { x: 26, z: 2, w: 10, h: 7, d: 20, color: c, emissive: h, isLandmarkProxy: true },
      ];
    case 'whispering_mire':
      return [
        { x: 0, z: -26, w: 14, h: 26, d: 12, color: c, emissive: a, isLandmarkProxy: true },
        { x: -18, z: -8, w: 7, h: 7, d: 7, color: c, emissive: a, isLandmarkProxy: true },
        { x: 18, z: -8, w: 7, h: 7, d: 7, color: c, emissive: h, isLandmarkProxy: true },
      ];
    case 'clockwork_citadel':
      return [
        { x: -16, z: -20, w: 8, h: 24, d: 8, color: c, emissive: a, isLandmarkProxy: true },
        { x: 16, z: -20, w: 8, h: 24, d: 8, color: c, emissive: a, isLandmarkProxy: true },
        { x: -24, z: 4, w: 9, h: 10, d: 9, color: c, emissive: h, isLandmarkProxy: true },
        { x: 24, z: 4, w: 9, h: 10, d: 9, color: c, emissive: h, isLandmarkProxy: true },
      ];
    case 'the_zero_rift':
      return [
        { x: -18, z: -18, w: 6, h: 16, d: 6, color: c, emissive: a, isLandmarkProxy: true },
        { x: 18, z: -18, w: 6, h: 16, d: 6, color: c, emissive: h, isLandmarkProxy: true },
        { x: 0, z: -28, w: 16, h: 8, d: 8, color: c, emissive: a, isLandmarkProxy: true },
      ];
    default:
      return [
        { x: -10, z: -10, w: 7, h: 12, d: 7, color: c, emissive: a, isLandmarkProxy: true },
        { x: 10, z: -10, w: 7, h: 12, d: 7, color: c, emissive: a, isLandmarkProxy: true },
        { x: 0, z: -22, w: 26, h: 18, d: 9, color: c, emissive: h, isLandmarkProxy: true },
      ];
  }
}

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

/** Procedural glowing neon/cyber billboard CanvasTexture for Neon Undercity. */
function createCyberSignTex(title: string, glyph: string, accent: string, hazard: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#090920');
    grad.addColorStop(1, '#1a103b');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = accent; ctx.lineWidth = 10; ctx.strokeRect(10, 10, 236, 492);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 512; y += 8) ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = hazard; ctx.font = 'bold 116px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(glyph, 128, 185);
    ctx.fillStyle = accent; ctx.font = 'bold 34px sans-serif';
    ctx.fillText(title, 128, 285);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 26px monospace';
    ctx.fillText('OPEN 24H', 128, 365);
    ctx.fillStyle = hazard; ctx.fillRect(38, 410, 180, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Shared high-craft Boss Arena Ring placed around [0, 0, -48] (never z-fights ground/roads!). */
const BossArenaRing = React.memo(function BossArenaRing({
  primaryColor,
  secondaryColor,
  pillarGeo,
  matMetal,
  glowTex,
  style = 'ring',
}: {
  primaryColor: string;
  secondaryColor: string;
  pillarGeo: THREE.BufferGeometry;
  matMetal: THREE.Material;
  glowTex: THREE.CanvasTexture;
  style?: 'ring' | 'oct' | 'gear' | 'void';
}) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const segCount = style === 'oct' ? 8 : 12;
  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.03;
      pulseRef.current.scale.set(s, s, 1);
    }
  });
  return (
    <group position={[0, 0, -54]}>
      {/* Raised chamfered foundation ring deck */}
      <mesh position={[0, 0.14, 0]} receiveShadow material={matMetal}>
        <cylinderGeometry args={[16.2, 17.5, 0.24, segCount * 2]} />
      </mesh>
      <mesh position={[0, 0.30, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[13.6, 15.0, segCount * 2]} />
        <meshBasicMaterial color={primaryColor} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh ref={pulseRef} position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.2, 9.0, segCount * 2]} />
        <meshBasicMaterial color={secondaryColor} transparent opacity={0.75} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      <mesh position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[21, 21]} />
        <meshBasicMaterial map={glowTex} color={primaryColor} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      {/* Perimeter beveled pylons */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return (
          <group key={i} position={[Math.cos(a) * 15.6, 0, Math.sin(a) * 15.6]} rotation={[0, -a, 0]}>
            <mesh geometry={pillarGeo} position={[0, 1.9, 0]} scale={[1.05, 3.8, 1.05]} material={matMetal} castShadow />
            <mesh position={[0, 4.15, 0]}>
              <octahedronGeometry args={[0.5, 0]} />
              <meshBasicMaterial color={i % 2 === 0 ? primaryColor : secondaryColor} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
});

/** Helper to populate instanced mesh matrices cleanly once on mount/biome change. */
function useInstancedSetup(
  ref: React.RefObject<THREE.InstancedMesh | null>,
  items: Array<{ x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; sx: number; sy: number; sz: number; color?: string }>,
) {
  useEffect(() => {
    const inst = ref.current;
    if (!inst || items.length === 0) return;
    items.forEach((it, i) => {
      _dummy.position.set(it.x, it.y, it.z);
      _dummy.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
      _dummy.scale.set(it.sx, it.sy, it.sz);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
      if (it.color) {
        _col.set(it.color);
        inst.setColorAt(i, _col);
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [ref, items]);
}

/**
 * Bespoke hero centerpieces, instanced outer-district props, and themed Boss Arena Rings
 * for Maps 2–12 — ALL authored with `scene/assetKit.ts` beveled/lathed/tubular geometry
 * + Sobel normal/roughness/metalness PBR maps + `MeshPhysicalMaterial` clearcoat!
 */
export const BiomeKitWorld = React.memo(function BiomeKitWorld({
  biome,
  poiDistricts,
  glowTex,
}: {
  biome: BiomeDef;
  poiDistricts: Array<{ name: string; x: number; z: number }>;
  glowTex: THREE.CanvasTexture;
}) {
  // Shared PBR texture sets (disposed cleanly on unmount)
  const metalPBR = useMemo(() => createBrushedGunmetalPBR('#cbd5e1'), []);
  const hexPBR = useMemo(() => createHexArmorTexture('#334155'), []);
  const concretePBR = useMemo(() => createConcreteBarrierTexture(), []);
  const stonePBR = useMemo(() => getBuildThemePBR('Sandstone'), []);
  const woodPBR = useMemo(() => getBuildThemePBR('Timber'), []);
  const brassPBR = useMemo(() => getBuildThemePBR('Clockwork'), []);
  const obsidianPBR = useMemo(() => getBuildThemePBR('Obsidian'), []);
  const cyberSignA = useMemo(() => createCyberSignTex('RIFT RAMEN', '電', '#22d3ee', '#f43f5e'), []);
  const cyberSignB = useMemo(() => createCyberSignTex('DATA VAULT', '光', '#a855f7', '#fbbf24'), []);

  useEffect(() => () => {
    metalPBR.dispose();
    hexPBR.dispose();
    concretePBR.dispose();
    cyberSignA.dispose();
    cyberSignB.dispose();
  }, [metalPBR, hexPBR, concretePBR, cyberSignA, cyberSignB]);

  // Cached sculpted geometries built via scene/assetKit.ts (zero sharp hero BoxGeometry!)
  const geos = useMemo(() => {
    const unitBevel = createRoundedBox(1, 1, 1, 0.09, 2);
    const chamferCol = createChamferPlate(1.2, 1.0, 1.2, 0.28, 0.08);
    const archSpan = createCableTube([[-11, 0, 0], [-9, 9.5, 0], [0, 13.5, 0], [9, 9.5, 0], [11, 0, 0]], 1.35, 20, 10);
    const rootArch = createCableTube([[-10, 0, 0], [-6.5, 7.5, 2], [0, 10.5, 0], [6.5, 7.5, -2], [10, 0, 0]], 1.4, 22, 10);
    const lighthouse = createLatheProfile([[4.8, 0], [4.4, 2], [3.6, 8], [3.0, 16], [2.6, 22], [3.3, 23.2], [2.4, 24.4], [2.4, 26.8], [0.05, 29.2]], 18, 'y');
    const ventChimney = createLatheProfile([[2.8, 0], [2.4, 2.2], [1.6, 5.2], [1.3, 8.2], [1.75, 9.2], [1.0, 9.4]], 14, 'y');
    const obelisk = createLatheProfile([[2.4, 0], [2.0, 1], [1.6, 10], [0.95, 16.5], [0.08, 20.5]], 4, 'y');
    const calderaSpire = createBeveledExtrude([[-4.4, 0], [4.4, 0], [3.2, 12], [1.4, 22], [0, 29], [-1.8, 20], [-3.6, 11]], 4.2, 0.45, 0.45, 2, false);
    const shipHull = createBeveledExtrude([[-4.8, -12], [4.8, -12], [5.4, 2], [3.6, 10.5], [0, 14.2], [-3.6, 10.5], [-5.4, 2]], 4.6, 0.42, 0.42, 2, false);
    shipHull.rotateX(Math.PI / 2);
    const starshipHull = createLatheProfile([[0.12, -13], [2.2, -9], [3.4, -3], [3.6, 4], [2.6, 9], [0.25, 12.5]], 16, 'z');
    const starshipWing = createBeveledExtrude([[-11, -2.5], [11, -2.5], [7.2, 3.2], [-7.2, 3.2]], 0.55, 0.14, 0.14, 2, false);
    starshipWing.rotateX(Math.PI / 2);
    const cauldron = createLatheProfile([[1.4, 0], [2.4, 0.9], [2.7, 2.2], [2.2, 3.1], [2.5, 3.45], [2.0, 3.45]], 16, 'y');
    const tankerCyl = createLatheProfile([[0.2, -7.2], [1.9, -5.8], [2.1, 0], [1.9, 5.8], [0.2, 7.2]], 14, 'z');
    const pipeArc = createCableTube([[-5, 0, 0], [-4.5, 7, 0], [-1.5, 9.5, 0], [1.5, 9.5, 0], [4.5, 7, 0], [5, 0, 0]], 0.65, 18, 8);
    const gothicArch = createBeveledExtrude([[-5.5, 0], [5.5, 0], [5.2, 13], [2.8, 21], [0, 27], [-2.8, 21], [-5.2, 13]], 2.2, 0.28, 0.28, 2, false);
    const iceberg = createBeveledExtrude([[-3.2, 0], [3.4, 0], [4.0, 4.2], [1.4, 10.5], [-0.8, 13.0], [-2.9, 7.2]], 3.6, 0.36, 0.36, 2, false);
    const tentRoof = createLatheProfile([[4.2, 0], [3.1, 1.3], [1.6, 2.5], [0.1, 3.4]], 8, 'y');
    const anchorCurve = createCableTube([[-1.6, 1.2, 0], [-1.1, 0.1, 0], [0, -0.4, 0], [1.1, 0.1, 0], [1.6, 1.2, 0]], 0.28, 14, 8);
    const shard = createBeveledExtrude([[-2.2, -1.2], [2.5, -0.8], [3.2, 1.6], [0.4, 2.8], [-2.8, 1.1]], 1.4, 0.22, 0.22, 2, false);
    const rockArch = createCableTube([[-12, 0, 0], [-9.5, 8.2, 0], [0, 12.2, 0], [9.5, 8.2, 0], [12, 0, 0]], 1.85, 18, 8);
    const railBarrel = createLatheProfile([[0.58, -5.2], [0.68, -2.5], [0.55, 1.5], [0.42, 5.2], [0.56, 5.5]], 12, 'z');
    return {
      unitBevel, chamferCol, archSpan, rootArch, lighthouse, ventChimney, obelisk,
      calderaSpire, shipHull, starshipHull, starshipWing, cauldron, tankerCyl,
      pipeArc, gothicArch, iceberg, tentRoof, anchorCurve, shard, rockArch, railBarrel,
    };
  }, []);
  useEffect(() => () => { Object.values(geos).forEach((g) => g.dispose()); }, [geos]);

  // Paired Physical PBR Materials reacting dynamically to scene.environment IBL!
  const mats = useMemo(() => {
    const gunmetal = makePhysicalPBRMat('#cbd5e1', metalPBR, { metalness: 0.9, clearcoat: 0.5, clearcoatRoughness: 0.18, envMapIntensity: 1.45 });
    const darkHex = makePhysicalPBRMat('#94a3b8', hexPBR, { metalness: 0.86, clearcoat: 0.58, clearcoatRoughness: 0.15, envMapIntensity: 1.4 });
    const brass = new THREE.MeshPhysicalMaterial({ color: '#e2a84b', map: brassPBR.map, normalMap: brassPBR.normalMap, roughnessMap: brassPBR.roughnessMap, metalness: 0.94, roughness: 1.0, clearcoat: 0.6, envMapIntensity: 1.65 });
    const stone = new THREE.MeshPhysicalMaterial({ color: '#e2d5be', map: stonePBR.map, normalMap: stonePBR.normalMap, roughnessMap: stonePBR.roughnessMap, metalness: 0.08, roughness: 1.0, clearcoat: 0.08, envMapIntensity: 0.85 });
    const wood = new THREE.MeshPhysicalMaterial({ color: '#b07b4f', map: woodPBR.map, normalMap: woodPBR.normalMap, roughnessMap: woodPBR.roughnessMap, metalness: 0.05, roughness: 1.0, clearcoat: 0.12, envMapIntensity: 0.78 });
    const obsidian = new THREE.MeshPhysicalMaterial({ color: '#58327a', map: obsidianPBR.map, normalMap: obsidianPBR.normalMap, roughnessMap: obsidianPBR.roughnessMap, metalness: 0.68, roughness: 1.0, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
    const concrete = new THREE.MeshStandardMaterial({ color: '#cbd5e1', map: concretePBR.map, normalMap: concretePBR.normalMap, roughnessMap: concretePBR.roughnessMap, roughness: 1.0, metalness: 0.12 });
    const rust = new THREE.MeshPhysicalMaterial({ color: '#8a4227', normalMap: concretePBR.normalMap, roughnessMap: concretePBR.roughnessMap, roughness: 1.0, metalness: 0.64, clearcoat: 0.16, envMapIntensity: 1.1 });
    const iceGlass = makePhysicalGlassMat('#bae6fd', 0.66, '#0284c7', 0.25);
    const biomeGlass = makePhysicalGlassMat(biome.accentColor, 0.34, biome.accentColor, 0.25);
    const mossStone = new THREE.MeshStandardMaterial({ color: '#4f624c', normalMap: concretePBR.normalMap, roughness: 0.88, metalness: 0.08 });
    const accentGlow = new THREE.MeshBasicMaterial({ color: biome.accentColor });
    const hazardGlow = new THREE.MeshBasicMaterial({ color: biome.hazardColor });
    const warmGlow = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const toxicGlow = new THREE.MeshBasicMaterial({ color: '#a3e635' });
    const magmaGlow = new THREE.MeshBasicMaterial({ color: '#fb923c' });
    return {
      gunmetal, darkHex, brass, stone, wood, obsidian, concrete, rust,
      iceGlass, biomeGlass, mossStone, accentGlow, hazardGlow, warmGlow, toxicGlow, magmaGlow,
    };
  }, [biome.accentColor, biome.hazardColor, metalPBR, hexPBR, concretePBR, stonePBR, woodPBR, brassPBR, obsidianPBR]);

  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); }, [mats]);

  // Animated centerpiece handles
  const spinARef = useRef<THREE.Group>(null);
  const spinBRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const floatMeshRef = useRef<THREE.InstancedMesh>(null);
  const districtInstARef = useRef<THREE.InstancedMesh>(null);
  const districtInstBRef = useRef<THREE.InstancedMesh>(null);
  const districtInstCRef = useRef<THREE.InstancedMesh>(null);

  // Deterministic outer-district prop transforms (reused across all 6 outer POIs!)
  const districtData = useMemo(() => {
    const rng = mulberry32(biome.index * 9091 + 17);
    const a: Array<{ x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; sx: number; sy: number; sz: number; color?: string }> = [];
    const b: Array<{ x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; sx: number; sy: number; sz: number; color?: string }> = [];
    const c: Array<{ x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; sx: number; sy: number; sz: number; color?: string }> = [];
    poiDistricts.forEach((pd, dIdx) => {
      const count = dIdx === 0 ? 4 : 6;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + rng() * 0.45;
        const rad = dIdx === 0 ? 28 + rng() * 14 : 24 + rng() * 42;
        const px = pd.x + Math.cos(ang) * rad;
        const pz = pd.z + Math.sin(ang) * rad;
        const sc = 0.8 + rng() * 0.85;
        a.push({ x: px, y: 0, z: pz, ry: rng() * Math.PI * 2, sx: sc, sy: sc * (0.85 + rng() * 0.45), sz: sc, color: biome.propColor });
        b.push({ x: px + Math.cos(ang + 1.1) * 9, y: biome.id === 'the_zero_rift' ? 6 + rng() * 14 : 0, z: pz + Math.sin(ang + 1.1) * 9, rx: biome.id === 'the_zero_rift' ? rng() * 0.7 : 0, ry: rng() * Math.PI * 2, rz: biome.id === 'the_zero_rift' ? rng() * 0.6 : 0, sx: sc * 0.9, sy: sc, sz: sc * 0.9, color: biome.accentColor });
        c.push({ x: px - Math.sin(ang) * 7, y: biome.id === 'verdant_canopy' || biome.id === 'whispering_mire' ? 3.5 + rng() * 2.5 : 1.0, z: pz + Math.cos(ang) * 7, ry: rng() * Math.PI * 2, sx: 0.75 + rng() * 0.6, sy: 0.75 + rng() * 0.6, sz: 0.75 + rng() * 0.6, color: biome.hazardColor });
      }
    });
    return { a, b, c };
  }, [biome.id, biome.index, biome.propColor, biome.accentColor, biome.hazardColor, poiDistricts]);

  useInstancedSetup(districtInstARef, districtData.a);
  useInstancedSetup(districtInstBRef, districtData.b);
  useInstancedSetup(districtInstCRef, districtData.c);

  // Per-frame lightweight animation for rotating lighthouse beam, gears, radar dishes, void rings, rising embers/shards
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (spinARef.current) {
      if (biome.id === 'clockwork_citadel') spinARef.current.rotation.z = t * 0.35;
      else if (biome.id === 'glacier_drift_station') spinARef.current.rotation.y = t * 0.8;
      else spinARef.current.rotation.y = t * 0.32;
    }
    if (spinBRef.current) {
      if (biome.id === 'clockwork_citadel') spinBRef.current.rotation.z = -t * 0.52;
      else spinBRef.current.rotation.y = -t * 0.45;
      if (biome.id === 'astral_monolith' || biome.id === 'the_zero_rift') spinBRef.current.rotation.x = Math.sin(t * 0.4) * 0.25;
    }
    if (beamRef.current) {
      beamRef.current.rotation.y = t * 0.68;
    }
    if (floatMeshRef.current) {
      const n = floatMeshRef.current.count;
      for (let i = 0; i < n; i++) {
        if (biome.id === 'cinder_spire_caldera' || biome.id === 'clockwork_citadel') {
          const rise = ((t * 4.5 + i * 2.1) % 16);
          const ox = Math.sin(i * 3.1) * 14 + Math.sin(t * 1.4 + i) * 1.4;
          const oz = -18 + Math.cos(i * 2.3) * 12;
          _dummy.position.set(ox, 1.5 + rise, oz);
          _dummy.rotation.set(t + i, t * 0.7, 0);
          const s = (1 - rise / 16) * 0.55;
          _dummy.scale.set(s, s, s);
        } else {
          // Orbiting fractured monolith shards (Astral / Zero-Rift)
          const ang = (i / Math.max(1, n)) * Math.PI * 2 + t * (0.24 + (i % 3) * 0.06);
          const r = 15 + (i % 4) * 5.5;
          _dummy.position.set(Math.cos(ang) * r, 9 + Math.sin(t * 1.1 + i) * 3.2 + (i % 3) * 4, -22 + Math.sin(ang) * r);
          _dummy.rotation.set(t * 0.4 + i, ang, Math.cos(t * 0.3 + i) * 0.4);
          const s = 0.8 + (i % 3) * 0.35;
          _dummy.scale.set(s, s, s);
        }
        _dummy.updateMatrix();
        floatMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      floatMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  // === 1. NEON UNDERCITY ===
  if (biome.id === 'neon_undercity') {
    return (
      <group>
        {/* Cyberpunk Mega-Archway framing the Central Vault */}
        <group position={[0, 0, -16]}>
          <mesh geometry={geos.archSpan} material={mats.darkHex} castShadow />
          <mesh geometry={geos.unitBevel} position={[-13, 9, 0]} scale={[5.6, 18, 5.6]} material={mats.gunmetal} castShadow />
          <mesh geometry={geos.unitBevel} position={[13, 9, 0]} scale={[5.6, 18, 5.6]} material={mats.gunmetal} castShadow />
          <mesh position={[-13, 12, 3.05]}><planeGeometry args={[3.4, 6.8]} /><meshBasicMaterial map={cyberSignA} /></mesh>
          <mesh position={[13, 12, 3.05]}><planeGeometry args={[3.4, 6.8]} /><meshBasicMaterial map={cyberSignB} /></mesh>
          <mesh position={[0, 14.5, 0]} material={mats.accentGlow}><torusGeometry args={[3.2, 0.22, 8, 24]} /></mesh>
        </group>
        {/* Flanking Neon Noodle Stalls */}
        {[-24, 24].map((sx, i) => (
          <group key={i} position={[sx, 0, 4]} rotation={[0, i === 0 ? 1.1 : -1.1, 0]}>
            <mesh geometry={geos.unitBevel} position={[0, 1.4, 0]} scale={[7.2, 2.8, 3.8]} material={mats.darkHex} />
            <mesh geometry={geos.unitBevel} position={[0, 3.6, 0.8]} rotation={[0.32, 0, 0]} scale={[8.2, 0.28, 3.2]} material={i === 0 ? mats.accentGlow : mats.hazardGlow} />
            {[-2.2, 0, 2.2].map((lx, li) => (
              <mesh key={li} position={[lx, 2.7, 1.8]} material={li % 2 === 0 ? mats.warmGlow : mats.hazardGlow}><sphereGeometry args={[0.28, 8, 8]} /></mesh>
            ))}
          </group>
        ))}
        <BossArenaRing primaryColor="#22d3ee" secondaryColor="#f43f5e" pillarGeo={geos.chamferCol} matMetal={mats.darkHex} glowTex={glowTex} style="oct" />
        {/* Instanced Server Monoliths, Monorail Track Spans & Holo Lanterns across districts */}
        <instancedMesh ref={districtInstARef} args={[geos.unitBevel, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.darkHex} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.archSpan, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.gunmetal} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#22d3ee" />
        </instancedMesh>
      </group>
    );
  }

  // === 2. VERDANT CANOPY ===
  if (biome.id === 'verdant_canopy') {
    return (
      <group>
        {/* Towering Stepped Jungle Temple */}
        <group position={[0, 0, -26]}>
          {[0, 1, 2, 3].map((tier) => {
            const w = 20 - tier * 3.8;
            const d = 12 - tier * 2.1;
            return (
              <mesh key={tier} geometry={geos.unitBevel} position={[0, tier * 3.4 + 1.7, 0]} scale={[w, 3.6, d]} material={mats.mossStone} castShadow receiveShadow />
            );
          })}
          <mesh position={[0, 15.8, 0]} material={mats.accentGlow}><octahedronGeometry args={[2.4, 0]} /></mesh>
          <mesh position={[0, 15.8, 0]}><torusGeometry args={[3.4, 0.22, 8, 24]} /><meshBasicMaterial color="#fde047" /></mesh>
        </group>
        {/* Giant Root Arches & Woven Rope Bridge Pylons */}
        <group position={[0, 0, -8]}>
          <mesh geometry={geos.rootArch} material={mats.wood} scale={[1.6, 1.35, 1.2]} castShadow />
          <mesh geometry={geos.chamferCol} position={[-16, 4.5, 0]} scale={[2.4, 9, 2.4]} material={mats.mossStone} />
          <mesh geometry={geos.chamferCol} position={[16, 4.5, 0]} scale={[2.4, 9, 2.4]} material={mats.mossStone} />
          <mesh position={[-16, 9.6, 0]} material={mats.accentGlow}><sphereGeometry args={[0.9, 10, 10]} /></mesh>
          <mesh position={[16, 9.6, 0]} material={mats.accentGlow}><sphereGeometry args={[0.9, 10, 10]} /></mesh>
        </group>
        <BossArenaRing primaryColor="#4ade80" secondaryColor="#f59e0b" pillarGeo={geos.chamferCol} matMetal={mats.mossStone} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.obelisk, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.mossStone} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.rootArch, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.wood} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#86efac" />
        </instancedMesh>
      </group>
    );
  }

  // === 3. SUNKEN CORAL ATOLL ===
  if (biome.id === 'sunken_coral_atoll') {
    return (
      <group>
        {/* Sweeping Fresnel Lighthouse Tower */}
        <group position={[-22, 0, -22]}>
          <mesh geometry={geos.lighthouse} material={mats.stone} castShadow receiveShadow />
          <mesh position={[0, 25.0, 0]} material={mats.biomeGlass}><cylinderGeometry args={[2.1, 2.1, 3.0, 14]} /></mesh>
          <mesh position={[0, 25.2, 0]} material={mats.warmGlow}><sphereGeometry args={[1.35, 12, 12]} /></mesh>
          <mesh ref={beamRef} position={[0, 25.2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[5.5, 58, 12, 1, true]} />
            <meshBasicMaterial color="#fef08a" transparent opacity={0.14} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
        {/* Tilted Rusted Freighter Hull Wreck */}
        <group position={[22, 1.4, -18]} rotation={[0.08, -0.45, 0.24]}>
          <mesh geometry={geos.shipHull} material={mats.rust} castShadow />
          <mesh geometry={geos.unitBevel} position={[0, 4.4, -4]} scale={[5.2, 4.6, 5.2]} material={mats.gunmetal} />
          <mesh position={[0, 8.2, -4]} material={mats.hazardGlow}><sphereGeometry args={[0.55, 8, 8]} /></mesh>
        </group>
        <group position={[0, 0, -28]}>
          <mesh geometry={geos.rootArch} scale={[0.9, 0.8, 0.9]} material={mats.hazardGlow} />
        </group>
        <BossArenaRing primaryColor="#2dd4bf" secondaryColor="#fb7185" pillarGeo={geos.chamferCol} matMetal={mats.rust} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.anchorCurve, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.rust} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.rootArch, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.biomeGlass} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.chamferCol, undefined, districtData.c.length]} frustumCulled={false}>
          <primitive object={mats.wood} attach="material" />
        </instancedMesh>
      </group>
    );
  }

  // === 4. CINDER SPIRE CALDERA ===
  if (biome.id === 'cinder_spire_caldera') {
    return (
      <group>
        <group position={[-16, 13, -22]}><mesh geometry={geos.calderaSpire} material={mats.obsidian} castShadow /><mesh position={[0, 12, 0]} material={mats.magmaGlow}><octahedronGeometry args={[1.6, 0]} /></mesh></group>
        <group position={[16, 13, -22]}><mesh geometry={geos.calderaSpire} material={mats.obsidian} castShadow /><mesh position={[0, 12, 0]} material={mats.magmaGlow}><octahedronGeometry args={[1.6, 0]} /></mesh></group>
        <group position={[-24, 0, 2]}><mesh geometry={geos.ventChimney} scale={1.15} material={mats.obsidian} /></group>
        <group position={[24, 0, 2]}><mesh geometry={geos.ventChimney} scale={1.15} material={mats.obsidian} /></group>
        {/* Glowing Magma Bridge Causeway flanking vault */}
        <mesh geometry={geos.unitBevel} position={[0, 0.2, -26]} scale={[26, 0.36, 4.4]} material={mats.obsidian} />
        <mesh position={[0, 0.42, -24.1]} material={mats.magmaGlow}><boxGeometry args={[25, 0.14, 0.35]} /></mesh>
        <mesh position={[0, 0.42, -27.9]} material={mats.magmaGlow}><boxGeometry args={[25, 0.14, 0.35]} /></mesh>
        <instancedMesh ref={floatMeshRef} args={[geos.shard, undefined, 24]} frustumCulled={false}>
          <meshBasicMaterial color="#fb923c" />
        </instancedMesh>
        <BossArenaRing primaryColor="#fb923c" secondaryColor="#ef4444" pillarGeo={geos.chamferCol} matMetal={mats.obsidian} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.ventChimney, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.obsidian} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.obelisk, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.obsidian} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.shard, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#f97316" />
        </instancedMesh>
      </group>
    );
  }

  // === 5. GLACIER DRIFT STATION ===
  if (biome.id === 'glacier_drift_station') {
    return (
      <group>
        {/* Geodesic Arctic Research Dome */}
        <group position={[-18, 0, -20]}>
          <mesh position={[0, 0.8, 0]} material={mats.gunmetal}><cylinderGeometry args={[7.2, 7.8, 1.6, 16]} /></mesh>
          <mesh position={[0, 1.6, 0]} material={mats.iceGlass}><icosahedronGeometry args={[6.6, 1]} /></mesh>
          <mesh position={[0, 8.6, 0]} material={mats.accentGlow}><torusGeometry args={[1.6, 0.16, 8, 20]} /></mesh>
        </group>
        {/* Icebreaker Freighter Prow */}
        <group position={[20, 2.2, -18]} rotation={[0.14, -0.55, -0.08]}>
          <mesh geometry={geos.shipHull} material={mats.gunmetal} castShadow />
          <mesh geometry={geos.unitBevel} position={[0, 4.2, -3]} scale={[5.0, 5.2, 6.2]} material={mats.concrete} />
        </group>
        {/* Aurora-lit rotating radar mast */}
        <group position={[0, 0, -28]}>
          <mesh geometry={geos.chamferCol} position={[0, 5.5, 0]} scale={[1.8, 11, 1.8]} material={mats.gunmetal} />
          <group ref={spinARef} position={[0, 12, 0]}>
            <mesh geometry={geos.unitBevel} scale={[7.2, 0.9, 1.4]} material={mats.iceGlass} />
            <mesh position={[-3.6, 0, 0]} material={mats.hazardGlow}><sphereGeometry args={[0.42, 8, 8]} /></mesh>
            <mesh position={[3.6, 0, 0]} material={mats.accentGlow}><sphereGeometry args={[0.42, 8, 8]} /></mesh>
          </group>
        </group>
        <BossArenaRing primaryColor="#38bdf8" secondaryColor="#f43f5e" pillarGeo={geos.chamferCol} matMetal={mats.gunmetal} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.iceberg, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.iceGlass} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.chamferCol, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.gunmetal} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#bae6fd" />
        </instancedMesh>
      </group>
    );
  }

  // === 6. RUSTBELT BADLANDS ===
  if (biome.id === 'rustbelt_badlands') {
    return (
      <group>
        {/* Towering Oil Derrick Trusses */}
        {[-18, 18].map((ox, i) => (
          <group key={i} position={[ox, 0, -20]}>
            <mesh geometry={geos.chamferCol} position={[0, 11, 0]} scale={[2.6, 22, 2.6]} material={mats.rust} castShadow />
            <mesh geometry={geos.unitBevel} position={[0, 8, 0]} scale={[6.8, 1.0, 6.8]} material={mats.gunmetal} />
            <mesh geometry={geos.unitBevel} position={[0, 16, 0]} scale={[5.0, 0.9, 5.0]} material={mats.gunmetal} />
            <mesh position={[0, 23.2, 0]} material={mats.hazardGlow}><sphereGeometry args={[0.65, 8, 8]} /></mesh>
          </group>
        ))}
        {/* Rusty Tanker Wrecks flanking plaza */}
        {[-24, 24].map((tx, i) => (
          <group key={`tk_${i}`} position={[tx, 2.1, 6]} rotation={[0, i === 0 ? 0.35 : -0.35, 0]}>
            <mesh geometry={geos.tankerCyl} material={mats.rust} castShadow />
            <mesh geometry={geos.unitBevel} position={[0, -0.8, 7.6]} scale={[3.4, 2.4, 2.8]} material={mats.gunmetal} />
          </group>
        ))}
        <BossArenaRing primaryColor="#f59e0b" secondaryColor="#ef4444" pillarGeo={geos.chamferCol} matMetal={mats.rust} glowTex={glowTex} style="oct" />
        <instancedMesh ref={districtInstARef} args={[geos.tankerCyl, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.rust} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.pipeArc, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.concrete} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#f59e0b" />
        </instancedMesh>
      </group>
    );
  }

  // === 7. GILDED SAND SEA ===
  if (biome.id === 'gilded_sand_sea') {
    return (
      <group>
        {/* Grand Stepped Sandstone Pyramid w/ Glowing Gold Capstone */}
        <group position={[0, 0, -26]}>
          {[0, 1, 2, 3, 4].map((step) => {
            const w = 22 - step * 3.6;
            const d = 14 - step * 2.2;
            return (
              <mesh key={step} geometry={geos.unitBevel} position={[0, step * 3.6 + 1.8, 0]} scale={[w, 3.8, d]} material={mats.stone} castShadow receiveShadow />
            );
          })}
          <mesh position={[0, 20.6, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[3.4, 4.6, 4]} />
            <meshPhysicalMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.9} metalness={0.95} roughness={0.14} clearcoat={1.0} envMapIntensity={1.7} />
          </mesh>
        </group>
        {/* Obelisk & Guardian Avenue */}
        {[-14, 14].map((ox, i) => (
          <group key={i} position={[ox, 0, -4]}>
            <mesh geometry={geos.obelisk} scale={[0.78, 0.72, 0.78]} material={mats.stone} castShadow />
            <mesh position={[0, 15.2, 0]} material={mats.warmGlow}><octahedronGeometry args={[0.85, 0]} /></mesh>
          </group>
        ))}
        <BossArenaRing primaryColor="#fbbf24" secondaryColor="#ef4444" pillarGeo={geos.obelisk} matMetal={mats.stone} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.tentRoof, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.brass} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.rockArch, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.stone} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.obelisk, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#fbbf24" />
        </instancedMesh>
      </group>
    );
  }

  // === 8. ASTRAL MONOLITH ===
  if (biome.id === 'astral_monolith') {
    return (
      <group>
        {/* Orbiting Segmented Monolith Rings & Hard-Light Pylons */}
        <group position={[-18, 0, -18]}><mesh geometry={geos.obelisk} scale={[1.1, 1.0, 1.1]} material={mats.obsidian} /><mesh position={[0, 21.5, 0]} material={mats.accentGlow}><octahedronGeometry args={[1.1, 0]} /></mesh></group>
        <group position={[18, 0, -18]}><mesh geometry={geos.obelisk} scale={[1.1, 1.0, 1.1]} material={mats.obsidian} /><mesh position={[0, 21.5, 0]} material={mats.hazardGlow}><octahedronGeometry args={[1.1, 0]} /></mesh></group>
        <group ref={spinARef} position={[0, 21, -24]}>
          <mesh rotation={[Math.PI / 3, 0, 0]}><torusGeometry args={[11, 0.45, 10, 32]} /><meshBasicMaterial color="#a78bfa" /></mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 3, 0]}><torusGeometry args={[14, 0.28, 8, 32]} /><meshBasicMaterial color="#ec4899" /></mesh>
        </group>
        {/* Crashed Starship Fuselage Silhouette */}
        <group position={[26, 2.8, 2]} rotation={[0.22, -0.65, 0.18]}>
          <mesh geometry={geos.starshipHull} material={mats.gunmetal} castShadow />
          <mesh geometry={geos.starshipWing} material={mats.darkHex} />
          <mesh position={[0, 0, 12.2]} material={mats.accentGlow}><sphereGeometry args={[1.2, 10, 10]} /></mesh>
        </group>
        <instancedMesh ref={floatMeshRef} args={[geos.shard, undefined, 20]} frustumCulled={false}>
          <primitive object={mats.obsidian} attach="material" />
        </instancedMesh>
        <BossArenaRing primaryColor="#a78bfa" secondaryColor="#ec4899" pillarGeo={geos.chamferCol} matMetal={mats.obsidian} glowTex={glowTex} style="void" />
        <instancedMesh ref={districtInstARef} args={[geos.obelisk, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.obsidian} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.shard, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.biomeGlass} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#a78bfa" />
        </instancedMesh>
      </group>
    );
  }

  // === 9. WHISPERING MIRE ===
  if (biome.id === 'whispering_mire') {
    return (
      <group>
        {/* Gothic Drowned Cathedral Spire */}
        <group position={[0, 13.5, -26]}>
          <mesh geometry={geos.gothicArch} material={mats.mossStone} castShadow />
          <mesh position={[0, 4, 1.4]} material={mats.toxicGlow}><circleGeometry args={[2.1, 16]} /></mesh>
          <mesh position={[0, 15, 0]} material={mats.toxicGlow}><octahedronGeometry args={[1.2, 0]} /></mesh>
        </group>
        {/* Bubbling Toxic Cauldrons & Lantern Buoys */}
        {[-18, 18].map((cx, i) => (
          <group key={i} position={[cx, 0, -8]}>
            <mesh geometry={geos.cauldron} scale={1.3} material={mats.darkHex} />
            <mesh position={[0, 4.1, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.toxicGlow}><circleGeometry args={[2.5, 16]} /></mesh>
          </group>
        ))}
        <BossArenaRing primaryColor="#84cc16" secondaryColor="#22d3ee" pillarGeo={geos.chamferCol} matMetal={mats.mossStone} glowTex={glowTex} />
        <instancedMesh ref={districtInstARef} args={[geos.rootArch, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.wood} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.cauldron, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.darkHex} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#a3e635" />
        </instancedMesh>
      </group>
    );
  }

  // === 10. CLOCKWORK CITADEL ===
  if (biome.id === 'clockwork_citadel') {
    return (
      <group>
        {/* Interlocking Giant Rotating Brass Gear Towers */}
        <group position={[-16, 0, -20]}>
          <mesh geometry={geos.chamferCol} position={[0, 12, 0]} scale={[3.2, 24, 3.2]} material={mats.brass} castShadow />
          <group ref={spinARef} position={[0, 18, 3.6]}>
            <mesh material={mats.brass}><torusGeometry args={[7.2, 0.95, 10, 18]} /></mesh>
            <mesh geometry={geos.unitBevel} scale={[15.5, 1.4, 1.1]} material={mats.brass} />
            <mesh geometry={geos.unitBevel} scale={[1.4, 15.5, 1.1]} material={mats.brass} />
          </group>
        </group>
        <group position={[16, 0, -20]}>
          <mesh geometry={geos.chamferCol} position={[0, 12, 0]} scale={[3.2, 24, 3.2]} material={mats.brass} castShadow />
          <group ref={spinBRef} position={[0, 14, 3.6]}>
            <mesh material={mats.brass}><torusGeometry args={[5.8, 0.85, 10, 14]} /></mesh>
            <mesh geometry={geos.unitBevel} scale={[12.5, 1.2, 1.0]} material={mats.rust} />
            <mesh geometry={geos.unitBevel} scale={[1.2, 12.5, 1.0]} material={mats.rust} />
          </group>
        </group>
        {/* Steam Vent Pipes & Rail-Cannon Emplacements */}
        {[-24, 24].map((rx, i) => (
          <group key={i} position={[rx, 0, 4]}>
            <mesh geometry={geos.pipeArc} scale={0.95} material={mats.brass} />
            <mesh geometry={geos.railBarrel} position={[0, 3.8, -1.2]} rotation={[0.18, i === 0 ? -0.2 : 0.2, 0]} scale={0.75} material={mats.gunmetal} />
          </group>
        ))}
        <instancedMesh ref={floatMeshRef} args={[geos.shard, undefined, 20]} frustumCulled={false}>
          <meshBasicMaterial color="#fbbf24" />
        </instancedMesh>
        <BossArenaRing primaryColor="#fbbf24" secondaryColor="#f97316" pillarGeo={geos.chamferCol} matMetal={mats.brass} glowTex={glowTex} style="gear" />
        <instancedMesh ref={districtInstARef} args={[geos.pipeArc, undefined, districtData.a.length]} frustumCulled={false}>
          <primitive object={mats.brass} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstBRef} args={[geos.railBarrel, undefined, districtData.b.length]} frustumCulled={false}>
          <primitive object={mats.gunmetal} attach="material" />
        </instancedMesh>
        <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
          <meshBasicMaterial color="#fbbf24" />
        </instancedMesh>
      </group>
    );
  }

  // === 11. THE ZERO-RIFT (ENDGAME) ===
  return (
    <group>
      {/* Swirling Void Vortex Ring & Apex Sovereign Altar */}
      <group position={[0, 0, -28]}>
        <mesh geometry={geos.unitBevel} position={[0, 1.8, 0]} scale={[16, 3.6, 8]} material={mats.obsidian} castShadow />
        <group ref={spinARef} position={[0, 18, 0]}>
          <mesh><sphereGeometry args={[4.4, 20, 20]} /><meshBasicMaterial color="#0b0316" /></mesh>
          <mesh><torusGeometry args={[9.5, 0.55, 10, 32]} /><meshBasicMaterial color="#e879f9" /></mesh>
          <mesh rotation={[Math.PI / 2.6, 0.4, 0]}><torusGeometry args={[12.8, 0.34, 8, 32]} /><meshBasicMaterial color="#f43f5e" /></mesh>
        </group>
      </group>
      {[-18, 18].map((ox, i) => (
        <group key={i} position={[ox, 0, -18]}>
          <mesh geometry={geos.obelisk} scale={[1.05, 0.85, 1.05]} material={mats.obsidian} />
          <mesh position={[0, 18.2, 0]} material={i === 0 ? mats.accentGlow : mats.hazardGlow}><octahedronGeometry args={[1.25, 0]} /></mesh>
        </group>
      ))}
      <instancedMesh ref={floatMeshRef} args={[geos.shard, undefined, 26]} frustumCulled={false}>
        <primitive object={mats.obsidian} attach="material" />
      </instancedMesh>
      <BossArenaRing primaryColor="#f43f5e" secondaryColor="#e879f9" pillarGeo={geos.obelisk} matMetal={mats.obsidian} glowTex={glowTex} style="void" />
      <instancedMesh ref={districtInstARef} args={[geos.obelisk, undefined, districtData.a.length]} frustumCulled={false}>
        <primitive object={mats.obsidian} attach="material" />
      </instancedMesh>
      <instancedMesh ref={districtInstBRef} args={[geos.shard, undefined, districtData.b.length]} frustumCulled={false}>
        <primitive object={mats.concrete} attach="material" />
      </instancedMesh>
      <instancedMesh ref={districtInstCRef} args={[geos.unitBevel, undefined, districtData.c.length]} frustumCulled={false}>
        <meshBasicMaterial color="#e879f9" />
      </instancedMesh>
    </group>
  );
});
