import React, { useMemo } from 'react';
import * as THREE from 'three';
import { createGripCheckeringPBR, createHexArmorTexture } from '../procedural';
import type { WeaponBehavior, WeaponClass } from '../types';
import {
  COMMON_PROFILES,
  createBeveledExtrude,
  createCableTube,
  createChamferPlate,
  createLatheProfile,
  createRoundedBox,
  makePhysicalPBRMat,
} from './assetKit';

export interface PlayerRigHandles {
  root: THREE.Group | null;
  torso: THREE.Group | null;
  head: THREE.Group | null;
  armL: THREE.Group | null;
  armR: THREE.Group | null;
  legL: THREE.Group | null;
  legR: THREE.Group | null;
  thrusterGlowL: THREE.Mesh | null;
  thrusterGlowR: THREE.Mesh | null;
}

export function createPlayerRigHandles(): PlayerRigHandles {
  return {
    root: null,
    torso: null,
    head: null,
    armL: null,
    armR: null,
    legL: null,
    legR: null,
    thrusterGlowL: null,
    thrusterGlowR: null,
  };
}

/**
 * Bespoke Chrono-Scavenger Exo-Operator (authored facing -Z natively!).
 * Rebuilt with `scene/assetKit.ts` beveled/lathed/tubular geometry & paired PBR MeshPhysicalMaterial!
 * Feet rest strictly at Y = 0 so the character never sinks into floors or foundations.
 */
export const PlayerExoModel = React.memo(function PlayerExoModel({
  handlesRef,
  weaponCls,
  weaponBehavior = 'standard',
  accentColor = '#38bdf8',
  armorColor = '#1e293b',
  suitColor = '#0c4a6e',
  isMelee = false,
  mechActive = false,
}: {
  handlesRef: React.MutableRefObject<PlayerRigHandles>;
  weaponCls: WeaponClass;
  weaponBehavior?: WeaponBehavior;
  accentColor?: string;
  armorColor?: string;
  suitColor?: string;
  isMelee?: boolean;
  mechActive?: boolean;
}) {
  const geos = useMemo(() => {
    const chest = createChamferPlate(0.46, 0.44, 0.24, 0.28, 0.032);
    const pelvis = createChamferPlate(0.38, 0.16, 0.22, 0.26, 0.024);
    const pauldron = createChamferPlate(0.2, 0.18, 0.22, 0.3, 0.026);
    const backpack = createChamferPlate(0.34, 0.42, 0.15, 0.24, 0.024);
    const boot = createChamferPlate(0.15, 0.1, 0.27, 0.28, 0.02);
    const knee = createChamferPlate(0.12, 0.13, 0.075, 0.32, 0.016);
    const pouch = createRoundedBox(0.092, 0.11, 0.056, 0.014, 2);
    const vent = createRoundedBox(0.12, 0.048, 0.085, 0.012, 2);
    const crest = createBeveledExtrude([
      [-0.12, -0.02], [0.1, -0.02], [0.13, 0.03], [-0.08, 0.06],
    ], 0.065, 0.01, 0.01, 2, true);
    const respirator = createRoundedBox(0.19, 0.105, 0.14, 0.024, 2);
    const thrusterBell = createLatheProfile(COMMON_PROFILES.thrusterBell, 14, 'y');
    const hoseL = createCableTube([
      [-0.12, 0.18, 0.14],
      [-0.22, 0.06, 0.12],
      [-0.2, -0.06, 0.02],
      [-0.16, -0.02, -0.08],
    ], 0.016, 12, 7);
    const hoseR = createCableTube([
      [0.12, 0.18, 0.14],
      [0.22, 0.06, 0.12],
      [0.2, -0.06, 0.02],
      [0.16, -0.02, -0.08],
    ], 0.016, 12, 7);
    // Heavy Mech Walker beveled cockpit & limbs
    const mechHull = createChamferPlate(1.68, 1.16, 1.24, 0.22, 0.09);
    const mechLeg = createRoundedBox(0.42, 1.14, 0.5, 0.07, 2);
    const mechFoot = createChamferPlate(0.58, 0.26, 0.88, 0.24, 0.05);
    const mechPod = createRoundedBox(0.48, 0.38, 0.72, 0.05, 2);
    const wpnBody = createRoundedBox(0.08, 0.105, 0.54, 0.018, 2);
    const wpnHammer = createChamferPlate(0.28, 0.2, 0.2, 0.24, 0.025);

    return {
      chest, pelvis, pauldron, backpack, boot, knee, pouch, vent, crest, respirator,
      thrusterBell, hoseL, hoseR,
      mechHull, mechLeg, mechFoot, mechPod, wpnBody, wpnHammer,
      helmet: new THREE.SphereGeometry(0.178, 20, 14),
      visor: new THREE.SphereGeometry(0.164, 20, 12, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.28, Math.PI * 0.34),
      thigh: new THREE.CylinderGeometry(0.09, 0.072, 0.38, 12),
      shin: new THREE.CylinderGeometry(0.076, 0.062, 0.38, 12),
      upperArm: new THREE.CylinderGeometry(0.065, 0.056, 0.29, 12),
      forearm: new THREE.CylinderGeometry(0.062, 0.052, 0.28, 12),
    };
  }, []);

  React.useEffect(() => () => { Object.values(geos).forEach((g) => g.dispose()); }, [geos]);

  const hexTex = useMemo(() => createHexArmorTexture(suitColor), [suitColor]);
  const armorTex = useMemo(() => createHexArmorTexture(armorColor), [armorColor]);
  const gripTex = useMemo(() => createGripCheckeringPBR('#111827'), []);

  const mats = useMemo(() => {
    return {
      armor: makePhysicalPBRMat('#f1f5f9', armorTex, {
        metalness: 0.9, clearcoat: 0.65, clearcoatRoughness: 0.14, normalScale: 1.0, envMapIntensity: 1.45,
      }),
      suit: makePhysicalPBRMat('#cbd5e1', hexTex, {
        metalness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.42, normalScale: 0.9, envMapIntensity: 1.05,
      }),
      trim: new THREE.MeshPhysicalMaterial({
        color: '#94a3b8', metalness: 0.96, roughness: 0.18, clearcoat: 0.55, clearcoatRoughness: 0.14, envMapIntensity: 1.65,
      }),
      dark: makePhysicalPBRMat('#0f172a', gripTex, {
        metalness: 0.35, clearcoat: 0.15, clearcoatRoughness: 0.5, normalScale: 0.9, envMapIntensity: 0.95,
      }),
      visor: new THREE.MeshPhysicalMaterial({
        color: accentColor, emissive: accentColor, emissiveIntensity: 1.25,
        metalness: 0.96, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.9,
      }),
      glow: new THREE.MeshBasicMaterial({ color: accentColor }),
      plume: new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.84 }),
    };
  }, [armorTex, hexTex, gripTex, accentColor]);

  React.useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      hexTex.dispose();
      armorTex.dispose();
      gripTex.dispose();
    };
  }, [mats, hexTex, armorTex, gripTex]);

  if (mechActive) {
    /* Heavy Armored Walker Mech (beveled armor hull + lathed miniguns, feet rest at Y = 0, faces -Z) */
    return (
      <group ref={(el) => { handlesRef.current.root = el; }}>
        <group ref={(el) => { handlesRef.current.legL = el; }} position={[-0.62, 1.35, 0]}>
          <mesh geometry={geos.mechLeg} material={mats.armor} position={[0, -0.58, 0]} castShadow />
          <mesh geometry={geos.mechFoot} material={mats.dark} position={[0, -1.2, -0.14]} />
        </group>
        <group ref={(el) => { handlesRef.current.legR = el; }} position={[0.62, 1.35, 0]}>
          <mesh geometry={geos.mechLeg} material={mats.armor} position={[0, -0.58, 0]} castShadow />
          <mesh geometry={geos.mechFoot} material={mats.dark} position={[0, -1.2, -0.14]} />
        </group>
        <group ref={(el) => { handlesRef.current.torso = el; }} position={[0, 1.55, 0]}>
          <mesh geometry={geos.mechHull} material={mats.armor} position={[0, 0.55, 0]} castShadow />
          <mesh material={mats.visor} position={[0, 0.65, -0.7]}><boxGeometry args={[1.08, 0.36, 0.08]} /></mesh>
          <mesh geometry={geos.mechPod} material={mats.trim} position={[-0.65, 1.25, 0.1]} />
          <mesh geometry={geos.mechPod} material={mats.trim} position={[0.65, 1.25, 0.1]} />
          <mesh material={mats.glow} position={[-0.65, 1.25, -0.28]}><boxGeometry args={[0.36, 0.22, 0.06]} /></mesh>
          <mesh material={mats.glow} position={[0.65, 1.25, -0.28]}><boxGeometry args={[0.36, 0.22, 0.06]} /></mesh>
          <mesh geometry={geos.hoseL} position={[-0.36, 0.6, 0.4]} scale={2.2} material={mats.dark} />
          <mesh geometry={geos.hoseR} position={[0.36, 0.6, 0.4]} scale={2.2} material={mats.dark} />
          <group ref={(el) => { handlesRef.current.armL = el; }} position={[-1.08, 0.52, -0.1]}>
            <mesh material={mats.dark} position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.14, 0.16, 1.1, 12]} /></mesh>
            <mesh material={mats.trim} position={[0, 0, -0.82]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.16, 0.025, 8, 16]} /></mesh>
          </group>
          <group ref={(el) => { handlesRef.current.armR = el; }} position={[1.08, 0.52, -0.1]}>
            <mesh material={mats.dark} position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.14, 0.16, 1.1, 12]} /></mesh>
            <mesh material={mats.trim} position={[0, 0, -0.82]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.16, 0.025, 8, 16]} /></mesh>
          </group>
        </group>
      </group>
    );
  }

  return (
    <group ref={(el) => { handlesRef.current.root = el; }}>
      {/* === LEGS (hip pivot at Y = 0.86, boot sole rests precisely at Y = 0.0) === */}
      <group ref={(el) => { handlesRef.current.legL = el; }} position={[-0.125, 0.86, 0]}>
        <mesh geometry={geos.thigh} material={mats.suit} position={[0, -0.19, 0]} castShadow />
        <mesh geometry={geos.knee} material={mats.armor} position={[0, -0.39, -0.075]} />
        <mesh geometry={geos.shin} material={mats.armor} position={[0, -0.58, 0]} castShadow />
        <mesh geometry={geos.boot} material={mats.dark} position={[0, -0.79, -0.05]} castShadow />
        <mesh material={mats.glow} position={[0, -0.76, -0.195]}>
          <boxGeometry args={[0.08, 0.024, 0.02]} />
        </mesh>
      </group>

      <group ref={(el) => { handlesRef.current.legR = el; }} position={[0.125, 0.86, 0]}>
        <mesh geometry={geos.thigh} material={mats.suit} position={[0, -0.19, 0]} castShadow />
        <mesh geometry={geos.knee} material={mats.armor} position={[0, -0.39, -0.075]} />
        <mesh geometry={geos.shin} material={mats.armor} position={[0, -0.58, 0]} castShadow />
        <mesh geometry={geos.boot} material={mats.dark} position={[0, -0.79, -0.05]} castShadow />
        <mesh material={mats.glow} position={[0, -0.76, -0.195]}>
          <boxGeometry args={[0.08, 0.024, 0.02]} />
        </mesh>
      </group>

      {/* === PELVIS & TACTICAL UTILITY BELT === */}
      <mesh geometry={geos.pelvis} material={mats.dark} position={[0, 0.89, 0]} castShadow />
      <mesh material={mats.trim} position={[-0.22, 0.9, 0.04]} rotation={[0, 0, Math.PI / 6]}>
        <cylinderGeometry args={[0.04, 0.04, 0.14, 10]} />
      </mesh>
      <mesh material={mats.glow} position={[-0.22, 0.9, 0.04]} rotation={[0, 0, Math.PI / 6]}>
        <cylinderGeometry args={[0.042, 0.042, 0.04, 10]} />
      </mesh>
      <mesh material={mats.trim} position={[0.22, 0.9, 0.04]} rotation={[0, 0, -Math.PI / 6]}>
        <cylinderGeometry args={[0.04, 0.04, 0.14, 10]} />
      </mesh>

      {/* === ARTICULATED UPPER TORSO === */}
      <group ref={(el) => { handlesRef.current.torso = el; }} position={[0, 0.97, 0]}>
        <mesh geometry={geos.chest} material={mats.armor} position={[0, 0.25, 0]} castShadow />
        <mesh geometry={geos.vent} material={mats.trim} position={[-0.14, 0.41, -0.12]} rotation={[0.2, 0, 0.35]} />
        <mesh geometry={geos.vent} material={mats.trim} position={[0.14, 0.41, -0.12]} rotation={[0.2, 0, -0.35]} />
        <mesh geometry={geos.hoseL} material={mats.dark} />
        <mesh geometry={geos.hoseR} material={mats.dark} />
        <mesh material={mats.suit} position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.16, 0.15, 0.14, 14]} />
        </mesh>
        <mesh material={mats.trim} position={[0, 0.29, -0.155]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.072, 0.078, 0.048, 12]} />
        </mesh>
        <mesh material={mats.glow} position={[0, 0.29, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.05, 16]} />
        </mesh>
        <mesh geometry={geos.pouch} material={mats.dark} position={[-0.14, 0.14, -0.16]} />
        <mesh geometry={geos.pouch} material={mats.dark} position={[0.14, 0.14, -0.16]} />
        <mesh material={mats.dark} position={[0, 0.51, 0]}>
          <torusGeometry args={[0.125, 0.034, 10, 20]} />
        </mesh>

        {/* === CHRONO-REACTOR BACKPACK & LATHED THRUSTER BELLS (+Z rear) === */}
        <group position={[0, 0.27, 0.2]}>
          <mesh geometry={geos.backpack} material={mats.dark} castShadow />
          <mesh material={mats.glow} position={[0, 0.02, 0.095]}>
            <boxGeometry args={[0.075, 0.25, 0.025]} />
          </mesh>
          <group position={[-0.14, -0.06, 0.06]}>
            <mesh geometry={geos.thrusterBell} material={mats.trim} rotation={[0.18, 0, 0]} scale={[0.38, 0.52, 0.38]} />
            <mesh
              ref={(el) => { handlesRef.current.thrusterGlowL = el; }}
              material={mats.plume}
              position={[0, -0.22, 0.03]}
              rotation={[Math.PI + 0.18, 0, 0]}>
              <coneGeometry args={[0.055, 0.24, 10]} />
            </mesh>
          </group>
          <group position={[0.14, -0.06, 0.06]}>
            <mesh geometry={geos.thrusterBell} material={mats.trim} rotation={[0.18, 0, 0]} scale={[0.38, 0.52, 0.38]} />
            <mesh
              ref={(el) => { handlesRef.current.thrusterGlowR = el; }}
              material={mats.plume}
              position={[0, -0.22, 0.03]}
              rotation={[Math.PI + 0.18, 0, 0]}>
              <coneGeometry args={[0.055, 0.24, 10]} />
            </mesh>
          </group>
          <mesh material={mats.trim} position={[-0.15, 0.34, -0.02]} rotation={[0.12, 0, 0.06]}>
            <cylinderGeometry args={[0.008, 0.012, 0.38, 8]} />
          </mesh>
          <mesh material={mats.glow} position={[-0.16, 0.53, 0]}>
            <sphereGeometry args={[0.02, 8, 8]} />
          </mesh>
        </group>

        {/* === SCULPTED HELMET (clearcoat visor facing -Z) === */}
        <group ref={(el) => { handlesRef.current.head = el; }} position={[0, 0.64, -0.01]}>
          <mesh geometry={geos.helmet} material={mats.armor} castShadow />
          <mesh geometry={geos.visor} material={mats.visor} rotation={[0, -Math.PI * 0.5, 0]} position={[0, 0.01, -0.018]} />
          <mesh geometry={geos.crest} material={mats.trim} position={[0, 0.14, -0.02]} />
          <mesh geometry={geos.respirator} material={mats.dark} position={[0, -0.09, -0.1]} />
          <mesh material={mats.trim} position={[-0.175, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.05, 12]} />
          </mesh>
          <mesh material={mats.trim} position={[0.175, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.05, 12]} />
          </mesh>
        </group>

        {/* === ARTICULATED ARMS & HELD BEVELED WEAPON SILHOUETTE === */}
        <group ref={(el) => { handlesRef.current.armL = el; }} position={[-0.3, 0.41, 0]}>
          <mesh geometry={geos.pauldron} material={mats.armor} position={[-0.02, 0.04, 0]} castShadow />
          <mesh geometry={geos.upperArm} material={mats.suit} position={[-0.03, -0.14, 0]} />
          <mesh geometry={geos.forearm} material={mats.armor} position={[-0.03, -0.34, -0.14]} rotation={[1.05, 0, 0]} />
          <mesh material={mats.glow} position={[-0.085, -0.34, -0.16]} rotation={[1.05, 0, 0]}>
            <boxGeometry args={[0.015, 0.09, 0.03]} />
          </mesh>
          {weaponBehavior === 'twin_smg' && (
            <group position={[-0.03, -0.32, -0.38]}>
              <mesh geometry={geos.wpnBody} material={mats.dark} scale={[0.85, 0.88, 0.64]} />
              <mesh material={mats.glow} position={[0, 0.052, -0.04]}><boxGeometry args={[0.022, 0.015, 0.24]} /></mesh>
            </group>
          )}
        </group>

        <group ref={(el) => { handlesRef.current.armR = el; }} position={[0.3, 0.41, 0]}>
          <mesh geometry={geos.pauldron} material={mats.armor} position={[0.02, 0.04, 0]} castShadow />
          <mesh geometry={geos.upperArm} material={mats.suit} position={[0.03, -0.14, 0]} />
          <mesh geometry={geos.forearm} material={mats.armor} position={[0.03, -0.32, -0.16]} rotation={[1.22, 0, 0]} />
          <group position={[0.03, -0.32, -0.44]}>
            {weaponBehavior === 'hammer' ? (
              <group rotation={[-Math.PI / 2.2, 0, 0]}>
                <mesh material={mats.dark} position={[0, 0.08, 0]}><cylinderGeometry args={[0.022, 0.026, 0.78, 10]} /></mesh>
                <mesh geometry={geos.wpnHammer} material={mats.trim} position={[0, 0.48, 0]} />
                <mesh material={mats.glow} position={[0, 0.48, -0.11]}><boxGeometry args={[0.16, 0.12, 0.04]} /></mesh>
              </group>
            ) : weaponBehavior === 'chainsaw' ? (
              <group>
                <mesh geometry={geos.wpnBody} material={mats.dark} scale={[1.9, 1.4, 0.66]} />
                <mesh material={mats.glow} position={[0, 0, -0.36]}><boxGeometry args={[0.04, 0.12, 0.46]} /></mesh>
              </group>
            ) : weaponBehavior === 'whip_blade' ? (
              <group rotation={[-Math.PI / 2.4, 0, 0]}>
                <mesh material={mats.dark} position={[0, -0.06, 0]}><cylinderGeometry args={[0.024, 0.028, 0.24, 10]} /></mesh>
                <mesh material={mats.glow} position={[0, 0.44, 0]}><cylinderGeometry args={[0.015, 0.022, 0.86, 8]} /></mesh>
              </group>
            ) : isMelee ? (
              <group rotation={[-Math.PI / 2.2, 0, 0]}>
                <mesh material={mats.dark} position={[0, -0.1, 0]}>
                  <cylinderGeometry args={[0.02, 0.024, 0.24, 10]} />
                </mesh>
                <mesh material={mats.glow} position={[0, weaponBehavior === 'katana' ? 0.38 : 0.32, 0]}>
                  <boxGeometry args={[0.022, weaponBehavior === 'katana' ? 0.74 : 0.62, 0.068]} />
                </mesh>
              </group>
            ) : weaponBehavior === 'swarm_rocket' ? (
              <mesh geometry={geos.wpnBody} material={mats.trim} scale={[2.2, 1.35, 1.2]} />
            ) : weaponBehavior === 'crossbow' ? (
              <group>
                <mesh geometry={geos.wpnBody} material={mats.dark} scale={[0.88, 0.8, 1.05]} />
                <mesh material={mats.trim} position={[0, 0.01, -0.22]}><boxGeometry args={[0.56, 0.03, 0.05]} /></mesh>
                <mesh material={mats.glow} position={[0, 0.03, -0.22]}><boxGeometry args={[0.54, 0.01, 0.01]} /></mesh>
              </group>
            ) : weaponCls === 'Launcher' ? (
              <mesh material={mats.trim} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.075, 0.068, 0.72, 12]} />
              </mesh>
            ) : (
              <group>
                <mesh
                  geometry={geos.wpnBody}
                  material={mats.dark}
                  scale={[
                    weaponBehavior === 'flak' ? 1.25 : 0.92,
                    0.96,
                    weaponCls === 'Sniper' || weaponCls === 'DMR' || weaponBehavior === 'pierce_lance' ? 1.42 : weaponCls === 'Pistol' ? 0.54 : 0.96,
                  ]}
                />
                <mesh material={mats.glow} position={[0, 0.056, -0.06]}>
                  <boxGeometry args={[0.024, 0.016, weaponCls === 'Pistol' ? 0.18 : 0.36]} />
                </mesh>
                <mesh material={mats.trim} position={[0, 0.018, weaponCls === 'Sniper' || weaponBehavior === 'pierce_lance' ? -0.56 : -0.32]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.018, 0.022, weaponCls === 'Sniper' || weaponBehavior === 'pierce_lance' ? 0.48 : 0.22, 10]} />
                </mesh>
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  );
});
