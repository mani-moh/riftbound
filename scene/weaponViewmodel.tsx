import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  createBrushedGunmetalPBR,
  createGripCheckeringPBR,
  createHexArmorTexture,
} from '../procedural';
import { ENCHANT_TIER_COLOR } from '../systems/enchantingEngine';
import { getMultitoolTierDef } from '../systems/harvestingEngine';
import type { WeaponDef } from '../types';
import {
  COMMON_PROFILES,
  createBeveledExtrude,
  createCableTube,
  createLatheProfile,
  createRoundedBox,
  makePhysicalGlassMat,
  makePhysicalPBRMat,
} from './assetKit';

/** Exact optical/iron-sight alignment config per weapon & optic (single source of truth for ADS!). */
export interface WeaponAdsConfig {
  aimY: number;
  aimZ: number;
  zoomFovOffset: number;
  sensMult: number;
  useScopeOverlay: boolean;
  zoomLabel: string;
}

export function getWeaponAdsConfig(
  weapon: WeaponDef,
  hasOptic: boolean,
  opticKind?: string,
): WeaponAdsConfig {
  const cls = weapon.cls;
  const bh = weapon.behavior ?? 'standard';
  if (weapon.isMelee) {
    return { aimY: -0.22, aimZ: -0.46, zoomFovOffset: 0, sensMult: 1, useScopeOverlay: false, zoomLabel: '1.0x' };
  }
  const isThermal = opticKind === 'opt_thermal';
  if (bh === 'pierce_lance') {
    return { aimY: -0.105, aimZ: -0.25, zoomFovOffset: 52, sensMult: 0.32, useScopeOverlay: true, zoomLabel: '10.0x' };
  }
  if (bh === 'crossbow') {
    return { aimY: -0.088, aimZ: -0.28, zoomFovOffset: 30, sensMult: 0.56, useScopeOverlay: isThermal, zoomLabel: isThermal ? '3.0x THM' : '2.4x' };
  }
  if (bh === 'twin_smg') {
    return { aimY: -0.145, aimZ: -0.34, zoomFovOffset: 10, sensMult: 0.85, useScopeOverlay: false, zoomLabel: '1.1x' };
  }
  if (bh === 'ricochet') {
    return { aimY: hasOptic ? -0.086 : -0.056, aimZ: -0.34, zoomFovOffset: 18, sensMult: 0.72, useScopeOverlay: false, zoomLabel: '1.4x' };
  }
  if (bh === 'flak') {
    return { aimY: hasOptic ? -0.094 : -0.074, aimZ: -0.32, zoomFovOffset: 14, sensMult: 0.8, useScopeOverlay: false, zoomLabel: '1.2x' };
  }
  if (bh === 'gravity_carbine') {
    return { aimY: -0.092, aimZ: -0.3, zoomFovOffset: hasOptic ? 24 : 20, sensMult: 0.66, useScopeOverlay: isThermal, zoomLabel: isThermal ? '3.0x THM' : '2.0x' };
  }
  if (bh === 'swarm_rocket') {
    return { aimY: -0.1, aimZ: -0.34, zoomFovOffset: 18, sensMult: 0.72, useScopeOverlay: false, zoomLabel: '1.5x' };
  }
  if (bh === 'solar_beam') {
    return { aimY: -0.09, aimZ: -0.31, zoomFovOffset: 24, sensMult: 0.62, useScopeOverlay: isThermal, zoomLabel: isThermal ? '3.0x THM' : '1.8x' };
  }
  if (cls === 'Sniper') {
    return { aimY: -0.105, aimZ: -0.26, zoomFovOffset: 48, sensMult: 0.36, useScopeOverlay: true, zoomLabel: '8.0x' };
  }
  if (cls === 'DMR') {
    return { aimY: -0.105, aimZ: -0.28, zoomFovOffset: 36, sensMult: 0.48, useScopeOverlay: true, zoomLabel: '4.0x' };
  }
  if (isThermal) {
    return { aimY: -0.102, aimZ: -0.28, zoomFovOffset: 32, sensMult: 0.54, useScopeOverlay: true, zoomLabel: '3.0x THM' };
  }
  if (cls === 'Bow') {
    return { aimY: -0.02, aimZ: -0.32, zoomFovOffset: 24, sensMult: 0.68, useScopeOverlay: false, zoomLabel: '1.8x' };
  }
  if (cls === 'Energy') {
    return { aimY: -0.088, aimZ: -0.32, zoomFovOffset: 22, sensMult: 0.66, useScopeOverlay: false, zoomLabel: '1.6x' };
  }
  if (cls === 'Launcher') {
    return { aimY: -0.095, aimZ: -0.34, zoomFovOffset: 18, sensMult: 0.72, useScopeOverlay: false, zoomLabel: '1.4x' };
  }
  if (cls === 'LMG') {
    return { aimY: hasOptic ? -0.106 : -0.092, aimZ: -0.31, zoomFovOffset: 20, sensMult: 0.68, useScopeOverlay: false, zoomLabel: '1.5x' };
  }
  if (cls === 'Shotgun') {
    return { aimY: hasOptic ? -0.092 : -0.072, aimZ: -0.32, zoomFovOffset: 14, sensMult: 0.8, useScopeOverlay: false, zoomLabel: '1.2x' };
  }
  if (cls === 'Pistol') {
    return { aimY: hasOptic ? -0.086 : -0.056, aimZ: -0.35, zoomFovOffset: 14, sensMult: 0.78, useScopeOverlay: false, zoomLabel: '1.2x' };
  }
  if (cls === 'SMG') {
    return { aimY: hasOptic ? -0.092 : -0.076, aimZ: -0.33, zoomFovOffset: 16, sensMult: 0.76, useScopeOverlay: false, zoomLabel: '1.3x' };
  }
  return { aimY: -0.092, aimZ: -0.3, zoomFovOffset: hasOptic ? 24 : 20, sensMult: 0.66, useScopeOverlay: false, zoomLabel: hasOptic ? '2.0x' : '1.5x' };
}

export interface WeaponRigHandles {
  root: THREE.Group | null;
  body: THREE.Group | null;
  bolt: THREE.Object3D | null;
  mag: THREE.Object3D | null;
  pump: THREE.Object3D | null;
  rotor: THREE.Object3D | null;
  laserBeam: THREE.Mesh | null;
  flash: THREE.Mesh | null;
  flashMat: THREE.MeshBasicMaterial | null;
  heatMat: THREE.MeshBasicMaterial | null;
  ledMats: THREE.MeshBasicMaterial[];
  reticleTex: THREE.CanvasTexture | null;
  metalTex: THREE.CanvasTexture | null;
}

export function createWeaponRigHandles(): WeaponRigHandles {
  return {
    root: null, body: null, bolt: null, mag: null, pump: null, rotor: null,
    laserBeam: null, flash: null, flashMat: null, heatMat: null, ledMats: [], reticleTex: null, metalTex: null,
  };
}

function makeCurvedMagGeo(width = 0.036): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.025, 0.06);
  s.lineTo(0.032, 0.06);
  s.quadraticCurveTo(0.048, -0.02, 0.062, -0.09);
  s.lineTo(0.006, -0.1);
  s.quadraticCurveTo(-0.008, -0.02, -0.025, 0.06);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  g.center();
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function createHoloReticleTexture(color: string): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, s, s);
    ctx.shadowColor = color; ctx.shadowBlur = 10; ctx.strokeStyle = color; ctx.lineWidth = 5;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 62, k * Math.PI * 0.5 + 0.25, (k + 1) * Math.PI * 0.5 - 0.25);
      ctx.stroke();
    }
    for (const [x1, y1, x2, y2] of [[s / 2, 34, s / 2, 66], [s / 2, s - 66, s / 2, s - 34], [34, s / 2, 66, s / 2], [s - 66, s / 2, s - 34, s / 2]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s / 2, s / 2, 7, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function ArmoredHand({
  position,
  rotation,
  gauntletMat,
  palmMat,
  knuckleMat,
  palmGeo,
  fingerGeo,
  accentColor,
  showWristHud = false,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  gauntletMat: THREE.Material;
  palmMat: THREE.Material;
  knuckleMat: THREE.Material;
  palmGeo: THREE.BufferGeometry;
  fingerGeo: THREE.BufferGeometry;
  accentColor: string;
  showWristHud?: boolean;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]} material={gauntletMat}>
        <cylinderGeometry args={[0.036, 0.044, 0.22, 12]} />
      </mesh>
      <mesh position={[0, 0.008, -0.05]} geometry={palmGeo} material={palmMat} />
      {[-0.02, -0.007, 0.007, 0.02].map((fx, i) => (
        <mesh key={i} position={[fx, 0.002, -0.105]} rotation={[0.85, 0, 0]} geometry={fingerGeo} material={knuckleMat} />
      ))}
      {showWristHud && (
        <mesh position={[0.024, 0.036, 0.05]} rotation={[Math.PI * 0.5, 0, 0]}>
          <boxGeometry args={[0.042, 0.088, 0.008]} />
          <meshBasicMaterial color={accentColor} />
        </mesh>
      )}
    </group>
  );
}

/**
 * AAA sculpted modular FPS weapon viewmodel rig using `scene/assetKit.ts` beveled/lathed/tubular
 * geometry and paired MeshPhysicalMaterial PBR maps (albedo + normalMap + roughnessMap + metalnessMap
 * + clearcoat reflecting `scene.environment`)! Supports ALL 24 weapons + Build Tablet + Mech cockpit.
 */
export const WeaponViewmodelRig = React.memo(function WeaponViewmodelRig({
  handlesRef,
  weapon,
  accentColor,
  hasOptic,
  opticKind,
  hasBarrel,
  barrelKind,
  hasMag,
  muzzleTex,
  buildMode,
  mechMode = false,
  toolTier = 1,
  enchantTier = 0,
  armorPrimaryColor = '#1e293b',
  armorTrimColor = '#38bdf8',
}: {
  handlesRef: React.MutableRefObject<WeaponRigHandles>;
  weapon: WeaponDef;
  accentColor: string;
  hasOptic: boolean;
  opticKind?: string;
  hasBarrel: boolean;
  barrelKind?: string;
  hasMag: boolean;
  muzzleTex: THREE.CanvasTexture;
  buildMode: boolean;
  mechMode?: boolean;
  toolTier?: number;
  enchantTier?: 0 | 1 | 2 | 3;
  armorPrimaryColor?: string;
  armorTrimColor?: string;
}) {
  const metalPBR = useMemo(() => createBrushedGunmetalPBR('#d8dee8'), []);
  const gripPBR = useMemo(() => createGripCheckeringPBR('#151b26'), []);
  const hexPBR = useMemo(() => createHexArmorTexture('#1e293b'), []);
  const reticleTex = useMemo(() => createHoloReticleTexture(accentColor), [accentColor]);
  const toolTierDef = useMemo(() => getMultitoolTierDef(toolTier), [toolTier]);

  // Paired MeshPhysicalMaterial suite catching real studio/sky IBL specular & clearcoat highlights!
  const mats = useMemo(() => {
    const body = makePhysicalPBRMat(weapon.color, metalPBR, {
      metalness: 0.92, clearcoat: 0.55, clearcoatRoughness: 0.16, normalScale: 0.95, envMapIntensity: 1.5,
    });
    const darkMetal = makePhysicalPBRMat('#1e293b', metalPBR, {
      metalness: 0.92, clearcoat: 0.35, clearcoatRoughness: 0.22, normalScale: 0.85, envMapIntensity: 1.45,
    });
    const gauntletMat = makePhysicalPBRMat(armorPrimaryColor, hexPBR, {
      metalness: 0.88, clearcoat: 0.55, clearcoatRoughness: 0.16, normalScale: 0.95, envMapIntensity: 1.45,
    });
    const slateSteel = makePhysicalPBRMat('#475569', metalPBR, {
      metalness: 0.94, clearcoat: 0.45, clearcoatRoughness: 0.16, normalScale: 0.8, envMapIntensity: 1.55,
    });
    const hexArmor = makePhysicalPBRMat('#e2e8f0', hexPBR, {
      metalness: 0.88, clearcoat: 0.6, clearcoatRoughness: 0.14, normalScale: 1.0, envMapIntensity: 1.45,
    });
    const grip = makePhysicalPBRMat('#ffffff', gripPBR, {
      metalness: 0.2, clearcoat: 0.08, clearcoatRoughness: 0.65, normalScale: 1.15, envMapIntensity: 0.7,
    });
    const brass = new THREE.MeshPhysicalMaterial({
      color: '#e5a93c', metalness: 0.96, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 1.65,
    });
    const chrome = new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1', metalness: 0.98, roughness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.75,
    });
    const lensGlass = makePhysicalGlassMat(accentColor, 0.36, accentColor, 0.22);
    const cable = new THREE.MeshPhysicalMaterial({
      color: '#0f172a', metalness: 0.45, roughness: 0.55, clearcoat: 0.2, envMapIntensity: 0.9,
    });
    const woodGrip = makePhysicalPBRMat('#8a4f28', gripPBR, {
      metalness: 0.08, clearcoat: 0.28, clearcoatRoughness: 0.38, normalScale: 0.9, envMapIntensity: 0.85,
    });
    const toolBody = makePhysicalPBRMat(toolTierDef.color, metalPBR, {
      metalness: toolTierDef.tier === 1 ? 0.22 : 0.88,
      clearcoat: toolTierDef.tier >= 4 ? 0.72 : 0.35,
      clearcoatRoughness: toolTierDef.tier >= 5 ? 0.1 : 0.24,
      normalScale: 0.95,
      envMapIntensity: toolTierDef.tier >= 4 ? 1.65 : 1.15,
    });
    const toolTrim = makePhysicalPBRMat(toolTierDef.trimColor, hexPBR, {
      metalness: 0.92,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
      normalScale: 0.9,
      envMapIntensity: 1.5,
    });
    const toolGlow = new THREE.MeshBasicMaterial({ color: toolTierDef.accent });
    const accentGlow = new THREE.MeshBasicMaterial({ color: accentColor });
    const runeColor = ENCHANT_TIER_COLOR[enchantTier];
    const runeShimmer = new THREE.MeshBasicMaterial({
      color: runeColor,
      transparent: true,
      opacity: enchantTier === 3 ? 0.92 : enchantTier === 2 ? 0.8 : 0.68,
    });
    return { body, darkMetal, gauntletMat, slateSteel, hexArmor, grip, brass, chrome, lensGlass, cable, woodGrip, toolBody, toolTrim, toolGlow, accentGlow, runeShimmer };
  }, [weapon.color, accentColor, toolTierDef, enchantTier, armorPrimaryColor, metalPBR, gripPBR, hexPBR]);

  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); }, [mats]);

  // High-craft cached sculpted geometries from scene/assetKit.ts
  const sculpted = useMemo(() => {
    const rifleRec = createBeveledExtrude([
      [-0.22, -0.028], [0.22, -0.028], [0.26, -0.006], [0.25, 0.036],
      [0.2, 0.048], [-0.19, 0.048], [-0.24, 0.028],
    ], 0.064, 0.008, 0.008, 2, true);
    const stock = createBeveledExtrude([
      [-0.1, -0.046], [0.1, -0.024], [0.11, 0.036], [-0.08, 0.038],
      [-0.11, 0.012], [-0.07, -0.02],
    ], 0.044, 0.007, 0.007, 2, true);
    const grip = createBeveledExtrude([
      [-0.028, 0.056], [0.022, 0.056], [0.042, -0.055], [-0.008, -0.062],
    ], 0.036, 0.006, 0.006, 2, true);
    const curvedMag = makeCurvedMagGeo(0.034);
    const muzzleLathe = createLatheProfile(COMMON_PROFILES.muzzleBrake, 16, 'z');
    const scopeLathe = createLatheProfile(COMMON_PROFILES.scopeTube, 18, 'z');
    const katanaBlade = createBeveledExtrude([
      [-0.28, -0.024], [0.24, -0.03], [0.33, 0.008], [0.26, 0.03], [-0.28, 0.024],
    ], 0.014, 0.004, 0.004, 2, true);
    const curvedKatana = createBeveledExtrude([
      [-0.32, -0.012], [0.1, -0.018], [0.36, 0.025], [0.42, 0.055],
      [0.14, 0.026], [-0.32, 0.026],
    ], 0.014, 0.004, 0.004, 2, true);
    const hammerHead = createBeveledExtrude([
      [-0.08, -0.07], [0.08, -0.07], [0.11, -0.03], [0.11, 0.03],
      [0.08, 0.07], [-0.08, 0.07], [-0.11, 0.03], [-0.11, -0.03],
    ], 0.22, 0.014, 0.014, 2, true);
    const pickBlade = createBeveledExtrude([
      [-0.04, -0.038], [0.14, -0.032], [0.23, -0.068], [0.19, -0.008],
      [0.06, 0.042], [-0.04, 0.038],
    ], 0.034, 0.006, 0.006, 2, true);
    const hatchetBlade = createBeveledExtrude([
      [-0.035, -0.055], [0.12, -0.082], [0.155, -0.01], [0.12, 0.062], [-0.035, 0.042],
    ], 0.032, 0.006, 0.006, 2, true);
    const toolCollar = createRoundedBox(0.084, 0.095, 0.092, 0.016, 2);

    // Beveled rounded handguards, shrouds, pods, tablet & armored hands
    const handguardStd = createRoundedBox(0.064, 0.064, 0.22, 0.012, 2);
    const handguardHeavy = createRoundedBox(0.092, 0.068, 0.24, 0.014, 2);
    const lowerRail = createRoundedBox(0.06, 0.034, 0.34, 0.008, 2);
    const mechPod = createRoundedBox(0.21, 0.23, 0.46, 0.028, 2);
    const tabletBody = createRoundedBox(0.25, 0.026, 0.18, 0.008, 2);
    const tabletGrip = createRoundedBox(0.03, 0.04, 0.17, 0.007, 2);
    const sawBody = createRoundedBox(0.16, 0.15, 0.34, 0.024, 2);
    const sawBar = createBeveledExtrude([
      [-0.22, -0.052], [0.22, -0.052], [0.26, -0.02], [0.26, 0.02], [0.22, 0.052], [-0.22, 0.052],
    ], 0.034, 0.006, 0.006, 2, true);
    const podHousing = createRoundedBox(0.19, 0.15, 0.56, 0.024, 2);
    const pumpGrip = createRoundedBox(0.068, 0.054, 0.2, 0.012, 2);
    const foreGrip = createRoundedBox(0.034, 0.078, 0.044, 0.009, 2);
    const boltTab = createRoundedBox(0.024, 0.03, 0.11, 0.006, 2);
    const pistolSlide = createRoundedBox(0.056, 0.044, 0.23, 0.009, 2);
    const palm = createRoundedBox(0.06, 0.044, 0.086, 0.011, 2);
    const finger = createRoundedBox(0.012, 0.015, 0.05, 0.004, 2);
    const holoSide = createRoundedBox(0.009, 0.05, 0.07, 0.002, 1);
    const holoTop = createRoundedBox(0.069, 0.009, 0.07, 0.002, 1);
    const peqBox = createRoundedBox(0.026, 0.03, 0.082, 0.006, 2);

    // Curved braided power cables & rollbar tubes
    const energyCable = createCableTube([
      [0.048, -0.03, -0.02],
      [0.075, -0.078, -0.14],
      [0.068, -0.055, -0.26],
      [0.042, 0.005, -0.34],
    ], 0.0075, 14, 7);
    const sawHandleTube = createCableTube([
      [-0.075, 0.04, 0.08],
      [-0.075, 0.11, 0.02],
      [0.075, 0.11, -0.08],
      [0.075, 0.04, -0.12],
    ], 0.011, 14, 8);
    const mechRollbar = createCableTube([
      [-0.68, 0.16, 0.1],
      [-0.58, 0.38, 0.08],
      [0.12, 0.38, 0.08],
      [0.24, 0.16, 0.1],
    ], 0.018, 16, 8);
    const slingLoop = createCableTube([
      [0.028, 0.01, 0.24],
      [0.058, -0.055, 0.2],
      [0.042, -0.07, 0.08],
    ], 0.0055, 10, 6);

    return {
      rifleRec, stock, grip, curvedMag, muzzleLathe, scopeLathe,
      katanaBlade, curvedKatana, hammerHead, pickBlade, hatchetBlade, toolCollar,
      handguardStd, handguardHeavy, lowerRail, mechPod, tabletBody, tabletGrip,
      sawBody, sawBar, podHousing, pumpGrip, foreGrip, boltTab, pistolSlide,
      palm, finger, holoSide, holoTop, peqBox,
      energyCable, sawHandleTube, mechRollbar, slingLoop,
    };
  }, []);

  useEffect(() => () => { Object.values(sculpted).forEach((g) => g.dispose()); }, [sculpted]);

  const ledMats = useMemo(
    () => Array.from({ length: 5 }, () => new THREE.MeshBasicMaterial({ color: accentColor })),
    [accentColor],
  );
  const heatMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    const h = handlesRef.current;
    h.ledMats = ledMats;
    h.reticleTex = reticleTex;
    h.metalTex = metalPBR.map;
    h.heatMat = heatMatRef.current;
    return () => { ledMats.forEach((m) => m.dispose()); };
  }, [handlesRef, ledMats, reticleTex, metalPBR]);

  useEffect(() => () => { metalPBR.dispose(); gripPBR.dispose(); hexPBR.dispose(); }, [metalPBR, gripPBR, hexPBR]);
  useEffect(() => () => { reticleTex.dispose(); }, [reticleTex]);

  const setBolt = (el: THREE.Object3D | null) => { handlesRef.current.bolt = el; };
  const setMag = (el: THREE.Object3D | null) => { handlesRef.current.mag = el; };
  const setPump = (el: THREE.Object3D | null) => { handlesRef.current.pump = el; };
  const setRotor = (el: THREE.Object3D | null) => { handlesRef.current.rotor = el; };
  const flashMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const rootRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    handlesRef.current.flashMat = flashMatRef.current;
    handlesRef.current.heatMat = heatMatRef.current;
  });
  useEffect(() => {
    const r = rootRef.current;
    if (!r) return;
    r.traverse((obj) => { obj.frustumCulled = false; });
  });

  const cls = weapon.cls;
  const bh = weapon.behavior ?? 'standard';
  const isLong = cls === 'Sniper' || cls === 'DMR';
  const isHeavy = cls === 'LMG' || cls === 'Launcher' || cls === 'Energy';
  const isCompact = cls === 'Pistol' || cls === 'SMG';
  const isScope = opticKind === 'opt_thermal' || cls === 'Sniper' || cls === 'DMR' || bh === 'pierce_lance';

  const bodyLen = isLong ? 0.56 : isHeavy ? 0.48 : cls === 'Pistol' ? 0.24 : cls === 'SMG' ? 0.34 : 0.44;
  const barrelLen = hasBarrel
    ? (barrelKind === 'bar_long' ? bodyLen * 0.72 : bodyLen * 0.52)
    : (isLong ? 0.38 : cls === 'Pistol' ? 0.12 : cls === 'SMG' ? 0.16 : 0.24);
  const muzzleZ = -bodyLen * 0.58 - barrelLen - 0.05;
  const opticY = isHeavy ? 0.106 : 0.092;
  const recScaleZ = bodyLen / 0.48;
  const recScaleX = isHeavy ? 1.48 : cls === 'Pistol' ? 0.78 : 1.05;

  return (
    <group
      ref={(el) => { rootRef.current = el; handlesRef.current.root = el; }}
      visible={false}
      frustumCulled={false}
      renderOrder={10}>
      <group ref={(el) => { handlesRef.current.body = el; }}>
        {mechMode ? (
          /* === HEAVY ARMORED WALKER COCKPIT ARMS (beveled pods + curved rollbar + rotary miniguns!) === */
          <group>
            {[-0.58, 0.12].map((ox, side) => (
              <group key={side} position={[ox, -0.06, -0.1]}>
                <mesh geometry={sculpted.mechPod} material={mats.hexArmor} />
                <mesh position={[0, 0.122, -0.02]}>
                  <boxGeometry args={[0.13, 0.032, 0.32]} />
                  <meshBasicMaterial color="#fbbf24" />
                </mesh>
                <mesh geometry={sculpted.energyCable} position={[side === 0 ? 0.06 : -0.1, 0.02, 0]} material={mats.cable} />
                <group ref={side === 1 ? setRotor : undefined} position={[0, -0.01, -0.44]}>
                  {[0, 1, 2, 3].map((bi) => {
                    const a = (bi / 4) * Math.PI * 2;
                    return (
                      <mesh key={bi} position={[Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.darkMetal}>
                        <cylinderGeometry args={[0.02, 0.02, 0.56, 10]} />
                      </mesh>
                    );
                  })}
                  <mesh position={[0, 0, -0.26]} rotation={[Math.PI / 2, 0, 0]} material={mats.slateSteel}>
                    <torusGeometry args={[0.056, 0.012, 8, 16]} />
                  </mesh>
                </group>
              </group>
            ))}
            <mesh geometry={sculpted.mechRollbar} material={mats.brass} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0.12, -0.06, -0.78]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color="#fbbf24" transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : buildMode ? (
          <group position={[0, -0.02, 0.04]} rotation={[-0.22, -0.08, 0.04]}>
            <mesh geometry={sculpted.tabletBody} material={mats.darkMetal} />
            <mesh geometry={sculpted.tabletGrip} position={[-0.136, 0.004, 0]} material={mats.grip} />
            <mesh geometry={sculpted.tabletGrip} position={[0.136, 0.004, 0]} material={mats.grip} />
            <mesh position={[0, 0.014, 0]} material={mats.lensGlass}><boxGeometry args={[0.21, 0.006, 0.14]} /></mesh>
            <group ref={setRotor} position={[0, 0.088, 0]}>
              <mesh><boxGeometry args={[0.082, 0.082, 0.082]} /><meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.88} /></mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[0.068, 0.078, 22]} /><meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} transparent opacity={0.75} /></mesh>
            </group>
            <ArmoredHand position={[-0.14, -0.06, 0.1]} rotation={[0.4, 0.4, -0.25]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor="#22d3ee" />
          </group>
        ) : bh === 'hammer' ? (
          /* === SEISMIC WAR HAMMER === */
          <group rotation={[0.26, 0.16, -0.18]}>
            <mesh position={[0, 0.12, 0]} material={mats.grip}><cylinderGeometry args={[0.022, 0.026, 0.72, 12]} /></mesh>
            <mesh position={[0, 0.36, 0]} material={mats.brass}><cylinderGeometry args={[0.032, 0.028, 0.08, 12]} /></mesh>
            <mesh geometry={sculpted.hammerHead} position={[0, 0.48, -0.01]} rotation={[0, Math.PI / 2, 0]} material={mats.slateSteel} />
            <mesh geometry={sculpted.energyCable} position={[-0.04, 0.34, 0.06]} rotation={[0.9, 0, 0]} material={mats.cable} />
            <mesh position={[0, 0.48, -0.135]} material={mats.accentGlow}><boxGeometry args={[0.14, 0.12, 0.03]} /></mesh>
            <mesh position={[0, 0.48, 0.115]} material={mats.accentGlow}><boxGeometry args={[0.14, 0.12, 0.03]} /></mesh>
            <ArmoredHand position={[0.02, -0.12, 0.05]} rotation={[0.4, -0.12, 0.15]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <ArmoredHand position={[-0.04, 0.08, 0.03]} rotation={[0.3, 0.18, -0.15]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
          </group>
        ) : bh === 'chainsaw' ? (
          /* === CRYO CHAIN SAW === */
          <group rotation={[0.12, 0.08, -0.08]}>
            <mesh geometry={sculpted.sawBody} position={[0, -0.02, 0.02]} material={mats.hexArmor} />
            <mesh geometry={sculpted.sawHandleTube} material={mats.chrome} />
            <mesh geometry={sculpted.sawBar} position={[0, -0.01, -0.34]} material={mats.slateSteel} />
            <mesh geometry={sculpted.energyCable} position={[0.05, 0, -0.05]} material={mats.cable} />
            <group ref={setRotor} position={[0, -0.01, -0.36]}>
              <mesh><torusGeometry args={[0.22, 0.018, 8, 22]} /><meshBasicMaterial color={accentColor} /></mesh>
            </group>
            <ArmoredHand position={[-0.08, 0.08, -0.02]} rotation={[0.2, 0.35, -0.2]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.06, -0.08, 0.16]} rotation={[0.2, -0.1, 0.1]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
          </group>
        ) : bh === 'whip_blade' ? (
          /* === PLASMA WHIP BLADE === */
          <group rotation={[0.2, 0.12, -0.12]}>
            <mesh position={[0, -0.08, 0]} material={mats.grip}><cylinderGeometry args={[0.024, 0.028, 0.26, 12]} /></mesh>
            <mesh geometry={sculpted.peqBox} position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[2.2, 2.0, 1.3]} material={mats.darkMetal} />
            {[0, 1, 2, 3, 4, 5].map((si) => (
              <mesh key={si} position={[Math.sin(si * 0.45) * 0.028, 0.16 + si * 0.095, -si * 0.025]} rotation={[0.22, 0, si * 0.06]}>
                <cylinderGeometry args={[0.014 - si * 0.001, 0.018 - si * 0.001, 0.082, 8]} />
                <meshBasicMaterial color={si % 2 === 0 ? accentColor : '#e0f2fe'} />
              </mesh>
            ))}
            <ArmoredHand position={[0.02, -0.1, 0.05]} rotation={[0.45, -0.15, 0.2]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
          </group>
        ) : weapon.id === 'tool_chrono' ? (
          /* === TIERED CHRONO MULTITOOL EXTRACTOR (visual tier 1–6 via assetKit.ts + PBR!) === */
          <group rotation={[0.24, 0.14, -0.16]}>
            <mesh position={[0, 0.06, 0]} material={mats.grip}><cylinderGeometry args={[0.02, 0.024, 0.56, 12]} /></mesh>
            <mesh position={[0, -0.22, 0]} material={mats.toolTrim}><octahedronGeometry args={[0.028, 0]} /></mesh>
            <mesh geometry={sculpted.toolCollar} position={[0, 0.34, 0]} material={mats.toolTrim} />
            <mesh geometry={sculpted.pickBlade} position={[0, 0.34, -0.14]} material={mats.toolBody} />
            <mesh geometry={sculpted.hatchetBlade} position={[0, 0.34, 0.12]} rotation={[0, Math.PI, 0]} material={mats.toolBody} />
            <mesh geometry={sculpted.energyCable} position={[-0.032, 0.24, 0.03]} rotation={[0.85, 0, 0]} scale={0.78} material={mats.cable} />
            <mesh position={[0, 0.34, -0.055]} material={mats.toolGlow}><octahedronGeometry args={[0.028 + toolTierDef.tier * 0.0025, 0]} /></mesh>
            {toolTierDef.tier >= 3 && (
              <mesh position={[0, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.058, 0.007, 8, 18]} />
                <meshBasicMaterial color={toolTierDef.accent} />
              </mesh>
            )}
            {toolTierDef.tier >= 5 && (
              <mesh ref={setRotor} position={[0, 0.34, -0.18]}>
                <torusGeometry args={[0.044, 0.006, 8, 16]} />
                <meshBasicMaterial color={toolTierDef.accent} />
              </mesh>
            )}
            <ArmoredHand position={[0.02, -0.09, 0.045]} rotation={[0.42, -0.14, 0.18]} gauntletMat={mats.gauntletMat} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={armorTrimColor} />
            <ArmoredHand position={[-0.04, 0.09, 0.03]} rotation={[0.3, 0.2, -0.15]} gauntletMat={mats.gauntletMat} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={armorTrimColor} showWristHud />
          </group>
        ) : bh === 'katana' || weapon.isMelee ? (
          /* === RIFT KATANA / PLASMA BLADE / MULTITOOL === */
          <group rotation={[0.22, 0.12, -0.14]}>
            <mesh position={[0, -0.09, 0]} material={mats.grip}><cylinderGeometry args={[0.021, 0.025, 0.27, 14]} /></mesh>
            <mesh position={[0, -0.23, 0]} material={mats.brass}><octahedronGeometry args={[0.032, 0]} /></mesh>
            <mesh position={[0, 0.045, 0]} material={mats.brass}><cylinderGeometry args={[0.068, 0.068, 0.018, 12]} /></mesh>
            <mesh geometry={bh === 'katana' ? sculpted.curvedKatana : sculpted.katanaBlade} position={[0, 0.4, -0.015]} rotation={[0, Math.PI / 2, Math.PI / 2]}>
              <meshBasicMaterial color={accentColor} transparent opacity={0.94} />
            </mesh>
            <mesh position={[0, 0.39, -0.015]}>
              <boxGeometry args={[0.009, bh === 'katana' ? 0.64 : 0.56, 0.02]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <ArmoredHand position={[0.02, -0.1, 0.05]} rotation={[0.45, -0.15, 0.2]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
          </group>
        ) : bh === 'twin_smg' ? (
          /* === AKIMBO TWIN PULSE SMGs === */
          <group position={[-0.24, 0, 0]}>
            {[-0.24, 0.24].map((ox, side) => (
              <group key={side} position={[ox, 0, 0]}>
                <mesh geometry={sculpted.rifleRec} position={[0, 0.01, -0.04]} scale={[0.92, 0.88, 0.72]} material={mats.body} />
                <mesh position={[0, 0.048, -0.06]} material={mats.accentGlow}><boxGeometry args={[0.02, 0.012, 0.24]} /></mesh>
                <mesh geometry={sculpted.muzzleLathe} position={[0, 0.012, -0.24]} scale={0.78} material={mats.chrome} />
                <mesh ref={side === 1 ? setMag : undefined} geometry={sculpted.curvedMag} position={[0, -0.09, -0.02]} scale={[0.88, 0.9, 0.88]} material={mats.darkMetal} />
                <ArmoredHand position={[side === 0 ? -0.03 : 0.03, -0.1, 0.14]} rotation={[0.25, side === 0 ? 0.12 : -0.12, 0]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud={side === 0} />
              </group>
            ))}
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0.24, 0.012, -0.36]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : bh === 'ricochet' ? (
          /* === RICOCHET REVOLVER === */
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.014, -0.04]} scale={[0.82, 0.78, 0.56]} material={mats.body} />
            <group ref={setRotor} position={[0, 0.014, -0.04]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.brass}>
                <cylinderGeometry args={[0.034, 0.034, 0.075, 16]} />
              </mesh>
            </group>
            <mesh position={[0, 0.022, -0.24]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
              <cylinderGeometry args={[0.016, 0.02, 0.28, 16]} />
            </mesh>
            <mesh geometry={sculpted.muzzleLathe} position={[0, 0.022, -0.36]} scale={0.85} material={mats.slateSteel} />
            <mesh position={[0, 0.04, -0.24]} material={mats.accentGlow}><boxGeometry args={[0.014, 0.012, 0.26]} /></mesh>
            <mesh position={[-0.014, 0.056, 0.04]} material={mats.accentGlow}><boxGeometry args={[0.008, 0.016, 0.01]} /></mesh>
            <mesh position={[0.014, 0.056, 0.04]} material={mats.accentGlow}><boxGeometry args={[0.008, 0.016, 0.01]} /></mesh>
            <mesh position={[0, 0.056, -0.34]}><boxGeometry args={[0.006, 0.018, 0.01]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh geometry={sculpted.grip} position={[0, -0.09, 0.07]} material={mats.woodGrip} />
            <ArmoredHand position={[0.02, -0.1, 0.14]} rotation={[0.22, -0.06, 0.08]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.022, -0.4]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : bh === 'crossbow' ? (
          /* === CHRONO CROSSBOW === */
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.006, -0.08]} scale={[0.92, 0.78, 0.96]} material={mats.hexArmor} />
            <mesh geometry={sculpted.stock} position={[0, -0.004, 0.24]} material={mats.darkMetal} />
            <mesh geometry={sculpted.handguardStd} position={[-0.17, 0.014, -0.28]} rotation={[0, -0.38, 0]} scale={[4.2, 0.42, 0.18]} material={mats.slateSteel} />
            <mesh geometry={sculpted.handguardStd} position={[0.17, 0.014, -0.28]} rotation={[0, 0.38, 0]} scale={[4.2, 0.42, 0.18]} material={mats.slateSteel} />
            <mesh position={[0, 0.014, -0.18]} material={mats.accentGlow}><boxGeometry args={[0.56, 0.006, 0.006]} /></mesh>
            <group ref={setBolt} position={[0, 0.024, -0.22]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.007, 0.007, 0.42, 8]} /><meshBasicMaterial color="#e0f2fe" /></mesh>
              <mesh position={[0, 0, -0.22]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.022, 0.06, 4]} /><meshBasicMaterial color={accentColor} /></mesh>
            </group>
            <group position={[0, 0.088, 0.02]}>
              <mesh geometry={sculpted.holoSide} position={[-0.03, 0, 0]} material={mats.darkMetal} />
              <mesh geometry={sculpted.holoSide} position={[0.03, 0, 0]} material={mats.darkMetal} />
              <mesh position={[0, 0, -0.01]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
            </group>
            <ArmoredHand position={[-0.08, -0.09, -0.14]} rotation={[0.16, 0.34, -0.15]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.025, -0.11, 0.14]} rotation={[0.22, -0.08, 0.08]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
          </group>
        ) : bh === 'swarm_rocket' ? (
          /* === SWARM ROCKET POD === */
          <group>
            <mesh geometry={sculpted.podHousing} position={[0, 0.01, -0.12]} material={mats.hexArmor} />
            <mesh geometry={sculpted.energyCable} position={[0.04, 0, 0]} material={mats.cable} />
            {[-0.05, 0, 0.05].map((ox, i) => (
              <group key={i} position={[ox, 0.01, -0.41]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}><cylinderGeometry args={[0.022, 0.022, 0.08, 12]} /></mesh>
                <mesh position={[0, 0, -0.03]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.018, 0.05, 8]} /><meshBasicMaterial color={accentColor} /></mesh>
              </group>
            ))}
            <group position={[0, 0.1, 0.02]}>
              <mesh geometry={sculpted.holoSide} position={[-0.03, 0, 0]} material={mats.darkMetal} />
              <mesh geometry={sculpted.holoSide} position={[0.03, 0, 0]} material={mats.darkMetal} />
              <mesh position={[0, 0, -0.01]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
            </group>
            <ArmoredHand position={[-0.12, -0.1, -0.14]} rotation={[0.16, 0.34, -0.15]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.04, -0.11, 0.16]} rotation={[0.22, -0.08, 0.08]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.01, -0.5]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : bh === 'solar_beam' ? (
          /* === SOLAR BEAM RIFLE === */
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.01, -0.06]} scale={[1.3, 1.25, 1.05]} material={mats.body} />
            <mesh geometry={sculpted.energyCable} material={mats.cable} />
            <mesh position={[0, 0.012, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.34, 14]} />
              <meshBasicMaterial ref={heatMatRef} color="#f59e0b" />
            </mesh>
            <mesh position={[0, 0.012, -0.5]} rotation={[Math.PI / 2, 0, 0]} material={mats.brass}>
              <torusGeometry args={[0.042, 0.01, 10, 8]} />
            </mesh>
            <group position={[0, 0.09, 0.02]}>
              <mesh geometry={sculpted.holoSide} position={[-0.03, 0, 0]} material={mats.darkMetal} />
              <mesh geometry={sculpted.holoSide} position={[0.03, 0, 0]} material={mats.darkMetal} />
              <mesh position={[0, 0, -0.01]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
            </group>
            <ArmoredHand position={[-0.1, -0.1, -0.16]} rotation={[0.16, 0.36, -0.16]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.03, -0.12, 0.16]} rotation={[0.22, -0.08, 0.08]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.012, -0.55]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color="#fde047" transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : bh === 'gravity_carbine' ? (
          /* === GRAVITY CARBINE === */
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.012, -0.06]} scale={[1.18, 1.08, 0.96]} material={mats.hexArmor} />
            <mesh geometry={sculpted.energyCable} material={mats.cable} />
            <group ref={setRotor} position={[0, 0.016, -0.4]}>
              <mesh><octahedronGeometry args={[0.032, 1]} /><meshBasicMaterial color={accentColor} /></mesh>
              <mesh><torusGeometry args={[0.056, 0.008, 10, 22]} /><meshBasicMaterial color="#e879f9" /></mesh>
            </group>
            <mesh geometry={sculpted.handguardStd} position={[-0.048, 0.016, -0.34]} scale={[0.32, 0.44, 1.28]} material={mats.darkMetal} />
            <mesh geometry={sculpted.handguardStd} position={[0.048, 0.016, -0.34]} scale={[0.32, 0.44, 1.28]} material={mats.darkMetal} />
            <group position={[0, 0.092, 0.02]}>
              <mesh geometry={sculpted.holoSide} position={[-0.03, 0, 0]} material={mats.darkMetal} />
              <mesh geometry={sculpted.holoSide} position={[0.03, 0, 0]} material={mats.darkMetal} />
              <mesh position={[0, 0, -0.01]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
            </group>
            <ArmoredHand position={[-0.1, -0.09, -0.18]} rotation={[0.16, 0.36, -0.18]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.025, -0.11, 0.16]} rotation={[0.22, -0.08, 0.08]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.016, -0.5]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : cls === 'Bow' ? (
          <group position={[0, 0.02, -0.02]}>
            <mesh geometry={sculpted.foreGrip} position={[0, 0, -0.18]} scale={[1.4, 2.8, 1.4]} material={mats.body} />
            <mesh position={[0, 0, -0.22]}><torusGeometry args={[0.022, 0.003, 8, 18]} /><meshBasicMaterial color={accentColor} /></mesh>
            <mesh geometry={sculpted.stock} position={[0, 0.22, -0.19]} rotation={[0.38, 0, Math.PI / 2]} scale={[1.2, 0.72, 0.72]} material={mats.darkMetal} />
            <mesh geometry={sculpted.stock} position={[0, -0.22, -0.19]} rotation={[-0.38, 0, -Math.PI / 2]} scale={[1.2, 0.72, 0.72]} material={mats.darkMetal} />
            <mesh position={[0, 0.36, -0.13]}><octahedronGeometry args={[0.032, 0]} /><meshBasicMaterial color={accentColor} /></mesh>
            <mesh position={[0, -0.36, -0.13]}><octahedronGeometry args={[0.032, 0]} /><meshBasicMaterial color={accentColor} /></mesh>
            <mesh position={[0, 0, -0.04]}><boxGeometry args={[0.005, 0.7, 0.005]} /><meshBasicMaterial color={accentColor} transparent opacity={0.85} /></mesh>
            <group ref={setBolt} position={[0, 0.0, -0.18]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.006, 0.006, 0.46, 8]} /><meshBasicMaterial color="#e0f2fe" /></mesh>
              <mesh position={[0, 0, -0.25]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.022, 0.065, 4]} /><meshBasicMaterial color={accentColor} /></mesh>
            </group>
            <ArmoredHand position={[-0.08, -0.12, -0.06]} rotation={[0.25, 0.28, -0.1]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
          </group>
        ) : cls === 'Energy' ? (
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.008, -0.06]} scale={[1.65, 1.38, 1.0]} material={mats.body} />
            <mesh geometry={sculpted.energyCable} material={mats.cable} />
            <mesh geometry={sculpted.handguardStd} position={[-0.056, 0.025, -0.36]} scale={[0.38, 0.54, 1.55]} material={mats.darkMetal} />
            <mesh geometry={sculpted.handguardStd} position={[0.056, 0.025, -0.36]} scale={[0.38, 0.54, 1.55]} material={mats.darkMetal} />
            <mesh geometry={sculpted.lowerRail} position={[0, -0.044, -0.34]} scale={[1.1, 0.72, 0.88]} material={mats.slateSteel} />
            <group position={[0, 0.088, 0.02]}>
              <mesh geometry={sculpted.holoSide} position={[-0.032, 0, 0]} material={mats.darkMetal} />
              <mesh geometry={sculpted.holoSide} position={[0.032, 0, 0]} material={mats.darkMetal} />
              <mesh position={[0, 0, -0.012]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
            </group>
            <group ref={setRotor} position={[0, 0.015, -0.34]}>
              <mesh><torusGeometry args={[0.052, 0.01, 10, 22]} /><meshBasicMaterial color={accentColor} /></mesh>
              <mesh><octahedronGeometry args={[0.03, 0]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
            <group ref={setMag} position={[0, -0.1, -0.06]}>
              <mesh><cylinderGeometry args={[0.034, 0.034, 0.14, 14]} /><meshBasicMaterial color={accentColor} /></mesh>
            </group>
            {ledMats.map((m, i) => (
              <mesh key={i} position={[-0.062, 0.02, 0.08 - i * 0.032]} material={m}><boxGeometry args={[0.006, 0.016, 0.022]} /></mesh>
            ))}
            <ArmoredHand position={[-0.1, -0.1, -0.16]} rotation={[0.18, 0.36, -0.15]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} showWristHud />
            <ArmoredHand position={[0.03, -0.12, 0.16]} rotation={[0.25, -0.08, 0.05]} gauntletMat={mats.darkMetal} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={accentColor} />
            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.015, -0.56]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ) : (
          /* === SCULPTED BEVELED FIREARM RIG (Rifle, DMR, SMG, Pistol, Shotgun, Sniper, Flak, LMG, Launcher) === */
          <group>
            <mesh geometry={sculpted.rifleRec} position={[0, 0.014, -bodyLen * 0.08]} scale={[recScaleX, cls === 'Pistol' ? 0.72 : 1.0, recScaleZ]} material={mats.body} />
            <mesh position={[cls === 'Pistol' ? 0.028 : 0.041 * recScaleX, 0.024, -0.04]} material={mats.brass}>
              <boxGeometry args={[0.008, 0.024, 0.072]} />
            </mesh>
            <mesh geometry={sculpted.lowerRail} position={[0, -0.034, -bodyLen * 0.04]} scale={[isHeavy ? 1.4 : cls === 'Pistol' ? 0.72 : 0.96, 1.0, (bodyLen * 0.78) / 0.34]} material={mats.hexArmor} />
            <group position={[0, -0.062, bodyLen * 0.07]}>
              <mesh position={[0, -0.012, -0.018]} material={mats.darkMetal}><boxGeometry args={[0.018, 0.006, 0.062]} /></mesh>
              <mesh position={[0, 0.0, -0.046]} material={mats.darkMetal}><boxGeometry args={[0.018, 0.026, 0.006]} /></mesh>
              <mesh position={[0, 0.002, -0.006]} rotation={[0.42, 0, 0]} material={mats.brass}><boxGeometry args={[0.01, 0.024, 0.007]} /></mesh>
            </group>
            <mesh position={[-0.038 * recScaleX, -0.028, bodyLen * 0.14]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.012, 0.012, 0.032]} /><meshStandardMaterial color="#f43f5e" metalness={0.7} roughness={0.3} /></mesh>
            <mesh position={[0.036 * recScaleX, -0.036, -0.01]} material={mats.chrome}><boxGeometry args={[0.01, 0.014, 0.022]} /></mesh>
            <mesh geometry={sculpted.grip} position={[0, -0.095, bodyLen * 0.2]} material={mats.grip} />
            {cls !== 'Pistol' && (
              <group position={[0, -0.004, bodyLen * 0.56]}>
                <mesh geometry={sculpted.stock} material={mats.hexArmor} />
                <mesh position={[0, -0.004, 0.105]} material={mats.grip}><boxGeometry args={[0.048, 0.092, 0.018]} /></mesh>
                <mesh position={[0.028, 0.022, 0.02]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}><torusGeometry args={[0.012, 0.003, 6, 12]} /></mesh>
                <mesh geometry={sculpted.slingLoop} position={[0, 0, -0.18]} material={mats.cable} />
              </group>
            )}
            <group position={[0, isHeavy ? 0.068 : cls === 'Pistol' ? 0.042 : 0.056, -bodyLen * 0.14]}>
              <mesh material={mats.slateSteel}><boxGeometry args={[0.034, 0.01, bodyLen * 0.85]} /></mesh>
              {Array.from({ length: isCompact ? 5 : 9 }).map((_, ti) => (
                <mesh key={ti} position={[0, 0.007, bodyLen * 0.34 - ti * (bodyLen * 0.088)]} material={mats.chrome}><boxGeometry args={[0.038, 0.005, 0.012]} /></mesh>
              ))}
            </group>
            {!isCompact && (
              <group position={[0.054, 0.012, -bodyLen * 0.54]}>
                <mesh geometry={sculpted.peqBox} material={mats.darkMetal} />
                <mesh position={[0, 0, -0.042]}><circleGeometry args={[0.006, 8]} /><meshBasicMaterial color={accentColor} /></mesh>
                <mesh ref={(el) => { handlesRef.current.laserBeam = el; }} position={[0, 0, -3.5]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.0018, 0.0018, 6.8, 4]} />
                  <meshBasicMaterial color={accentColor} transparent opacity={0.38} depthWrite={false} />
                </mesh>
              </group>
            )}
            <group ref={setBolt} position={[0, 0.016, cls === 'Pistol' ? -0.04 : -0.06]}>
              <mesh
                geometry={cls === 'Pistol' ? sculpted.pistolSlide : sculpted.boltTab}
                position={[cls === 'Pistol' ? 0 : 0.044 * recScaleX, 0, 0]}
                material={cls === 'Pistol' ? mats.slateSteel : mats.accentGlow}
              />
            </group>

            {cls === 'Launcher' ? (
              <group position={[0, 0.016, -0.26]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.body}><cylinderGeometry args={[0.072, 0.066, 0.58, 18]} /></mesh>
                <mesh position={[0, 0, -0.28]} rotation={[Math.PI / 2, 0, 0]} material={mats.brass}><torusGeometry args={[0.072, 0.012, 8, 20]} /></mesh>
                <mesh position={[0, 0, -0.22]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.036, 0.08, 10]} /><meshBasicMaterial color="#fb923c" /></mesh>
              </group>
            ) : cls === 'Sniper' ? (
              <group position={[0, 0.016, -bodyLen * 0.5 - barrelLen * 0.5]}>
                <mesh geometry={sculpted.handguardStd} position={[0, 0.026, 0]} scale={[0.42, 0.28, (barrelLen + 0.14) / 0.22]} material={mats.darkMetal} />
                <mesh geometry={sculpted.handguardStd} position={[0, -0.022, 0]} scale={[0.42, 0.28, (barrelLen + 0.14) / 0.22]} material={mats.darkMetal} />
                <mesh position={[0, 0.002, 0]} material={mats.accentGlow}><boxGeometry args={[0.014, 0.016, barrelLen + 0.08]} /></mesh>
                {bh === 'pierce_lance' && (
                  <mesh position={[0, 0.002, -barrelLen * 0.35]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.038, 0.007, 8, 16]} />
                    <meshBasicMaterial color={accentColor} />
                  </mesh>
                )}
                {[-0.14, 0.0, 0.14].map((cz, i) => (
                  <mesh key={i} geometry={sculpted.foreGrip} position={[0, 0.002, cz]} scale={[1.25, 0.78, 0.36]} material={mats.chrome} />
                ))}
              </group>
            ) : (
              <>
                {cls !== 'Pistol' && (
                  <group position={[0, 0.006, -bodyLen * 0.52]}>
                    <mesh
                      geometry={isHeavy ? sculpted.handguardHeavy : sculpted.handguardStd}
                      scale={[1, 1, (bodyLen * 0.48) / (isHeavy ? 0.24 : 0.22)]}
                      material={mats.hexArmor}
                    />
                    {[-0.06, -0.01, 0.04].map((vz, vi) => (
                      <mesh key={vi} position={[-(isHeavy ? 0.046 : 0.033), 0.004, vz]} material={mats.accentGlow}><boxGeometry args={[0.004, 0.018, 0.032]} /></mesh>
                    ))}
                    {[-0.06, -0.01, 0.04].map((vz, vi) => (
                      <mesh key={`r_${vi}`} position={[isHeavy ? 0.046 : 0.033, 0.004, vz]} material={mats.accentGlow}><boxGeometry args={[0.004, 0.018, 0.032]} /></mesh>
                    ))}
                    <mesh geometry={sculpted.foreGrip} position={[0, 0.008, -bodyLen * 0.22]} scale={[isHeavy ? 2.6 : 1.9, 0.92, 0.75]} material={mats.slateSteel} />
                  </group>
                )}
                <mesh position={[0, 0.016, -bodyLen * 0.52 - barrelLen * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
                  <cylinderGeometry args={[bh === 'flak' || isHeavy ? 0.028 : 0.015, bh === 'flak' || isHeavy ? 0.032 : 0.019, barrelLen, 16]} />
                </mesh>
                <mesh geometry={sculpted.muzzleLathe} position={[0, 0.016, -bodyLen * 0.52 - barrelLen * 0.85]} material={bh === 'flak' ? mats.brass : mats.slateSteel} />
                <mesh position={[0, 0.042, -bodyLen * 0.44]} material={mats.accentGlow}><boxGeometry args={[0.022, 0.012, bodyLen * 0.62]} /></mesh>
              </>
            )}

            {cls === 'Shotgun' && (
              <group ref={setPump} position={[0, -0.048, -0.26]}>
                <mesh geometry={sculpted.pumpGrip} material={bh === 'flak' ? mats.woodGrip : mats.grip} />
                <mesh position={[-0.036, 0.005, 0]} material={mats.accentGlow}><boxGeometry args={[0.008, 0.022, 0.14]} /></mesh>
              </group>
            )}

            {(cls === 'Rifle' || cls === 'SMG' || cls === 'LMG') && (
              <mesh geometry={sculpted.foreGrip} position={[0, -0.068, -bodyLen * 0.42]} rotation={[0.32, 0, 0]} material={mats.grip} />
            )}

            <group ref={setMag} position={[0, hasMag || bh === 'flak' ? -0.11 : -0.095, cls === 'Pistol' ? 0.04 : -0.07]}>
              {cls === 'LMG' || hasMag || bh === 'flak' ? (
                <mesh material={hasMag ? mats.brass : mats.slateSteel}>
                  <cylinderGeometry args={[0.054, 0.054, 0.1, 18]} />
                </mesh>
              ) : (
                <mesh geometry={sculpted.curvedMag} material={mats.darkMetal} />
              )}
              <mesh position={[0, 0, 0.034]} rotation={[0.18, 0, 0]} material={mats.accentGlow}><boxGeometry args={[0.012, 0.08, 0.008]} /></mesh>
            </group>

            {hasOptic || isLong || cls === 'Rifle' || cls === 'SMG' || cls === 'LMG' ? (
              <group position={[0, opticY, 0.02]}>
                {isScope ? (
                  <>
                    <mesh position={[0, -0.024, 0.04]} material={mats.darkMetal}><boxGeometry args={[0.036, 0.02, 0.024]} /></mesh>
                    <mesh position={[0, -0.024, -0.04]} material={mats.darkMetal}><boxGeometry args={[0.036, 0.02, 0.024]} /></mesh>
                    <mesh geometry={sculpted.scopeLathe} material={mats.darkMetal} />
                    <mesh position={[0, 0.034, 0]} material={mats.chrome}><cylinderGeometry args={[0.011, 0.011, 0.018, 12]} /></mesh>
                    <mesh position={[0.034, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}><cylinderGeometry args={[0.011, 0.011, 0.018, 12]} /></mesh>
                    <mesh position={[0, 0, 0.098]} material={mats.lensGlass}><circleGeometry args={[0.022, 18]} /></mesh>
                    <mesh position={[0, 0, 0.101]}><ringGeometry args={[0.02, 0.025, 20]} /><meshBasicMaterial color={accentColor} /></mesh>
                  </>
                ) : (
                  <>
                    <mesh geometry={sculpted.holoSide} position={[-0.03, 0, 0]} material={mats.darkMetal} />
                    <mesh geometry={sculpted.holoSide} position={[0.03, 0, 0]} material={mats.darkMetal} />
                    <mesh geometry={sculpted.holoTop} position={[0, 0.026, 0]} material={mats.darkMetal} />
                    <mesh position={[0, 0, -0.01]}><planeGeometry args={[0.052, 0.052]} /><meshBasicMaterial map={reticleTex} transparent depthWrite={false} /></mesh>
                  </>
                )}
              </group>
            ) : (
              <group position={[0, cls === 'Pistol' ? 0.054 : 0.072, 0]}>
                <mesh position={[-0.014, 0, 0.06]} material={mats.accentGlow}><boxGeometry args={[0.008, 0.016, 0.01]} /></mesh>
                <mesh position={[0.014, 0, 0.06]} material={mats.accentGlow}><boxGeometry args={[0.008, 0.016, 0.01]} /></mesh>
                <mesh position={[0, 0, -bodyLen * 0.48]}><boxGeometry args={[0.006, 0.018, 0.01]} /><meshBasicMaterial color="#ffffff" /></mesh>
              </group>
            )}

            {!isCompact && ledMats.map((m, i) => (
              <mesh key={i} position={[-0.042 * recScaleX, 0.022, 0.07 - i * 0.028]} material={m}><boxGeometry args={[0.006, 0.014, 0.02]} /></mesh>
            ))}

            {cls !== 'Pistol' && (
              <ArmoredHand position={[-0.1, -0.09, -0.18]} rotation={[0.16, 0.36, -0.18]} gauntletMat={mats.gauntletMat} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={armorTrimColor} showWristHud />
            )}
            <ArmoredHand position={[0.025, -0.11, bodyLen * 0.28]} rotation={[0.22, -0.08, 0.08]} gauntletMat={mats.gauntletMat} palmMat={mats.grip} knuckleMat={mats.slateSteel} palmGeo={sculpted.palm} fingerGeo={sculpted.finger} accentColor={armorTrimColor} />

            <mesh ref={(el) => { handlesRef.current.flash = el; }} visible={false} position={[0, 0.016, muzzleZ]}>
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial ref={flashMatRef} map={muzzleTex} color={accentColor} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )}

        {/* Subtle toggle-safe arcane rune shimmer strip for enchanted weapons (zero ADS obstruction!) */}
        {!mechMode && !buildMode && enchantTier > 0 && (
          <group position={[0, -0.024, weapon.isMelee ? -0.04 : -0.14]}>
            <mesh position={[-0.036, 0.022, 0]} material={mats.runeShimmer}>
              <boxGeometry args={[0.005, 0.01, weapon.isMelee ? 0.16 : 0.24]} />
            </mesh>
            <mesh position={[0.036, 0.022, 0]} material={mats.runeShimmer}>
              <boxGeometry args={[0.005, 0.01, weapon.isMelee ? 0.16 : 0.24]} />
            </mesh>
            {enchantTier >= 2 && (
              <mesh position={[0, -0.015, -0.02]} rotation={[Math.PI / 2, 0, 0]} material={mats.runeShimmer}>
                <torusGeometry args={[0.044, 0.0035, 6, 16]} />
              </mesh>
            )}
            {enchantTier >= 3 && (
              <mesh position={[0, 0.024, 0.04]} rotation={[0, Math.PI / 2, 0]} material={mats.runeShimmer}>
                <octahedronGeometry args={[0.012, 0]} />
              </mesh>
            )}
          </group>
        )}
      </group>
    </group>
  );
});
