import * as THREE from 'three';
import type { FullPBRSet } from '../procedural';

/**
 * PERMANENT AAA ASSET KIT (`scene/assetKit.ts`)
 * Reusable high-craft geometry builders replacing raw sharp BoxGeometry silhouettes.
 * Every weapon, character, enemy, vehicle, station, and hero prop should be authored
 * with these chamfered / beveled / lathed / tubular primitives + paired PBR maps.
 */

const _roundedBoxCache = new Map<string, THREE.BufferGeometry>();
const _latheCache = new Map<string, THREE.BufferGeometry>();

/**
 * Creates a centered chamfered/beveled RoundedBox geometry that catches crisp specular
 * edge highlights on all 12 edges (zero sharp 90° plastic corners!).
 */
export function createRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.04,
  segs = 2,
): THREE.ExtrudeGeometry {
  const bevel = Math.max(0.002, Math.min(radius, w * 0.28, h * 0.28, d * 0.28));
  const innerW = Math.max(0.004, w - bevel * 2);
  const innerH = Math.max(0.004, h - bevel * 2);
  const innerD = Math.max(0.004, d - bevel * 2);
  const r = Math.max(0.001, Math.min(bevel * 0.72, innerW * 0.45, innerH * 0.45));

  const hw = innerW * 0.5;
  const hh = innerH * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(1, segs),
    curveSegments: Math.max(2, segs + 1),
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/** Cached rounded box getter for instanced meshes and repeated components. */
export function getCachedRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.04,
  segs = 2,
): THREE.BufferGeometry {
  const key = `rb_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${radius.toFixed(3)}_${segs}`;
  let geo = _roundedBoxCache.get(key);
  if (!geo) {
    geo = createRoundedBox(w, h, d, radius, segs);
    _roundedBoxCache.set(key, geo);
  }
  return geo;
}

/**
 * Sleek beveled ExtrudeGeometry silhouette centered on all axes.
 * Ideal for weapon receivers, armor breastplates, pauldrons, wings, fins, shields & vehicle hulls.
 * Pass `rotateToProfileSide = true` to orient the extruded thickness along X (weapon side-profile).
 */
export function createBeveledExtrude(
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.008,
  bevelThickness = bevelSize,
  bevelSegments = 2,
  rotateToProfileSide = false,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, depth),
    bevelEnabled: bevelSize > 0.0005,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.center();
  if (rotateToProfileSide) {
    geo.rotateY(Math.PI / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly turned LatheGeometry profile (radius, y pairs).
 * Ideal for fluted barrels, suppressors, muzzle brakes, scope tubes, exhaust bells, thruster nozzles, domes & vaults.
 */
export function createLatheProfile(
  profile: Array<[number, number]>,
  segs = 16,
  axis: 'y' | 'z' | 'x' = 'y',
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  else if (axis === 'x') geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Cached unit lathe helper keyed by explicit id. */
export function getCachedLathe(
  key: string,
  profile: Array<[number, number]>,
  segs = 16,
  axis: 'y' | 'z' | 'x' = 'y',
): THREE.BufferGeometry {
  let geo = _latheCache.get(key);
  if (!geo) {
    geo = createLatheProfile(profile, segs, axis);
    _latheCache.set(key, geo);
  }
  return geo;
}

/**
 * Smooth curved CatmullRomCurve3 TubeGeometry for hoses, power cables, rifle slings,
 * roll cages, suspension struts, and exhaust manifolds.
 */
export function createCableTube(
  points: Array<[number, number, number]>,
  radius = 0.012,
  tubularSegments = 14,
  radialSegments = 8,
  closed = false,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
  );
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  geo.computeVertexNormals();
  return geo;
}

/** Octagonal chamfered armor plate (convenient shortcut for pauldrons, shields, hatches & panels). */
export function createChamferPlate(
  w: number,
  h: number,
  d: number,
  chamferRatio = 0.24,
  bevel = 0.02,
): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = Math.min(hw, hh) * chamferRatio;
  return createBeveledExtrude(
    [
      [-hw + c, -hh],
      [hw - c, -hh],
      [hw, -hh + c],
      [hw, hh - c],
      [hw - c, hh],
      [-hw + c, hh],
      [-hw, hh - c],
      [-hw, -hh + c],
    ],
    d,
    bevel,
    bevel,
    2,
    false,
  );
}

/** Factory for high-craft MeshPhysicalMaterial metal/armor paired with full PBR maps. */
export function makePhysicalPBRMat(
  color: string,
  pbr: FullPBRSet,
  opts?: {
    metalness?: number;
    roughness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    normalScale?: number;
    envMapIntensity?: number;
    reflectivity?: number;
  },
): THREE.Material {
  const ns = opts?.normalScale ?? 0.9;
  return new THREE.MeshPhysicalMaterial({
    color,
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(ns, ns),
    roughnessMap: pbr.roughnessMap,
    metalnessMap: pbr.metalnessMap,
    metalness: opts?.metalness ?? 0.9,
    roughness: opts?.roughness ?? 1.0, // roughnessMap drives final micro-roughness!
    clearcoat: opts?.clearcoat ?? 0.42,
    clearcoatRoughness: opts?.clearcoatRoughness ?? 0.18,
    reflectivity: opts?.reflectivity ?? 0.85,
    envMapIntensity: opts?.envMapIntensity ?? 1.35,
  });
}

/** Glossy reflective physical glass / scope lens / canopy material (reads scene.environment sharply!). */
export function makePhysicalGlassMat(
  color = '#7dd3fc',
  opacity = 0.34,
  emissive = '#000000',
  emissiveIntensity = 0,
): THREE.Material {
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 1.9,
    transparent: true,
    opacity,
  });
}

/** Common lathe profiles reused across weapons, skiff, thrusters, vaults, and Citadel bays. */
export const COMMON_PROFILES = {
  /** Turned thruster nozzle bell (axis 'y' or 'z'). */
  thrusterBell: [
    [0.14, 0.24],
    [0.16, 0.16],
    [0.11, 0.06],
    [0.18, -0.08],
    [0.26, -0.22],
    [0.22, -0.24],
    [0.14, -0.1],
  ] as Array<[number, number]>,
  /** Fluted tactical rifle barrel + crowned muzzle. */
  muzzleBrake: [
    [0.017, 0],
    [0.026, 0.008],
    [0.026, 0.022],
    [0.019, 0.028],
    [0.029, 0.042],
    [0.029, 0.056],
    [0.022, 0.066],
    [0.015, 0.072],
  ] as Array<[number, number]>,
  /** Stepped scope tube housing with objective bell flare. */
  scopeTube: [
    [0.024, -0.1],
    [0.032, -0.095],
    [0.032, -0.05],
    [0.024, -0.035],
    [0.024, 0.045],
    [0.029, 0.065],
    [0.029, 0.095],
    [0.022, 0.1],
  ] as Array<[number, number]>,
  /** Sculpted armored Drop Pod capsule (sits flat at bottom y=0 -> top nose y=4.0). */
  dropPodCapsule: [
    [0.01, 0],
    [1.65, 0.04],
    [1.82, 0.25],
    [1.68, 1.4],
    [1.42, 2.55],
    [1.08, 3.25],
    [0.52, 3.85],
    [0.01, 4.15],
  ] as Array<[number, number]>,
  /** Stepped armored turret pedestal. */
  turretBase: [
    [0.88, 0],
    [0.84, 0.18],
    [0.64, 0.34],
    [0.52, 0.6],
    [0.42, 0.88],
    [0.34, 1.0],
  ] as Array<[number, number]>,
};
