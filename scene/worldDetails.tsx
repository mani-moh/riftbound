import { useFrame } from '@react-three/fiber';
import React, { useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import { HumanoidCharacter } from '../components/HumanoidCharacter';
import { CITADEL_NPCS, MAP_HALF } from '../constants';
import { createPadTexture, mulberry32 } from '../procedural';
import type { BiomeDef, CompanionType } from '../types';
import { SHARED_GEOM } from './worldKit';

/** Distant panoramic mountain/city skyline ring surrounding the arena so the horizon feels boundless! */
export const HorizonSilhouetteRing = React.memo(function HorizonSilhouetteRing({
  biome,
}: {
  biome: BiomeDef;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 56;

  const data = useMemo(() => {
    const rng = mulberry32(biome.index * 313 + 7);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const dist = MAP_HALF + 65 + rng() * 55;
      const isCity = biome.style === 'city' || biome.style === 'cyber' || biome.style === 'clockwork';
      const w = isCity ? 38 + rng() * 52 : 74 + rng() * 96;
      const h = isCity ? 95 + rng() * 165 : 70 + rng() * 130;
      return {
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        w,
        h,
        d: isCity ? 36 + rng() * 44 : 68 + rng() * 80,
        rotY: -a + rng() * 0.4,
      };
    });
  }, [biome]);

  React.useEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    data.forEach((p, i) => {
      dummy.position.set(p.x, p.h * 0.42 - 2, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.w, p.h, p.d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  }, [data]);

  const silColor = useMemo(
    () => new THREE.Color(biome.fogColor).multiplyScalar(0.62),
    [biome.fogColor],
  );
  const isCity = biome.style === 'city' || biome.style === 'cyber' || biome.style === 'clockwork';

  return (
    <instancedMesh
      ref={meshRef}
      args={[isCity ? SHARED_GEOM.box1 : SHARED_GEOM.canopyCone, undefined, count]}
      frustumCulled={false}>
      <meshStandardMaterial color={silColor} roughness={0.95} metalness={0.05} />
    </instancedMesh>
  );
});

/** Grounded Drop-Zone Landing Pad with high-contrast radial markings & beacon bollards. */
export const SpawnDropPad = React.memo(function SpawnDropPad({
  x,
  z,
  accent,
}: {
  x: number;
  z: number;
  accent: string;
}) {
  const padTex = useMemo(() => createPadTexture(accent), [accent]);
  React.useEffect(() => () => padTex.dispose(), [padTex]);

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <cylinderGeometry args={[4.85, 5.45, 0.14, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.74} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4.75, 24]} />
        <meshStandardMaterial map={padTex} roughness={0.6} metalness={0.38} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        return (
          <group key={i} position={[Math.cos(a) * 5.05, 0, Math.sin(a) * 5.05]}>
            <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.44, 0]} scale={[0.28, 0.88, 0.28]}>
              <meshPhysicalMaterial color="#0f172a" metalness={0.9} roughness={0.22} clearcoat={0.45} envMapIntensity={1.4} />
            </mesh>
            <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.94, 0]} scale={[0.22, 0.16, 0.22]}>
              <meshBasicMaterial color={i % 2 === 0 ? accent : '#fbbf24'} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
});

/** Cantilevered plaza streetlamp pylons casting additive glow cones & ground light pools. */
export const PlazaLightPylons = React.memo(function PlazaLightPylons({
  biome,
  glowTex,
}: {
  biome: BiomeDef;
  glowTex: THREE.CanvasTexture;
}) {
  const positions: Array<[number, number, number]> = [
    [-8, 12, 0], [8, 12, Math.PI],
    [-8, 2, 0], [8, 2, Math.PI],
    [-14, -8, 0], [14, -8, Math.PI],
  ];
  return (
    <group>
      {positions.map(([px, pz, rotY], i) => (
        <group key={i} position={[px, 0, pz]} rotation={[0, rotY, 0]}>
          {/* Ribbed octagonal concrete plinth */}
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.28, 0.38, 0.7, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.48} />
          </mesh>
          {/* Tapered mast */}
          <mesh position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.11, 0.19, 4.4, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Cantilevered lamp arm (beveled via assetKit) */}
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.68, 4.65, 0]} scale={[1.45, 0.16, 0.26]}>
            <meshPhysicalMaterial color="#0f172a" metalness={0.88} roughness={0.22} clearcoat={0.45} envMapIntensity={1.4} />
          </mesh>
          {/* Glowing LED bar */}
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.92, 4.54, 0]} scale={[0.95, 0.08, 0.28]}>
            <meshBasicMaterial color={biome.accentColor} />
          </mesh>
          {/* Soft downward light shaft cone */}
          <mesh position={[0.92, 2.25, 0]}>
            <coneGeometry args={[2.1, 4.5, 12, 1, true]} />
            <meshBasicMaterial color={biome.accentColor} transparent opacity={0.075} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh position={[0.92, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[5.8, 5.8]} />
            <meshBasicMaterial map={glowTex} color={biome.accentColor} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

/** Iconic Biome Hero Landmark (distinct centerpiece silhouette visible from anywhere on the map!). */
export const BiomeHeroLandmark = React.memo(function BiomeHeroLandmark({
  biome,
  isCitadel,
}: {
  biome: BiomeDef;
  isCitadel: boolean;
}) {
  const spinRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (spinRef.current) {
      spinRef.current.rotation.y = t * 0.35;
    }
  });

  if (isCitadel) {
    return (
      <group position={[0, 0, -20]}>
        <group ref={spinRef} position={[0, 14, 0]}>
          <mesh>
            <torusGeometry args={[8.5, 0.75, 10, 28]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh>
            <torusGeometry args={[7.2, 0.24, 8, 28]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
        <mesh position={[0, 14, 0]}>
          <circleGeometry args={[6.9, 24]} />
          <meshBasicMaterial color="#0ea5e9" transparent opacity={0.18} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  // Maps 2–12 render their full bespoke hero landmarks, boss arenas & district kits in scene/biomeKits.tsx!
  if (biome.id !== 'shattered_metropolis') {
    return null;
  }

  return (
    <group position={[0, 0, -48]}>
      <mesh position={[0, 18, 0]}>
        <cylinderGeometry args={[1.6, 5.2, 36, 6]} />
        <meshStandardMaterial color={biome.buildingColor} roughness={0.5} metalness={0.55} />
      </mesh>
      <group ref={spinRef} position={[0, 32, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[7.5, 0.4, 8, 20]} />
          <meshBasicMaterial color={biome.accentColor} />
        </mesh>
      </group>
    </group>
  );
});

/** Ground sightline glowing chevron strips pointing from Spawn toward Central Vault & Extract! */
export const TacticalGuideLines = React.memo(function TacticalGuideLines({
  start,
  end,
  color,
}: {
  start: [number, number];
  end: [number, number];
  color: string;
}) {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const dashes = Math.max(3, Math.floor(len / 8));

  return (
    <group>
      {Array.from({ length: dashes }).map((_, i) => {
        const f = (i + 0.5) / dashes;
        return (
          <mesh
            key={i}
            position={[start[0] + dx * f, 0.26, start[1] + dz * f]}
            rotation={[-Math.PI / 2, 0, angle]}>
            <planeGeometry args={[0.32, 2.2]} />
            <meshBasicMaterial color={color} transparent opacity={0.38} depthWrite={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
          </mesh>
        );
      })}
    </group>
  );
});

/** Living Home Citadel NPC crew using HumanoidCharacter prefabs + Trophy Relic pedestals. */
export const CitadelCrewAndTrophies = React.memo(function CitadelCrewAndTrophies({
  trophies,
}: {
  trophies: string[];
}) {
  const crew: Array<{ x: number; z: number; rotY: number; shirt: string; skin: string; tool: 'none' | 'pickaxe' | 'sword' }> = [
    { x: -10, z: -2, rotY: 0.5, shirt: '#0284c7', skin: '#f1c27d', tool: 'pickaxe' },
    { x: 10, z: -2, rotY: -0.5, shirt: '#d97706', skin: '#e0ac69', tool: 'none' },
    { x: -14, z: 10, rotY: 0.85, shirt: '#16a34a', skin: '#c68642', tool: 'none' },
    { x: 14, z: 10, rotY: -0.85, shirt: '#7c3aed', skin: '#ffdbac', tool: 'sword' },
    { x: -6, z: -12, rotY: 0.25, shirt: '#e11d48', skin: '#8d5524', tool: 'none' },
    { x: 6, z: -12, rotY: -0.25, shirt: '#0891b2', skin: '#f1c27d', tool: 'pickaxe' },
  ];

  return (
    <group>
      {crew.map((c, i) => (
        <group key={CITADEL_NPCS[i]?.name ?? i} position={[c.x, 0, c.z]}>
          <HumanoidCharacter
            rotation={[0, c.rotY, 0]}
            state="idle"
            toolType={c.tool}
            clothesColor={c.shirt}
            pantsColor="#1e293b"
            skinColor={c.skin}
          />
          <mesh position={[0, 2.35, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color={c.shirt} />
          </mesh>
        </group>
      ))}
      {trophies.slice(0, 8).map((tr, i) => {
        const px = -14 + i * 4;
        return (
          <group key={tr} position={[px, 0, 14]}>
            <mesh position={[0, 0.6, 0]}>
              <cylinderGeometry args={[0.55, 0.7, 1.2, 8]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.75, 0]}>
              <octahedronGeometry args={[0.45, 0]} />
              <meshBasicMaterial color="#fbbf24" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
});

/** Distinct multi-part procedural 3D meshes for all 5 Tameable Companions (authored facing -Z!). */
export const CompanionVisual = React.memo(function CompanionVisual({
  type,
  color,
}: {
  type: CompanionType;
  color: string;
}) {
  const rotorRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (rotorRef.current) rotorRef.current.rotation.y = clock.getElapsedTime() * 8;
  });

  if (type === 'Robo-Dog' || type === 'Wolf') {
    const isRobo = type === 'Robo-Dog';
    return (
      <group>
        <mesh geometry={SHARED_GEOM.roundedUnit} scale={[0.46, 0.34, 0.86]} castShadow>
          <meshPhysicalMaterial color={color} metalness={isRobo ? 0.88 : 0.14} roughness={isRobo ? 0.22 : 0.72} clearcoat={isRobo ? 0.65 : 0.1} envMapIntensity={isRobo ? 1.45 : 0.9} />
        </mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.22, 0.06]} scale={[0.32, 0.14, 0.42]}>
          <meshPhysicalMaterial color={isRobo ? '#0f172a' : '#64748b'} metalness={isRobo ? 0.9 : 0.1} roughness={0.34} clearcoat={isRobo ? 0.4 : 0} />
        </mesh>
        {[[-0.2, -0.32], [0.2, -0.32], [-0.2, 0.32], [0.2, 0.32]].map(([lx, lz], i) => (
          <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[lx, -0.22, lz]} scale={[0.11, 0.32, 0.12]}>
            <meshStandardMaterial color={isRobo ? '#1e293b' : '#475569'} metalness={0.55} roughness={0.36} />
          </mesh>
        ))}
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.24, -0.46]} scale={[0.34, 0.3, 0.38]}>
          <meshPhysicalMaterial color={color} metalness={isRobo ? 0.75 : 0.12} roughness={0.28} clearcoat={isRobo ? 0.55 : 0.1} />
        </mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.26, -0.66]} scale={[0.26, 0.08, 0.05]}>
          <meshBasicMaterial color={isRobo ? '#38bdf8' : '#fbbf24'} />
        </mesh>
        <mesh position={[-0.12, 0.47, -0.42]}><coneGeometry args={[0.07, 0.2, 4]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[0.12, 0.47, -0.42]}><coneGeometry args={[0.07, 0.2, 4]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[0, 0.14, 0.56]} rotation={[0.9, 0, 0]}><coneGeometry args={[0.07, 0.38, 5]} /><meshStandardMaterial color={isRobo ? '#38bdf8' : color} /></mesh>
      </group>
    );
  }
  if (type === 'Crystal Fox') {
    return (
      <group>
        <mesh geometry={SHARED_GEOM.crystalOcta} scale={[0.42, 0.32, 0.64]}>
          <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={0.85} roughness={0.18} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.22, -0.52]} geometry={SHARED_GEOM.crystalOcta} scale={[0.24, 0.22, 0.32]}>
          <meshStandardMaterial color="#e879f9" emissive="#c084fc" emissiveIntensity={0.95} roughness={0.16} />
        </mesh>
        <mesh position={[-0.16, 0.18, 0.58]} rotation={[0.4, -0.25, 0]}><coneGeometry args={[0.14, 0.62, 5]} /><meshBasicMaterial color="#e879f9" /></mesh>
        <mesh position={[0.16, 0.18, 0.58]} rotation={[0.4, 0.25, 0]}><coneGeometry args={[0.14, 0.62, 5]} /><meshBasicMaterial color="#38bdf8" /></mesh>
      </group>
    );
  }
  if (type === 'Hover-Cat') {
    return (
      <group>
        <mesh><sphereGeometry args={[0.38, 14, 14]} /><meshPhysicalMaterial color="#fbbf24" metalness={0.62} roughness={0.22} clearcoat={0.75} envMapIntensity={1.5} /></mesh>
        <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.22, 0.34, 16]} /><meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} /></mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.05, -0.34]} scale={[0.36, 0.12, 0.08]}><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[-0.08, 0.05, -0.39]} scale={[0.07, 0.05, 0.02]}><meshBasicMaterial color="#22d3ee" /></mesh>
        <mesh geometry={SHARED_GEOM.roundedUnit} position={[0.08, 0.05, -0.39]} scale={[0.07, 0.05, 0.02]}><meshBasicMaterial color="#22d3ee" /></mesh>
        <mesh position={[-0.2, 0.36, 0]}><coneGeometry args={[0.1, 0.26, 4]} /><meshStandardMaterial color="#fbbf24" /></mesh>
        <mesh position={[0.2, 0.36, 0]}><coneGeometry args={[0.1, 0.26, 4]} /><meshStandardMaterial color="#fbbf24" /></mesh>
      </group>
    );
  }
  return (
    <group>
      <mesh geometry={SHARED_GEOM.crystalOcta} scale={0.34}><meshStandardMaterial color={color} metalness={0.78} roughness={0.2} /></mesh>
      <mesh position={[0, 0, -0.32]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color="#22d3ee" /></mesh>
      <group ref={rotorRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.56, 0.05, 6, 18]} /><meshBasicMaterial color="#22d3ee" /></mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2;
          return <mesh key={i} position={[Math.cos(a) * 0.56, 0.05, Math.sin(a) * 0.56]}><boxGeometry args={[0.24, 0.02, 0.06]} /><meshBasicMaterial color="#ffffff" /></mesh>;
        })}
      </group>
    </group>
  );
});

/** Dynamic Airdrop Supply Crate descending on a golden flare beam. */
export function AirdropCrateEvent({
  activeRef,
  posRef,
  dropYRef,
}: {
  activeRef: MutableRefObject<boolean>;
  posRef: MutableRefObject<{ x: number; z: number }>;
  dropYRef: MutableRefObject<number>;
}) {
  const gRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!gRef.current) return;
    if (!activeRef.current) {
      gRef.current.visible = false;
      return;
    }
    gRef.current.visible = true;
    gRef.current.position.set(posRef.current.x, dropYRef.current, posRef.current.z);
    if (beamRef.current) {
      const s = 0.9 + Math.sin(clock.elapsedTime * 7) * 0.16;
      beamRef.current.scale.set(s, 1, s);
    }
  });
  return (
    <group ref={gRef} visible={false}>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 1.0, 0]} scale={[2.2, 1.8, 2.2]}>
        <meshPhysicalMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.75} metalness={0.82} roughness={0.2} clearcoat={0.75} clearcoatRoughness={0.12} envMapIntensity={1.6} />
      </mesh>
      <mesh ref={beamRef} position={[0, 28, 0]}>
        <cylinderGeometry args={[0.35, 0.9, 56, 10, 1, true]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.32} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.4, 3.0, 20]} />
        <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
