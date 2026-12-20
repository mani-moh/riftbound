import { useFrame } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createConcreteBarrierTexture, createUrbanBillboardTexture } from '../procedural';
import { getCachedRoundedBox, makePhysicalGlassMat } from './assetKit';
import { SHARED_GEOM } from './worldKit';

export interface UrbanCarItem { x: number; z: number; rotY: number; color: string; }
export interface UrbanBarrierItem { x: number; z: number; rotY: number; }
export interface UrbanRubbleItem { x: number; z: number; s: number; rotY: number; }
export interface RooftopHvacItem { x: number; y: number; z: number; w: number; d: number; }
export interface TrafficSignalItem { x: number; z: number; rotY: number; }

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

/**
 * Hand-crafted Shattered Metropolis Central Bank Vault Plaza landmark
 * rebuilt with chamfered/rounded skybridge, beveled pillars & clearcoat glass awning.
 */
export const MetropolisCentralPlaza = React.memo(function MetropolisCentralPlaza({
  accentColor = '#38bdf8',
  hazardColor = '#f59e0b',
}: {
  accentColor?: string;
  hazardColor?: string;
}) {
  const billboardTex = useMemo(() => createUrbanBillboardTexture(accentColor, hazardColor), [accentColor, hazardColor]);
  const glassMat = useMemo(() => makePhysicalGlassMat('#7dd3fc', 0.34), []);
  useEffect(() => () => { billboardTex.dispose(); glassMat.dispose(); }, [billboardTex, glassMat]);
  const beaconRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (beaconRef.current) beaconRef.current.rotation.y = clock.getElapsedTime() * 0.9;
  });

  return (
    <group position={[0, 0, -10]}>
      <mesh position={[0, 0.08, 2]} receiveShadow>
        <boxGeometry args={[36, 0.16, 26]} />
        <meshStandardMaterial color="#2a3340" roughness={0.78} metalness={0.2} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      <mesh position={[0, 0.22, 2]} receiveShadow>
        <boxGeometry args={[28, 0.12, 18]} />
        <meshStandardMaterial color="#364254" roughness={0.72} metalness={0.24} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <group position={[0, 9.5, 0]}>
        <mesh geometry={SHARED_GEOM.roundedUnit} scale={[14, 2.6, 5.2]} castShadow>
          <meshPhysicalMaterial color="#1e293b" metalness={0.82} roughness={0.28} clearcoat={0.4} envMapIntensity={1.4} />
        </mesh>
        <mesh position={[0, 0, 2.74]}>
          <boxGeometry args={[11, 1.3, 0.16]} />
          <meshPhysicalMaterial color="#38bdf8" emissive={accentColor} emissiveIntensity={0.65} clearcoat={1.0} roughness={0.08} transparent opacity={0.48} />
        </mesh>
        <mesh position={[0, 1.48, 2.76]}>
          <boxGeometry args={[12.8, 0.28, 0.24]} />
          <meshBasicMaterial color={hazardColor} />
        </mesh>
      </group>
      {[-5.2, 5.2].map((px, i) => (
        <group key={i} position={[px, 0, 6.2]}>
          <mesh position={[0, 4.1, 0]}>
            <cylinderGeometry args={[0.72, 0.88, 8.2, 14]} />
            <meshPhysicalMaterial color="#475569" roughness={0.68} metalness={0.28} envMapIntensity={1.0} />
          </mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.35, 0]} scale={[2.1, 0.7, 2.1]}>
            <meshStandardMaterial color="#1e293b" roughness={0.62} metalness={0.35} />
          </mesh>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 8.3, 0]} scale={[2.0, 0.55, 2.0]}>
            <meshStandardMaterial color="#1e293b" roughness={0.62} metalness={0.35} />
          </mesh>
        </group>
      ))}
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 4.4, 6.8]} rotation={[0.18, 0, 0]} scale={[16, 0.18, 4.8]} material={glassMat} />
      {[-9.2, 9.2].map((bx, i) => (
        <group key={`bb_${i}`} position={[bx, 6.2, 8.2]} rotation={[0, i === 0 ? 0.35 : -0.35, 0]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} scale={[4.6, 2.2, 0.24]}>
            <meshPhysicalMaterial color="#0f172a" metalness={0.86} roughness={0.22} clearcoat={0.45} envMapIntensity={1.4} />
          </mesh>
          <mesh position={[0, 0, 0.18]}>
            <planeGeometry args={[4.2, 1.9]} />
            <meshBasicMaterial map={billboardTex} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
          </mesh>
        </group>
      ))}
      {[-11.5, 11.5].map((px, i) => (
        <group key={`pl_${i}`} position={[px, 0.18, 9.5]}>
          <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.45, 0]} scale={[2.8, 0.9, 2.8]} receiveShadow>
            <meshStandardMaterial color="#475569" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <coneGeometry args={[0.95, 2.6, 7]} />
            <meshStandardMaterial color="#2f6f3e" roughness={0.85} flatShading />
          </mesh>
        </group>
      ))}
      <mesh ref={beaconRef} position={[0, 13.8, 0]}>
        <torusGeometry args={[2.8, 0.18, 8, 24]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>
    </group>
  );
});

/** Batched abandoned urban vehicles using beveled rounded chassis/cabins & physical clearcoat paint! */
export const InstancedUrbanCars = React.memo(function InstancedUrbanCars({ cars }: { cars: UrbanCarItem[] }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const hoodRef = useRef<THREE.InstancedMesh>(null);
  const cabinRef = useRef<THREE.InstancedMesh>(null);
  const wheelRef = useRef<THREE.InstancedMesh>(null);
  const rimRef = useRef<THREE.InstancedMesh>(null);
  const lightRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!cars.length) return;
    let wIdx = 0; let lIdx = 0;
    cars.forEach((car, i) => {
      const c = Math.cos(car.rotY); const s = Math.sin(car.rotY);
      _dummy.position.set(car.x, 0.68, car.z); _dummy.rotation.set(0, car.rotY, 0); _dummy.scale.set(2.08, 0.68, 4.45); _dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, _dummy.matrix); _col.set(car.color); bodyRef.current?.setColorAt(i, _col);

      _dummy.position.set(car.x - s * 1.48, 0.96, car.z - c * 1.48); _dummy.rotation.set(0.16, car.rotY, 0); _dummy.scale.set(1.88, 0.24, 1.38); _dummy.updateMatrix();
      hoodRef.current?.setMatrixAt(i, _dummy.matrix); hoodRef.current?.setColorAt(i, _col);

      _dummy.position.set(car.x + s * 0.16, 1.34, car.z + c * 0.16); _dummy.rotation.set(0, car.rotY, 0); _dummy.scale.set(1.78, 0.64, 2.28); _dummy.updateMatrix();
      cabinRef.current?.setMatrixAt(i, _dummy.matrix);

      for (const [ox, oz] of [[-1.04, -1.3], [1.04, -1.3], [-1.04, 1.3], [1.04, 1.3]]) {
        _dummy.position.set(car.x + ox * c + oz * s, 0.36, car.z - ox * s + oz * c); _dummy.rotation.set(0, car.rotY, Math.PI / 2);
        _dummy.scale.set(0.38, 0.28, 0.38); _dummy.updateMatrix(); wheelRef.current?.setMatrixAt(wIdx, _dummy.matrix);
        _dummy.position.set(car.x + ox * 1.15 * c + oz * s, 0.36, car.z - ox * 1.15 * s + oz * c);
        _dummy.scale.set(0.22, 0.08, 0.22); _dummy.updateMatrix(); rimRef.current?.setMatrixAt(wIdx++, _dummy.matrix);
      }

      for (const oz of [-2.24, 2.24]) {
        _dummy.position.set(car.x + oz * s, 0.72, car.z + oz * c); _dummy.rotation.set(0, car.rotY, 0);
        _dummy.scale.set(1.68, 0.14, 0.08); _dummy.updateMatrix(); lightRef.current?.setMatrixAt(lIdx, _dummy.matrix);
        _col.set(oz < 0 ? '#fef08a' : '#f43f5e'); lightRef.current?.setColorAt(lIdx++, _col);
      }
    });
    if (bodyRef.current) { bodyRef.current.instanceMatrix.needsUpdate = true; if (bodyRef.current.instanceColor) bodyRef.current.instanceColor.needsUpdate = true; }
    if (hoodRef.current) { hoodRef.current.instanceMatrix.needsUpdate = true; if (hoodRef.current.instanceColor) hoodRef.current.instanceColor.needsUpdate = true; }
    if (cabinRef.current) cabinRef.current.instanceMatrix.needsUpdate = true;
    if (wheelRef.current) wheelRef.current.instanceMatrix.needsUpdate = true;
    if (rimRef.current) rimRef.current.instanceMatrix.needsUpdate = true;
    if (lightRef.current) { lightRef.current.instanceMatrix.needsUpdate = true; if (lightRef.current.instanceColor) lightRef.current.instanceColor.needsUpdate = true; }
  }, [cars]);

  if (!cars.length) return null;
  return (
    <group>
      <instancedMesh ref={bodyRef} args={[SHARED_GEOM.roundedUnit, undefined, cars.length]} frustumCulled={false} receiveShadow>
        <meshPhysicalMaterial metalness={0.72} roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.14} envMapIntensity={1.45} />
      </instancedMesh>
      <instancedMesh ref={hoodRef} args={[SHARED_GEOM.roundedUnit, undefined, cars.length]} frustumCulled={false}>
        <meshPhysicalMaterial metalness={0.72} roughness={0.26} clearcoat={0.85} clearcoatRoughness={0.12} envMapIntensity={1.45} />
      </instancedMesh>
      <instancedMesh ref={cabinRef} args={[SHARED_GEOM.roundedUnit, undefined, cars.length]} frustumCulled={false}>
        <meshPhysicalMaterial color="#0f172a" metalness={0.92} roughness={0.08} clearcoat={1.0} clearcoatRoughness={0.04} envMapIntensity={1.8} />
      </instancedMesh>
      <instancedMesh ref={wheelRef} args={[SHARED_GEOM.gearCyl, undefined, cars.length * 4]} frustumCulled={false}>
        <meshStandardMaterial color="#0b0f17" roughness={0.92} metalness={0.08} />
      </instancedMesh>
      <instancedMesh ref={rimRef} args={[SHARED_GEOM.gearCyl, undefined, cars.length * 4]} frustumCulled={false}>
        <meshPhysicalMaterial color="#cbd5e1" roughness={0.18} metalness={0.96} clearcoat={0.6} envMapIntensity={1.6} />
      </instancedMesh>
      <instancedMesh ref={lightRef} args={[SHARED_GEOM.box1, undefined, cars.length * 2]} frustumCulled={false}>
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
});

/** Batched concrete Jersey barriers & rubble debris piles with Sobel normalMap & roughnessMap! */
export const InstancedUrbanCover = React.memo(function InstancedUrbanCover({
  barriers, rubble,
}: {
  barriers: UrbanBarrierItem[];
  rubble: UrbanRubbleItem[];
}) {
  const barrierTex = useMemo(() => createConcreteBarrierTexture(), []);
  useEffect(() => () => barrierTex.dispose(), [barrierTex]);
  const bRef = useRef<THREE.InstancedMesh>(null);
  const bBaseRef = useRef<THREE.InstancedMesh>(null);
  const rRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    barriers.forEach((b, i) => {
      _dummy.position.set(b.x, 0.58, b.z); _dummy.rotation.set(0, b.rotY, 0);
      _dummy.scale.set(3.4, 1.06, 0.58); _dummy.updateMatrix(); bRef.current?.setMatrixAt(i, _dummy.matrix);
      _dummy.position.set(b.x, 0.16, b.z); _dummy.scale.set(3.48, 0.32, 0.96); _dummy.updateMatrix(); bBaseRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (bRef.current) bRef.current.instanceMatrix.needsUpdate = true;
    if (bBaseRef.current) bBaseRef.current.instanceMatrix.needsUpdate = true;
    rubble.forEach((r, i) => {
      _dummy.position.set(r.x, r.s * 0.28, r.z); _dummy.rotation.set(r.rotY * 0.3, r.rotY, r.rotY * 0.2);
      _dummy.scale.set(r.s * 1.4, r.s * 0.65, r.s * 1.1); _dummy.updateMatrix(); rRef.current?.setMatrixAt(i, _dummy.matrix);
    });
    if (rRef.current) rRef.current.instanceMatrix.needsUpdate = true;
  }, [barriers, rubble]);

  return (
    <group>
      {barriers.length > 0 && (
        <>
          <instancedMesh ref={bRef} args={[SHARED_GEOM.roundedUnit, undefined, barriers.length]} frustumCulled={false} receiveShadow>
            <meshStandardMaterial map={barrierTex.map} normalMap={barrierTex.normalMap} roughnessMap={barrierTex.roughnessMap} roughness={1.0} metalness={0.08} />
          </instancedMesh>
          <instancedMesh ref={bBaseRef} args={[SHARED_GEOM.roundedUnit, undefined, barriers.length]} frustumCulled={false} receiveShadow>
            <meshStandardMaterial color="#475569" roughness={0.92} metalness={0.06} />
          </instancedMesh>
        </>
      )}
      {rubble.length > 0 && (
        <instancedMesh ref={rRef} args={[SHARED_GEOM.rockDodeca, undefined, rubble.length]} frustumCulled={false} receiveShadow>
          <meshStandardMaterial color="#475569" roughness={0.94} flatShading />
        </instancedMesh>
      )}
    </group>
  );
});

/** Hand-crafted Bank Vault Safe Terminal (beveled steel armor + chrome locking pistons + glowing lock wheel!). */
export const BankVaultModel = React.memo(function BankVaultModel({ locked }: { locked?: boolean }) {
  const wheelRef = useRef<THREE.Mesh>(null);
  const housing = useMemo(() => getCachedRoundedBox(2.6, 2.7, 1.4, 0.12, 2), []);
  const door = useMemo(() => getCachedRoundedBox(2.1, 2.2, 0.16, 0.06, 2), []);
  const keypad = useMemo(() => getCachedRoundedBox(0.42, 0.62, 0.28, 0.04, 2), []);
  useFrame(({ clock }) => {
    if (wheelRef.current) {
      wheelRef.current.rotation.z = locked ? Math.sin(clock.getElapsedTime() * 1.5) * 0.25 : clock.getElapsedTime() * 1.6;
    }
  });
  return (
    <group>
      <mesh geometry={housing} position={[0, 1.35, 0]} castShadow>
        <meshPhysicalMaterial color="#1e293b" metalness={0.9} roughness={0.22} clearcoat={0.55} clearcoatRoughness={0.14} envMapIntensity={1.5} />
      </mesh>
      <mesh geometry={door} position={[0, 1.35, 0.72]}>
        <meshPhysicalMaterial color="#334155" metalness={0.94} roughness={0.18} clearcoat={0.65} envMapIntensity={1.6} />
      </mesh>
      <mesh ref={wheelRef} position={[0, 1.35, 0.86]}>
        <torusGeometry args={[0.48, 0.08, 10, 20]} />
        <meshPhysicalMaterial color={locked ? '#a855f7' : '#4ade80'} emissive={locked ? '#a855f7' : '#10b981'} emissiveIntensity={1.15} metalness={0.85} roughness={0.16} clearcoat={0.8} />
      </mesh>
      {[-0.96, 0.96].map((hx, i) => (
        <mesh key={i} position={[hx, 1.35, 0.78]}>
          <cylinderGeometry args={[0.08, 0.08, 2.2, 12]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.98} roughness={0.12} clearcoat={0.8} envMapIntensity={1.75} />
        </mesh>
      ))}
      <mesh geometry={keypad} position={[1.5, 1.25, 0.65]}>
        <meshPhysicalMaterial color="#0f172a" metalness={0.85} roughness={0.24} clearcoat={0.45} />
      </mesh>
      <mesh position={[1.5, 1.34, 0.83]}>
        <boxGeometry args={[0.28, 0.24, 0.04]} />
        <meshBasicMaterial color={locked ? '#c084fc' : '#4ade80'} />
      </mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 2.8, 0]} scale={[2.2, 0.22, 0.45]}>
        <meshBasicMaterial color={locked ? '#c084fc' : '#4ade80'} />
      </mesh>
    </group>
  );
});

/** Hand-crafted Military Pelican Supply Crate (chamfered body + brass latches!). */
export const SupplyCrateModel = React.memo(function SupplyCrateModel({ used }: { used?: boolean }) {
  return (
    <group>
      <mesh geometry={SHARED_GEOM.crateBody} position={[0, 0.42, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={used ? '#334155' : '#475569'} metalness={0.65} roughness={0.34} clearcoat={0.35} envMapIntensity={1.25} />
      </mesh>
      <mesh geometry={SHARED_GEOM.roundedUnit} position={[0, 0.86, 0]} scale={[1.66, 0.12, 1.1]}>
        <meshPhysicalMaterial color="#0f172a" metalness={0.85} roughness={0.26} envMapIntensity={1.35} />
      </mesh>
      {[-0.45, 0.45].map((lx, i) => (
        <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[lx, 0.52, 0.54]} scale={[0.16, 0.34, 0.06]}>
          <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.18} clearcoat={0.6} envMapIntensity={1.6} />
        </mesh>
      ))}
      {[-0.84, 0.84].map((hx, i) => (
        <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[hx, 0.56, 0]} scale={[0.1, 0.12, 0.48]}>
          <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.26} />
        </mesh>
      ))}
      {[-0.45, 0, 0.45].map((rx, i) => (
        <mesh key={i} geometry={SHARED_GEOM.roundedUnit} position={[rx, 0.93, 0]} scale={[0.16, 0.045, 0.92]}>
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.99, 0]}>
        <boxGeometry args={[1.2, 0.06, 0.14]} />
        <meshBasicMaterial color={used ? '#64748b' : '#f59e0b'} />
      </mesh>
    </group>
  );
});

/** Batched outer-district storytelling props (rooftop HVAC units, vents, traffic-signal gantries). */
export const InstancedDistrictDetails = React.memo(function InstancedDistrictDetails({
  hvacs, signals,
}: {
  hvacs: RooftopHvacItem[];
  signals: TrafficSignalItem[];
}) {
  const hvacRef = useRef<THREE.InstancedMesh>(null);
  const fanRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (hvacs.length > 0) {
      hvacs.forEach((h, i) => {
        _dummy.position.set(h.x, h.y + 0.72, h.z); _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(h.w, 1.44, h.d); _dummy.updateMatrix(); hvacRef.current?.setMatrixAt(i, _dummy.matrix);
        _dummy.position.set(h.x, h.y + 1.5, h.z);
        _dummy.scale.set(Math.min(h.w, h.d) * 0.42, 0.25, Math.min(h.w, h.d) * 0.42); _dummy.updateMatrix(); fanRef.current?.setMatrixAt(i, _dummy.matrix);
      });
      if (hvacRef.current) hvacRef.current.instanceMatrix.needsUpdate = true;
      if (fanRef.current) fanRef.current.instanceMatrix.needsUpdate = true;
    }
    if (signals.length > 0) {
      signals.forEach((s, i) => {
        const c = Math.cos(s.rotY); const sn = Math.sin(s.rotY);
        _dummy.position.set(s.x, 3.6, s.z); _dummy.rotation.set(0, s.rotY, 0); _dummy.scale.set(0.32, 7.2, 0.32); _dummy.updateMatrix(); poleRef.current?.setMatrixAt(i, _dummy.matrix);
        _dummy.position.set(s.x + c * 2.4, 6.8, s.z - sn * 2.4); _dummy.scale.set(4.8, 0.28, 0.28); _dummy.updateMatrix(); armRef.current?.setMatrixAt(i, _dummy.matrix);
        _dummy.position.set(s.x + c * 3.8, 6.45, s.z - sn * 3.8); _dummy.scale.set(1.2, 0.42, 0.42); _dummy.updateMatrix(); bulbRef.current?.setMatrixAt(i, _dummy.matrix);
        _col.set(i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#fbbf24' : '#22c55e'); bulbRef.current?.setColorAt(i, _col);
      });
      if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
      if (armRef.current) armRef.current.instanceMatrix.needsUpdate = true;
      if (bulbRef.current) { bulbRef.current.instanceMatrix.needsUpdate = true; if (bulbRef.current.instanceColor) bulbRef.current.instanceColor.needsUpdate = true; }
    }
  }, [hvacs, signals]);

  return (
    <group>
      {hvacs.length > 0 && (
        <>
          <instancedMesh ref={hvacRef} args={[SHARED_GEOM.roundedUnit, undefined, hvacs.length]} frustumCulled={false}>
            <meshStandardMaterial color="#334155" metalness={0.62} roughness={0.48} />
          </instancedMesh>
          <instancedMesh ref={fanRef} args={[SHARED_GEOM.gearCyl, undefined, hvacs.length]} frustumCulled={false}>
            <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.28} />
          </instancedMesh>
        </>
      )}
      {signals.length > 0 && (
        <>
          <instancedMesh ref={poleRef} args={[SHARED_GEOM.roundedUnit, undefined, signals.length]} frustumCulled={false}>
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.32} />
          </instancedMesh>
          <instancedMesh ref={armRef} args={[SHARED_GEOM.roundedUnit, undefined, signals.length]} frustumCulled={false}>
            <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.3} />
          </instancedMesh>
          <instancedMesh ref={bulbRef} args={[SHARED_GEOM.box1, undefined, signals.length]} frustumCulled={false}>
            <meshBasicMaterial />
          </instancedMesh>
        </>
      )}
    </group>
  );
});

/** Hand-crafted Hydraulic Exo-Launch Pad with 4 chrome piston struts & glowing updraft core. */
export const LaunchPadModel = React.memo(function LaunchPadModel({ accent = '#22d3ee' }: { accent?: string }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ringRef.current) ringRef.current.position.y = 0.4 + (Math.sin(clock.getElapsedTime() * 4.5) * 0.5 + 0.5) * 0.35;
  });
  return (
    <group>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <cylinderGeometry args={[1.72, 2.02, 0.28, 16]} />
        <meshPhysicalMaterial color="#1e293b" metalness={0.88} roughness={0.24} clearcoat={0.45} envMapIntensity={1.4} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.48, 0.34, Math.sin(a) * 1.48]}>
            <cylinderGeometry args={[0.14, 0.18, 0.42, 10]} />
            <meshPhysicalMaterial color="#94a3b8" metalness={0.95} roughness={0.18} clearcoat={0.7} envMapIntensity={1.6} />
          </mesh>
        );
      })}
      <mesh ref={ringRef} position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.38, 22]} />
        <meshBasicMaterial color={accent} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.31, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 0.06, 18]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.62} />
      </mesh>
    </group>
  );
});
