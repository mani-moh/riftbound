import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const ASSET_ROOT = `${import.meta.env.BASE_URL}assets/`;
// Portable builds open from file://, where fetch of sibling local files is blocked by the browser.
const ASSETS_ENABLED = import.meta.env.MODE !== 'portable';

/** Optional local Poly Haven HDRI IBL; the game's stylized procedural sky remains unchanged. */
export function KloppenheimEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    if (!ASSETS_ENABLED) return;
    let active = true;
    let target: THREE.WebGLRenderTarget | null = null;
    const previousEnvironment = scene.environment;
    const loader = new RGBELoader();
    loader.load(
      `${ASSET_ROOT}hdri/kloppenheim_06-1k.hdr`,
      (hdr) => {
        if (!active) { hdr.dispose(); return; }
        try {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const generator = new THREE.PMREMGenerator(gl);
          try { target = generator.fromEquirectangular(hdr); }
          finally { generator.dispose(); hdr.dispose(); }
          scene.environment = target.texture;
          scene.userData.cc0Environment = target.texture;
        } catch (error) {
          hdr.dispose();
          console.warn('[Riftbound] Optional CC0 HDRI could not be prepared; keeping procedural lighting.', error);
        }
      },
      undefined,
      (error) => console.warn('[Riftbound] Optional CC0 HDRI unavailable; keeping procedural lighting.', error),
    );
    return () => {
      active = false;
      if (target) {
        delete scene.userData.cc0Environment;
        if (scene.environment === target.texture) scene.environment = previousEnvironment;
        target.dispose();
      }
    };
  }, [gl, scene]);
  return null;
}

function disposeScene(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => texture.dispose());
}

/** Loads a local CC0 GLB and fits it to a known world-space height. Failure leaves the sculpted fallback visible. */
export function OptionalCc0Model({
  asset,
  height = 2,
  position,
  rotationY = 0,
}: {
  asset: string;
  height?: number;
  position: [number, number, number];
  rotationY?: number;
}) {
  const [model, setModel] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    if (!ASSETS_ENABLED) return;
    let active = true;
    let loaded: THREE.Object3D | null = null;
    const draco = new DRACOLoader().setDecoderPath(`${ASSET_ROOT}draco/`);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    loader.load(
      `${ASSET_ROOT}models/${asset}.glb`,
      (gltf) => {
        if (!active) { disposeScene(gltf.scene); draco.dispose(); return; }
        const bounds = new THREE.Box3().setFromObject(gltf.scene);
        const size = bounds.getSize(new THREE.Vector3());
        if (!Number.isFinite(size.y) || size.y <= 0) {
          disposeScene(gltf.scene);
          console.warn(`[Riftbound] Optional CC0 model ${asset} has invalid bounds; retaining procedural fallback.`);
          draco.dispose();
          return;
        }
        const scale = height / size.y;
        gltf.scene.scale.setScalar(scale);
        gltf.scene.position.set(-((bounds.min.x + bounds.max.x) * 0.5) * scale, -bounds.min.y * scale, -((bounds.min.z + bounds.max.z) * 0.5) * scale);
        loaded = gltf.scene;
        setModel(gltf.scene);
        draco.dispose();
      },
      undefined,
      (error) => {
        if (active) console.warn(`[Riftbound] Optional CC0 model ${asset} unavailable; retaining procedural fallback.`, error);
        draco.dispose();
      },
    );
    return () => {
      active = false;
      if (loaded) disposeScene(loaded);
      draco.dispose();
    };
  }, [asset, height]);

  return model ? <primitive object={model} position={position} rotation={[0, rotationY, 0]} /> : null;
}
