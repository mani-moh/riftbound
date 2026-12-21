import { useFrame } from '@react-three/fiber';
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { HumanoidCharacter } from '../components/HumanoidCharacter';
import { CITADEL_NPCS } from '../constants';
import { createCitadelDeckTexture } from '../procedural';
import {
  COMMON_PROFILES,
  createBeveledExtrude,
  createLatheProfile,
  createRoundedBox,
  makePhysicalGlassMat,
} from './assetKit';
import { BuildPieceVisual, SHARED_GEOM } from './worldKit';
import { OptionalCc0Model } from './cc0Assets';

/**
 * Hand-crafted floating HOME CITADEL SKY-SANCTUARY rebuilt with `scene/assetKit.ts`
 * beveled/lathed Drop Pod capsule, clearcoat glass balustrades/dome, and PBR normal/roughness deck!
 */
export const CitadelHubWorld = React.memo(function CitadelHubWorld({
  trophies,
  accentColor = '#38bdf8',
}: {
  trophies: string[];
  accentColor?: string;
}) {
  const gateOuterRef = useRef<THREE.Group>(null);
  const gateInnerRef = useRef<THREE.Group>(null);
  const coreSpinRef = useRef<THREE.Group>(null);
  const termRingRef = useRef<THREE.Mesh>(null);
  const buoyGroupRef = useRef<THREE.Group>(null);

  const deckPBR = useMemo(() => createCitadelDeckTexture(accentColor), [accentColor]);

  const geos = useMemo(() => {
    const dropPod = createLatheProfile(COMMON_PROFILES.dropPodCapsule, 20, 'y');
    const fin = createBeveledExtrude([
      [-0.35, -0.7], [0.35, -0.7], [0.55, 0.15], [0.1, 0.72], [-0.35, 0.72],
    ], 0.22, 0.04, 0.04, 2, true);
    const gantryPillar = createRoundedBox(2.2, 16, 3.6, 0.22, 2);
    const railPost = createRoundedBox(0.6, 1.4, 0.6, 0.08, 2);
    const forgeBench = createRoundedBox(2.4, 1.1, 4.2, 0.12, 2);
    const rackPlate = createRoundedBox(1.95, 0.98, 0.18, 0.04, 2);
    const planter = createRoundedBox(1.2, 0.8, 6.2, 0.1, 2);
    return { dropPod, fin, gantryPillar, railPost, forgeBench, rackPlate, planter };
  }, []);

  React.useEffect(() => () => { Object.values(geos).forEach((g) => g.dispose()); }, [geos]);

  const mats = useMemo(() => {
    return {
      deck: new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        map: deckPBR.map,
        normalMap: deckPBR.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: deckPBR.roughnessMap,
        roughness: 1.0,
        emissiveMap: deckPBR.emissiveMap,
        emissive: '#ffffff',
        emissiveIntensity: 0.65,
        metalness: 0.78,
        clearcoat: 0.38,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.35,
      }),
      trim: new THREE.MeshPhysicalMaterial({
        color: '#0f172a', metalness: 0.9, roughness: 0.22, clearcoat: 0.45, envMapIntensity: 1.45,
      }),
      steel: new THREE.MeshPhysicalMaterial({
        color: '#64748b', metalness: 0.92, roughness: 0.2, clearcoat: 0.4, envMapIntensity: 1.55,
      }),
      gold: new THREE.MeshPhysicalMaterial({
        color: '#e5a93c', metalness: 0.96, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.75,
      }),
      glass: makePhysicalGlassMat('#7dd3fc', 0.28),
      glowCyan: new THREE.MeshBasicMaterial({ color: accentColor }),
      glowAmber: new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
      glowGreen: new THREE.MeshBasicMaterial({ color: '#4ade80' }),
      glowViolet: new THREE.MeshBasicMaterial({ color: '#c084fc' }),
      portal: new THREE.MeshBasicMaterial({
        color: '#0ea5e9', transparent: true, opacity: 0.22, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    };
  }, [accentColor, deckPBR]);

  React.useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); deckPBR.dispose(); }, [mats, deckPBR]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (gateOuterRef.current) gateOuterRef.current.rotation.z = t * 0.22;
    if (gateInnerRef.current) gateInnerRef.current.rotation.z = -t * 0.48;
    if (coreSpinRef.current) coreSpinRef.current.rotation.y = t * 0.35;
    if (termRingRef.current) termRingRef.current.rotation.z = t * 0.9;
    if (buoyGroupRef.current) {
      buoyGroupRef.current.children.forEach((child, idx) => {
        child.position.y = Math.sin(t * 1.1 + idx * 1.3) * 1.4;
      });
    }
  });

  const crew: Array<{ x: number; z: number; rotY: number; shirt: string; skin: string; tool: 'none' | 'pickaxe' | 'sword' }> = [
    { x: -16, z: -2, rotY: 1.2, shirt: '#d97706', skin: '#f1c27d', tool: 'pickaxe' },
    { x: -14, z: 6, rotY: 0.9, shirt: '#e11d48', skin: '#8d5524', tool: 'sword' },
    { x: 13, z: -2, rotY: -1.1, shirt: '#16a34a', skin: '#c68642', tool: 'none' },
    { x: 14, z: 6, rotY: -0.9, shirt: '#0891b2', skin: '#e0ac69', tool: 'none' },
    { x: -7, z: 12, rotY: 0.3, shirt: '#7c3aed', skin: '#ffdbac', tool: 'none' },
    { x: 7, z: -12, rotY: -2.4, shirt: '#0284c7', skin: '#f1c27d', tool: 'pickaxe' },
  ];

  return (
    <group>
      {/* Main Octagonal Command Deck */}
      <mesh position={[0, 0.0, 0]} receiveShadow material={mats.deck}>
        <cylinderGeometry args={[34, 36, 0.16, 8]} />
      </mesh>
      <mesh position={[0, -0.66, 0]} material={mats.trim}>
        <cylinderGeometry args={[35.5, 22, 1.12, 8]} />
      </mesh>
      <mesh position={[0, -1.28, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.glowCyan}>
        <torusGeometry args={[18, 0.55, 8, 28]} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 8]}>
        <ringGeometry args={[32.4, 32.9, 8]} />
        <meshBasicMaterial color={accentColor} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh position={[0, 0.135, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[9.4, 9.75, 32]} />
        <meshBasicMaterial color={accentColor} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>

      {/* Perimeter physical glass balustrades */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const dist = 32.8;
        return (
          <group key={i} position={[Math.cos(a) * dist, 0, Math.sin(a) * dist]} rotation={[0, -a + Math.PI / 2, 0]}>
            <mesh position={[0, 0.65, 0]} material={mats.glass}><boxGeometry args={[21, 1.1, 0.14]} /></mesh>
            <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 1.24, 0]} scale={[21.4, 0.14, 0.24]} material={mats.steel} />
            <mesh geometry={geos.railPost} position={[-10.6, 0.65, 0]} material={mats.trim} />
          </group>
        );
      })}

      {/* Floating Beacon Buoys */}
      <group ref={buoyGroupRef}>
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 44, 0, Math.sin(a) * 44]}>
              <mesh position={[0, 3.5, 0]} material={mats.trim}><cylinderGeometry args={[0.45, 0.9, 7, 10]} /></mesh>
              <mesh position={[0, 7.6, 0]} material={i % 2 === 0 ? mats.glowCyan : mats.glowAmber}><octahedronGeometry args={[0.9, 0]} /></mesh>
            </group>
          );
        })}
      </group>

      {/* NORTH BAY: Drop Pod Launch Gantry & Chrono Gate */}
      <group position={[0, 0, -20]}>
        <mesh position={[0, 0.4, 0]} material={mats.trim} receiveShadow><cylinderGeometry args={[10.5, 11.8, 0.8, 16]} /></mesh>
        <mesh geometry={geos.gantryPillar} position={[-9.2, 7.5, 0]} rotation={[0, 0, -0.14]} material={mats.steel} castShadow />
        <mesh geometry={geos.gantryPillar} position={[9.2, 7.5, 0]} rotation={[0, 0, 0.14]} material={mats.steel} castShadow />
        <group position={[0, 12.2, 0]}>
          <group ref={gateOuterRef}>
            <mesh material={mats.steel}><torusGeometry args={[8.4, 0.65, 12, 36]} /></mesh>
            {[0, 1, 2, 3].map((k) => {
              const ka = (k / 4) * Math.PI * 2;
              return <mesh key={k} geometry={SHARED_GEOM.roundedUnit} position={[Math.cos(ka) * 8.4, Math.sin(ka) * 8.4, 0]} scale={[1.1, 1.1, 1.5]} material={mats.glowCyan} />;
            })}
          </group>
          <group ref={gateInnerRef}>
            <mesh material={mats.glowCyan}><torusGeometry args={[6.9, 0.18, 10, 36]} /></mesh>
            <mesh material={mats.glowAmber} rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[6.2, 0.08, 8, 4]} /></mesh>
          </group>
          <mesh material={mats.portal}><circleGeometry args={[6.6, 32]} /></mesh>
        </group>

        {/* Sculpted Lathed Orbital Drop Pod Capsule */}
        <group position={[0, 0, 14]}>
          <mesh position={[0, 0.12, 0]} material={mats.trim}><cylinderGeometry args={[3.2, 3.6, 0.24, 18]} /></mesh>
          <mesh position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.glowCyan}><ringGeometry args={[2.6, 2.95, 24]} /></mesh>
          <mesh geometry={geos.dropPod} position={[0, 0.24, 0]} material={mats.deck} castShadow />
          <mesh position={[0, 3.4, 0]} material={mats.gold}><torusGeometry args={[1.05, 0.08, 8, 20]} /></mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 1.9, 1.62]} scale={[0.92, 1.25, 0.18]} material={mats.glass} />
          {[0, 1, 2, 3].map((fi) => {
            const fa = (fi / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <mesh key={fi} geometry={geos.fin} position={[Math.cos(fa) * 1.9, 0.96, Math.sin(fa) * 1.9]} rotation={[0, -fa + Math.PI / 2, 0]} material={mats.steel} />
            );
          })}
        </group>
      </group>

      {/* WEST BAY: Armory & Gunsmith Forge */}
      <group position={[-22, 0, 0]}>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.18, 0]} scale={[10, 0.36, 18]} material={mats.trim} receiveShadow />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-3.8, 4.2, 0]} scale={[1.2, 8.2, 16]} material={mats.steel} castShadow />
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-0.2, 8.4, 0]} scale={[9.2, 0.9, 17]} material={mats.deck} castShadow />
        <mesh position={[3.8, 8.0, 0]} material={mats.glowAmber}><boxGeometry args={[0.25, 0.25, 16]} /></mesh>
        {[-5, -2.5, 0, 2.5, 5].map((rz, idx) => (
          <group key={idx} position={[-2.9, 2.6, rz]} rotation={[0, Math.PI / 2, 0]}>
            <mesh geometry={geos.rackPlate} material={mats.trim} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={mats.steel} position={[0, 0.04, 0.15]} scale={[1.28, 0.18, 0.08]} />
            <mesh geometry={SHARED_GEOM.roundedUnit} material={mats.trim} position={[-0.1, -0.14, 0.145]} rotation={[0, 0, 0.22]} scale={[0.14, 0.26, 0.06]} />
            <mesh material={mats.gold} position={[0.48, 0.06, 0.16]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.035, 0.56, 10]} /></mesh>
            <mesh material={idx % 2 === 0 ? mats.glowCyan : mats.glowAmber} position={[0, 0.16, 0.2]}><boxGeometry args={[0.85, 0.04, 0.04]} /></mesh>
          </group>
        ))}
        <mesh geometry={geos.forgeBench} position={[1.4, 0.85, -3]} material={mats.steel} />
        <mesh position={[1.4, 1.55, -3]} material={mats.glowAmber}><boxGeometry args={[1.8, 0.06, 3.4]} /></mesh>
        {/* Optional official Poly Haven CC0 model; the sculpted bench remains the graceful fallback. */}
        <OptionalCc0Model asset="industrial-storage-cart" height={1.8} position={[4.2, 0.2, -3]} rotationY={Math.PI / 2} />
        {/* Permanent glowing Blast Furnace (sculpted via assetKit.ts + PBR maps!) */}
        <group position={[2.1, 0.36, 4.8]} rotation={[0, Math.PI / 2, 0]}>
          <BuildPieceVisual type="blast_furnace" theme="Clockwork" size={[2.4, 3.0, 2.2]} />
        </group>
        {/* Permanent sculpted Anvil Reforger right beside the Blast Furnace */}
        <group position={[2.1, 0.36, 1.4]} rotation={[0, Math.PI / 2, 0]}>
          <BuildPieceVisual type="anvil_reforger" theme="Clockwork" size={[2.2, 1.4, 1.6]} />
        </group>
      </group>

      {/* EAST BAY: Hydroponic Bio-Dome & Sky Pond Jetty */}
      <group position={[22, 0, -2]}>
        <mesh position={[0, 0.25, -4]} material={mats.trim}><cylinderGeometry args={[7.2, 7.6, 0.5, 16]} /></mesh>
        <mesh position={[0, 0.5, -4]} material={mats.glass}><sphereGeometry args={[6.8, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} /></mesh>
        {[-2.4, 0, 2.4].map((cx, i) => (
          <group key={i} position={[cx, 0.9, -4]}>
            <mesh geometry={geos.planter} material={mats.steel} />
            <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.44, 0]} scale={[1.0, 0.14, 5.8]} material={mats.trim} />
            {[-2.1, -1.0, 0.1, 1.2, 2.2].map((pz, j) => (
              <mesh key={j} position={[0, 0.85, pz]} material={mats.glowGreen}><octahedronGeometry args={[0.28 + (j % 2) * 0.08, 0]} /></mesh>
            ))}
          </group>
        ))}
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-11, 0.18, 11]} scale={[5.5, 0.24, 2.6]} material={mats.gold} />
        {/* Permanent sculpted Chemistry & Brewing Lab inside East Bio-Dome bay */}
        <group position={[-6.2, 0.0, 3.2]} rotation={[0, -Math.PI / 2, 0]}>
          <BuildPieceVisual type="brewing_lab" theme="Crystal" size={[2.4, 1.9, 1.4]} />
        </group>
      </group>

      {/* SOUTH / CENTER: Chrono Lore Terminal, Arcane Enchanting Table & Trophy Pedestals */}
      <group position={[0, 0, 6]}>
        <mesh position={[0, 0.16, 0]} material={mats.trim}><cylinderGeometry args={[2.4, 2.8, 0.32, 12]} /></mesh>
        <group ref={coreSpinRef} position={[0, 2.2, 0]}>
          <mesh material={mats.glowCyan}><octahedronGeometry args={[0.68, 0]} /></mesh>
          <mesh ref={termRingRef} material={mats.glowAmber}><torusGeometry args={[1.35, 0.06, 10, 32]} /></mesh>
        </group>
      </group>
      {/* Permanent sculpted Arcane Enchanting Table in the South Trophy Hall bay */}
      <group position={[0, 0, 11.4]}>
        <BuildPieceVisual type="arcane_table" theme="Obsidian" size={[2.0, 1.8, 2.0]} />
      </group>
      {/* Permanent sculpted Loom & Exo-Armor Tailor in the West-North bay beside Armory */}
      <group position={[-15.5, 0, -10.5]} rotation={[0, Math.PI * 0.28, 0]}>
        <BuildPieceVisual type="loom_tailor" theme="Neon" size={[2.2, 2.0, 1.4]} />
      </group>
      {/* Permanent sculpted Electronics Bench & Drone Bay in the North-East tech bay */}
      <group position={[15.5, 0, -10.5]} rotation={[0, -Math.PI * 0.28, 0]}>
        <BuildPieceVisual type="electronics_bench" theme="Neon" size={[2.4, 1.9, 1.4]} />
      </group>

      {trophies.slice(0, 8).map((tr, i) => {
        const px = -14 + i * 4;
        return (
          <group key={tr} position={[px, 0, 16]}>
            <mesh position={[0, 0.65, 0]} material={mats.trim}><cylinderGeometry args={[0.65, 0.82, 1.3, 12]} /></mesh>
            <mesh position={[0, 2.0, 0]} material={mats.glass}><cylinderGeometry args={[0.58, 0.58, 1.4, 16]} /></mesh>
            <mesh position={[0, 1.95, 0]} material={mats.gold}><octahedronGeometry args={[0.42, 0]} /></mesh>
          </group>
        );
      })}

      {crew.map((c, i) => (
        <group key={CITADEL_NPCS[i]?.name ?? i} position={[c.x, 0, c.z]}>
          <HumanoidCharacter rotation={[0, c.rotY, 0]} state="idle" toolType={c.tool} clothesColor={c.shirt} pantsColor="#1e293b" skinColor={c.skin} />
          <mesh position={[0, 2.38, 0]}><octahedronGeometry args={[0.14, 0]} /><meshBasicMaterial color={c.shirt} /></mesh>
        </group>
      ))}
    </group>
  );
});
