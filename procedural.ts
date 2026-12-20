import * as THREE from 'three';
import type { BiomeDef } from './types';

/** Deterministic seeded RNG (Mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2D smooth value noise for deterministic terrain & texture variation. */
export function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function smoothNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const aa = hash2(xi, yi, seed);
  const ba = hash2(xi + 1, yi, seed);
  const ab = hash2(xi, yi + 1, seed);
  const bb = hash2(xi + 1, yi + 1, seed);
  return aa + (ba - aa) * u + (ab - aa) * v + (aa - ba - ab + bb) * u * v;
}

export function fbm2(x: number, y: number, seed: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise2(x * freq, y * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value / norm;
}

/**
 * Fast tileable 3x3 Sobel height-canvas → tangent-space normalMap CanvasTexture generator!
 * Gives every seam, rivet, bevel, groove, and grain crisp directional specular catchlights.
 */
export function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength = 2.6,
  repeat = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d');

  if (hCtx && oCtx) {
    const src = hCtx.getImageData(0, 0, w, h).data;
    const dstImg = oCtx.createImageData(w, h);
    const dst = dstImg.data;
    const sample = (x: number, y: number): number => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dZ = 1.0;
        const invLen = 1.0 / Math.hypot(dX, dY, dZ);

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    oCtx.putImageData(dstImg, 0, 0);
  }

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp lightweight procedural Studio + Sky IBL Environment Map via PMREMGenerator.
 * Assigned to `scene.environment` once per biome — zero external HDR download needed!
 */
export function createProceduralEnvironmentMap(
  renderer: THREE.WebGLRenderer,
  biome: BiomeDef,
  bloodMoon = false,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyCol = new THREE.Color(bloodMoon ? '#4a0d1a' : biome.skyColor);
  const horizonCol = new THREE.Color(bloodMoon ? '#9a2335' : biome.fogColor);
  const sunCol = new THREE.Color(bloodMoon ? '#ff8090' : biome.sunColor);
  const groundCol = new THREE.Color(biome.hemiGroundColor).multiplyScalar(0.85);
  const accentCol = new THREE.Color(biome.accentColor);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Smooth gradient sky sphere
  const sphereGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: skyCol },
      uMid: { value: horizonCol },
      uBot: { value: groundCol },
      uAccent: { value: accentCol },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      uniform vec3 uAccent;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 col = y >= 0.0
          ? mix(uMid * 1.15, uTop * 1.05, pow(y, 0.55))
          : mix(uMid * 0.9, uBot * 0.95, pow(-y, 0.5));
        // Subtle crisp metallic horizon reflection strip for sharp gunmetal silhouettes
        float band = exp(-abs(y - 0.03) * 16.0);
        col += mix(vec3(0.85, 0.92, 1.0), uAccent, 0.35) * band * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  geos.push(sphereGeo);
  mats.push(skyMat);
  envScene.add(new THREE.Mesh(sphereGeo, skyMat));

  // Studio softbox overhead panel (gives crisp clearcoat top sheen on receivers & visors!)
  const panelGeo = new THREE.PlaneGeometry(14, 6);
  const overheadMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff').lerp(sunCol, 0.25).multiplyScalar(2.6),
    side: THREE.DoubleSide,
  });
  const overhead = new THREE.Mesh(panelGeo, overheadMat);
  overhead.position.set(0, 12, -2);
  overhead.rotation.x = Math.PI * 0.5;
  envScene.add(overhead);

  // Warm key softbox disc (front-right highlight)
  const keyGeo = new THREE.CircleGeometry(4.2, 16);
  const keyMat = new THREE.MeshBasicMaterial({
    color: sunCol.clone().multiplyScalar(3.4),
    side: THREE.DoubleSide,
  });
  const key = new THREE.Mesh(keyGeo, keyMat);
  key.position.set(11, 7.5, -10);
  key.lookAt(0, 0, 0);
  envScene.add(key);

  // Cool rim strip (rear-left edge highlight so dark gunmetal separates cleanly!)
  const rimGeo = new THREE.PlaneGeometry(18, 3.2);
  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#b8e6ff').lerp(accentCol, 0.45).multiplyScalar(2.1),
    side: THREE.DoubleSide,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(-12, 4.5, 8);
  rim.lookAt(0, 0, 0);
  envScene.add(rim);

  // Warm-neutral opposite bounce card
  const bounceGeo = new THREE.PlaneGeometry(14, 3.5);
  const bounceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#dbeafe').lerp(horizonCol, 0.4).multiplyScalar(1.35),
    side: THREE.DoubleSide,
  });
  const bounce = new THREE.Mesh(bounceGeo, bounceMat);
  bounce.position.set(10, 1.5, 11);
  bounce.lookAt(0, 0, 0);
  envScene.add(bounce);

  geos.push(panelGeo, keyGeo, rimGeo, bounceGeo);
  mats.push(overheadMat, keyMat, rimMat, bounceMat);

  const rt = pmrem.fromScene(envScene, 0.038);
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  pmrem.dispose();
  return rt.texture;
}

export interface FullPBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeLinearTex(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function finalizeColorTex(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * Paired brushed gunmetal PBR set (albedo + Sobel normalMap + roughnessMap + metalnessMap).
 * Worn edges glint brightly, seams drop into real normal-mapped grooves, inner flats read satin.
 */
export function createBrushedGunmetalPBR(baseHex = '#cbd5e1'): FullPBRSet {
  const s = 512;
  const cMap = document.createElement('canvas');
  const cHeight = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cMetal = document.createElement('canvas');
  cMap.width = cHeight.width = cRough.width = cMetal.width = s;
  cMap.height = cHeight.height = cRough.height = cMetal.height = s;

  const ctx = cMap.getContext('2d');
  const htx = cHeight.getContext('2d');
  const rtx = cRough.getContext('2d');
  const mtx = cMetal.getContext('2d');

  if (ctx && htx && rtx && mtx) {
    const rng = mulberry32(baseHex.charCodeAt(1) * 193 + 42);
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, s, s);
    htx.fillStyle = '#808080'; htx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#4c4c4c'; rtx.fillRect(0, 0, s, s); // ~0.30 satin roughness
    mtx.fillStyle = '#dedede'; mtx.fillRect(0, 0, s, s); // ~0.87 metallic

    // Anisotropic horizontal brushed grain
    for (let y = 0; y < s; y += 1) {
      const n = rng();
      const a = 0.03 + n * 0.07;
      ctx.fillStyle = n > 0.5 ? `rgba(255,255,255,${a})` : `rgba(8,14,26,${a})`;
      ctx.fillRect(0, y, s, 1);
      const hv = Math.round(118 + n * 24);
      htx.fillStyle = `rgb(${hv},${hv},${hv})`;
      htx.fillRect(0, y, s, 1);
      const rv = Math.round(62 + (1 - n) * 34);
      rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rtx.fillRect(0, y, s, 1);
    }

    // Crisp recessed machining panels & bright worn chamfer edge highlights
    ctx.strokeStyle = 'rgba(8,14,24,0.58)'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, s - 28, s - 28);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.strokeRect(19, 19, s - 38, s - 38);
    htx.strokeStyle = '#181818'; htx.lineWidth = 6; htx.strokeRect(14, 14, s - 28, s - 28);
    rtx.strokeStyle = '#242424'; rtx.lineWidth = 4; rtx.strokeRect(19, 19, s - 38, s - 38); // shiny edge wear
    rtx.strokeStyle = '#a8a8a8'; rtx.lineWidth = 4; rtx.strokeRect(14, 14, s - 28, s - 28); // matte grime in seam
    mtx.strokeStyle = '#555555'; mtx.lineWidth = 4; mtx.strokeRect(14, 14, s - 28, s - 28);

    // Subtle micro-scratches (lower roughness so light catches them!)
    for (let i = 0; i < 64; i++) {
      const sx = rng() * s; const sy = rng() * s;
      const ex = sx + (rng() - 0.5) * 56; const ey = sy + (rng() - 0.5) * 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      rtx.strokeStyle = '#222222'; rtx.lineWidth = 1.2;
      rtx.beginPath(); rtx.moveTo(sx, sy); rtx.lineTo(ex, ey); rtx.stroke();
      htx.strokeStyle = '#585858'; htx.lineWidth = 1;
      htx.beginPath(); htx.moveTo(sx, sy); htx.lineTo(ex, ey); htx.stroke();
    }

    // Milled cooling louvers
    for (let vx = 72; vx < s - 72; vx += 36) {
      ctx.fillStyle = 'rgba(6,12,22,0.72)'; ctx.fillRect(vx, s * 0.24, 14, 48);
      htx.fillStyle = '#121212'; htx.fillRect(vx, s * 0.24, 14, 48);
      rtx.fillStyle = '#cfcfcf'; rtx.fillRect(vx, s * 0.24, 14, 48);
      mtx.fillStyle = '#404040'; mtx.fillRect(vx, s * 0.24, 14, 48);
    }

    // Flush hex fasteners / rivets
    for (const [rx, ry] of [[34, 34], [s - 34, 34], [34, s - 34], [s - 34, s - 34], [s * 0.5, 34], [s * 0.5, s - 34]]) {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(rx - 1.5, ry - 1.5, 3.2, 0, Math.PI * 2); ctx.fill();
      htx.fillStyle = '#222222'; htx.beginPath(); htx.arc(rx, ry, 8, 0, Math.PI * 2); htx.fill();
      htx.fillStyle = '#e6e6e6'; htx.beginPath(); htx.arc(rx, ry, 4.5, 0, Math.PI * 2); htx.fill();
      rtx.fillStyle = '#2e2e2e'; rtx.beginPath(); rtx.arc(rx, ry, 5, 0, Math.PI * 2); rtx.fill();
    }
  }

  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cHeight);
  const normalMap = heightCanvasToNormalMap(cHeight, 3.1);
  const roughnessMap = finalizeLinearTex(cRough);
  const metalnessMap = finalizeLinearTex(cMetal);
  return {
    map, normalMap, roughnessMap, metalnessMap, bumpMap,
    dispose: () => { map.dispose(); normalMap.dispose(); roughnessMap.dispose(); metalnessMap.dispose(); bumpMap.dispose(); },
  };
}

/** Tactile diamond-checkered polymer grip PBR set (matte rubber roughness + crisp normal relief!). */
export function createGripCheckeringPBR(baseHex = '#141a24'): FullPBRSet {
  const s = 256;
  const cMap = document.createElement('canvas');
  const cHeight = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cMetal = document.createElement('canvas');
  cMap.width = cHeight.width = cRough.width = cMetal.width = s;
  cMap.height = cHeight.height = cRough.height = cMetal.height = s;
  const ctx = cMap.getContext('2d');
  const htx = cHeight.getContext('2d');
  const rtx = cRough.getContext('2d');
  const mtx = cMetal.getContext('2d');

  if (ctx && htx && rtx && mtx) {
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, s, s);
    htx.fillStyle = '#c8c8c8'; htx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#cfcfcf'; rtx.fillRect(0, 0, s, s); // 0.81 matte polymer
    mtx.fillStyle = '#181818'; mtx.fillRect(0, 0, s, s); // non-metallic

    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3;
    htx.strokeStyle = '#1c1c1c'; htx.lineWidth = 4;
    rtx.strokeStyle = '#e8e8e8'; rtx.lineWidth = 3;
    for (let i = -s; i < s * 2; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + s, 0); ctx.lineTo(i, s); ctx.stroke();
      htx.beginPath(); htx.moveTo(i, 0); htx.lineTo(i + s, s); htx.stroke();
      htx.beginPath(); htx.moveTo(i + s, 0); htx.lineTo(i, s); htx.stroke();
      rtx.beginPath(); rtx.moveTo(i, 0); rtx.lineTo(i + s, s); rtx.stroke();
      rtx.beginPath(); rtx.moveTo(i + s, 0); rtx.lineTo(i, s); rtx.stroke();
    }
  }

  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cHeight);
  const normalMap = heightCanvasToNormalMap(cHeight, 3.6);
  const roughnessMap = finalizeLinearTex(cRough);
  const metalnessMap = finalizeLinearTex(cMetal);
  return {
    map, normalMap, roughnessMap, metalnessMap, bumpMap,
    dispose: () => { map.dispose(); normalMap.dispose(); roughnessMap.dispose(); metalnessMap.dispose(); bumpMap.dispose(); },
  };
}

export interface GroundPBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  dispose: () => void;
}

/** High-detail 512x512 procedural PBR ground texture set (albedo + normalMap + roughnessMap + bump + optional emissive). */
export function createBiomeGroundPBR(biome: BiomeDef): GroundPBRSet {
  const size = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');

  let cEm: HTMLCanvasElement | undefined;
  let etx: CanvasRenderingContext2D | null = null;
  if (biome.style === 'cyber' || biome.style === 'volcanic' || biome.style === 'alien' || biome.style === 'zerorift') {
    cEm = document.createElement('canvas');
    cEm.width = cEm.height = size;
    etx = cEm.getContext('2d');
    if (etx) { etx.fillStyle = '#000000'; etx.fillRect(0, 0, size, size); }
  }

  if (ctx && btx && rtx) {
    const rng = mulberry32(biome.index * 1999 + 137);
    const accent = new THREE.Color(biome.groundAccent);
    const base = new THREE.Color(biome.groundColor);
    const accHex = `#${accent.getHexString()}`;

    ctx.fillStyle = biome.groundColor;
    ctx.fillRect(0, 0, size, size);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, size, size);
    const baseRough = biome.style === 'arctic' || biome.style === 'cyber' ? '#585858' : '#c8c8c8';
    rtx.fillStyle = baseRough;
    rtx.fillRect(0, 0, size, size);

    if (biome.style === 'city' || biome.style === 'cyber' || biome.style === 'clockwork') {
      const cells = 4;
      const cell = size / cells;
      for (let gx = 0; gx < cells; gx++) {
        for (let gy = 0; gy < cells; gy++) {
          const shade = 0.9 + rng() * 0.2;
          ctx.fillStyle = `rgb(${Math.min(255, Math.round(base.r * 255 * shade))},${Math.min(255, Math.round(base.g * 255 * shade))},${Math.min(255, Math.round(base.b * 255 * shade))})`;
          ctx.fillRect(gx * cell + 3, gy * cell + 3, cell - 6, cell - 6);
          const bVal = Math.round(115 + rng() * 45);
          btx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          btx.fillRect(gx * cell + 4, gy * cell + 4, cell - 8, cell - 8);
          const rv = biome.style === 'cyber' ? Math.round(52 + rng() * 55) : Math.round(135 + rng() * 75);
          rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
          rtx.fillRect(gx * cell + 4, gy * cell + 4, cell - 8, cell - 8);
          if (biome.style === 'clockwork') {
            ctx.fillStyle = '#fbbf24'; btx.fillStyle = '#f0f0f0'; rtx.fillStyle = '#404040';
            for (const ox of [10, cell - 10]) {
              for (const oy of [10, cell - 10]) {
                ctx.beginPath(); ctx.arc(gx * cell + ox, gy * cell + oy, 3, 0, Math.PI * 2); ctx.fill();
                btx.beginPath(); btx.arc(gx * cell + ox, gy * cell + oy, 3, 0, Math.PI * 2); btx.fill();
                rtx.beginPath(); rtx.arc(gx * cell + ox, gy * cell + oy, 3, 0, Math.PI * 2); rtx.fill();
              }
            }
          }
        }
      }
      ctx.strokeStyle = biome.style === 'cyber' ? biome.accentColor : 'rgba(10,16,26,0.65)';
      ctx.lineWidth = biome.style === 'cyber' ? 2.5 : 4;
      ctx.globalAlpha = biome.style === 'cyber' ? 0.45 : 0.7;
      btx.strokeStyle = '#181818'; btx.lineWidth = 5;
      rtx.strokeStyle = '#e0e0e0'; rtx.lineWidth = 5;
      for (let i = 0; i <= cells; i++) {
        ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell); ctx.stroke();
        btx.beginPath(); btx.moveTo(i * cell, 0); btx.lineTo(i * cell, size); btx.stroke();
        btx.beginPath(); btx.moveTo(0, i * cell); btx.lineTo(size, i * cell); btx.stroke();
        rtx.beginPath(); rtx.moveTo(i * cell, 0); rtx.lineTo(i * cell, size); rtx.stroke();
        rtx.beginPath(); rtx.moveTo(0, i * cell); rtx.lineTo(size, i * cell); rtx.stroke();
      }
      ctx.globalAlpha = 1;

      if (etx && biome.style === 'cyber') {
        etx.strokeStyle = biome.accentColor; etx.lineWidth = 2; etx.globalAlpha = 0.55;
        for (let i = 0; i <= cells; i++) {
          etx.beginPath(); etx.moveTo(i * cell, 0); etx.lineTo(i * cell, size); etx.stroke();
          etx.beginPath(); etx.moveTo(0, i * cell); etx.lineTo(size, i * cell); etx.stroke();
        }
        etx.fillStyle = biome.hazardColor;
        for (let i = 0; i < 20; i++) {
          etx.fillRect(Math.floor(rng() * 16) * 32 + 12, Math.floor(rng() * 16) * 32 + 12, 8, 2);
        }
        etx.globalAlpha = 1;
      }

      for (let i = 0; i < 1800; i++) {
        const px = rng() * size; const py = rng() * size; const s = 1 + rng() * 3.5;
        ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,0.045)` : `rgba(0,0,0,0.08)`;
        ctx.fillRect(px, py, s, s);
        btx.fillStyle = rng() > 0.5 ? '#969696' : '#686868'; btx.fillRect(px, py, s, s);
        if (rng() > 0.85) { rtx.fillStyle = '#525252'; rtx.fillRect(px, py, s * 2, s * 2); }
      }
    } else if (biome.style === 'desert' || biome.style === 'badlands' || biome.style === 'ocean') {
      for (let y = 0; y < size; y += 3) {
        const wave = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
        ctx.fillStyle = wave > 0.5 ? `rgba(255,242,210,${0.05 + wave * 0.08})` : `rgba(45,28,12,${0.05 + (1 - wave) * 0.09})`;
        ctx.fillRect(0, y, size, 3);
        const bv = Math.round(95 + wave * 75);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(0, y, size, 3);
      }
      for (let i = 0; i < 2000; i++) {
        const px = rng() * size; const py = rng() * size; const s = 1 + rng() * 3;
        ctx.fillStyle = rng() > 0.45 ? accHex : 'rgba(30,18,8,0.22)';
        ctx.globalAlpha = 0.25 + rng() * 0.25; ctx.fillRect(px, py, s, s);
        btx.fillStyle = rng() > 0.5 ? '#d0d0d0' : '#404040'; btx.fillRect(px, py, s, s);
      }
      ctx.globalAlpha = 1;
    } else if (biome.style === 'volcanic') {
      for (let i = 0; i < 1600; i++) {
        const px = rng() * size; const py = rng() * size; const s = 3 + rng() * 14;
        const v = Math.round(28 + rng() * 32);
        ctx.fillStyle = `rgb(${v + 8},${v},${v})`; ctx.fillRect(px, py, s, s);
        btx.fillStyle = rng() > 0.5 ? '#9e9e9e' : '#505050'; btx.fillRect(px, py, s, s);
      }
      for (let i = 0; i < 22; i++) {
        ctx.strokeStyle = i % 3 === 0 ? '#fbbf24' : '#ea580c'; ctx.lineWidth = i % 3 === 0 ? 2 : 3.5;
        btx.strokeStyle = '#101010'; btx.lineWidth = 6;
        if (etx) { etx.strokeStyle = i % 3 === 0 ? '#fbbf24' : '#f97316'; etx.lineWidth = i % 3 === 0 ? 2 : 3; }
        let x = rng() * size; let y = rng() * size;
        ctx.beginPath(); btx.beginPath(); etx?.beginPath();
        ctx.moveTo(x, y); btx.moveTo(x, y); etx?.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += (rng() - 0.5) * 76; y += (rng() - 0.5) * 76;
          ctx.lineTo(x, y); btx.lineTo(x, y); etx?.lineTo(x, y);
        }
        ctx.stroke(); btx.stroke(); etx?.stroke();
      }
    } else if (biome.style === 'alien' || biome.style === 'zerorift') {
      const r = 36; const dx = r * 1.5; const dy = r * Math.sqrt(3);
      for (let row = -1; row < size / dy + 2; row++) {
        for (let col = -1; col < size / dx + 2; col++) {
          const cx = col * dx; const cy = row * dy + (col % 2 ? dy / 2 : 0);
          ctx.beginPath(); btx.beginPath(); rtx.beginPath(); etx?.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k;
            const px = cx + Math.cos(ang) * (r - 2); const py = cy + Math.sin(ang) * (r - 2);
            if (k === 0) { ctx.moveTo(px, py); btx.moveTo(px, py); rtx.moveTo(px, py); etx?.moveTo(px, py); }
            else { ctx.lineTo(px, py); btx.lineTo(px, py); rtx.lineTo(px, py); etx?.lineTo(px, py); }
          }
          ctx.closePath(); btx.closePath(); rtx.closePath(); etx?.closePath();
          const s = 0.8 + rng() * 0.35;
          ctx.fillStyle = `rgb(${Math.round(base.r * 255 * s)},${Math.round(base.g * 255 * s)},${Math.round(base.b * 255 * s)})`;
          ctx.fill(); ctx.strokeStyle = biome.accentColor; ctx.globalAlpha = 0.4; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
          const bv = Math.round(105 + rng() * 65); btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fill();
          btx.strokeStyle = '#181818'; btx.lineWidth = 3; btx.stroke();
          const rv = Math.round(52 + rng() * 88); rtx.fillStyle = `rgb(${rv},${rv},${rv})`; rtx.fill();
          if (etx && rng() > 0.72) { etx.strokeStyle = rng() > 0.5 ? biome.accentColor : biome.hazardColor; etx.lineWidth = 2; etx.stroke(); }
        }
      }
    } else {
      for (let i = 0; i < 2400; i++) {
        const px = rng() * size; const py = rng() * size; const w = 4 + rng() * 14; const h = 4 + rng() * 14;
        const useAcc = rng() < 0.36; const s = 0.72 + rng() * 0.52;
        ctx.fillStyle = useAcc
          ? `rgba(${Math.round(accent.r * 255)},${Math.round(accent.g * 255)},${Math.round(accent.b * 255)},0.28)`
          : `rgba(${Math.round(base.r * 255 * s)},${Math.round(base.g * 255 * s)},${Math.round(base.b * 255 * s)},0.45)`;
        ctx.fillRect(px, py, w, h);
        const bv = Math.round(80 + rng() * 100); btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(px, py, w * 0.7, h * 0.7);
      }
    }
  }

  const map = finalizeColorTex(cMap, 120);
  const bumpMap = finalizeLinearTex(cBump, 120);
  const normalMap = heightCanvasToNormalMap(cBump, 2.2, 120);
  const roughnessMap = finalizeLinearTex(cRough, 120);
  const emissiveMap = cEm ? finalizeColorTex(cEm, 120) : undefined;

  return {
    map, bumpMap, normalMap, roughnessMap, emissiveMap,
    dispose: () => {
      map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); emissiveMap?.dispose();
    },
  };
}

export interface FacadePBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** High-detail 512x512 multi-story architectural facade (glossy windows vs matte concrete cladding!). */
export function createFacadePBR(biome: BiomeDef): FacadePBRSet {
  const w = 512; const h = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cEm = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = cEm.width = w;
  cMap.height = cBump.height = cRough.height = cEm.height = h;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  const etx = cEm.getContext('2d');

  if (ctx && btx && rtx && etx) {
    const rng = mulberry32(biome.index * 547 + 91);
    ctx.fillStyle = biome.buildingColor; ctx.fillRect(0, 0, w, h);
    btx.fillStyle = '#909090'; btx.fillRect(0, 0, w, h);
    rtx.fillStyle = '#c8c8c8'; rtx.fillRect(0, 0, w, h); // matte concrete cladding
    etx.fillStyle = '#000000'; etx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2400; i++) {
      const px = rng() * w; const py = rng() * h; const s = 2 + rng() * 8;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(px, py, s, s * 0.6);
      const bv = Math.round(115 + rng() * 50);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(px, py, s, s * 0.6);
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.09)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

    const rows = 12; const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.fillStyle = 'rgba(0,0,0,0.36)'; ctx.fillRect(0, y, w, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(0, y + 6, w, 3);
      btx.fillStyle = '#ececec'; btx.fillRect(0, y, w, 8);
      if (r === 4 || r === 9) {
        for (let ly = y + 10; ly < y + rh - 6; ly += 4) {
          ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(10, ly, w - 20, 2);
          btx.fillStyle = '#383838'; btx.fillRect(10, ly, w - 20, 2);
        }
        continue;
      }

      const cols = biome.style === 'desert' || biome.style === 'volcanic' ? 5 : 8;
      const cw = w / cols; const litBand = rng() > 0.65;
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 8; const wy = y + 12; const ww = cw - 16; const wh = rh - 18;
        ctx.fillStyle = '#0a101b'; ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        btx.fillStyle = '#252525'; btx.fillRect(wx, wy, ww, wh);
        // Glossy glass reflection inside window bays!
        rtx.fillStyle = '#141414'; rtx.fillRect(wx, wy, ww, wh);

        const gg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        gg.addColorStop(0, 'rgba(130,190,240,0.28)'); gg.addColorStop(1, 'rgba(12,20,34,0.88)');
        ctx.fillStyle = gg; ctx.fillRect(wx, wy, ww, wh);

        const lit = litBand ? rng() > 0.22 : rng() > 0.56;
        if (lit) {
          const isAccent = rng() > 0.48;
          const col = isAccent ? biome.accentColor : biome.style === 'city' ? '#fef08a' : biome.hazardColor;
          ctx.fillStyle = col; ctx.globalAlpha = isAccent ? 0.68 : 0.78;
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
          ctx.fillStyle = 'rgba(10,16,28,0.45)';
          ctx.fillRect(wx + 2, wy + wh * 0.62, ww - 4, wh * 0.36);
          ctx.globalAlpha = 1;
          etx.fillStyle = col; etx.globalAlpha = isAccent ? 0.74 : 0.48;
          etx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.62); etx.globalAlpha = 1;
        }
        ctx.fillStyle = '#0f172a'; ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
        rtx.fillStyle = '#888888'; rtx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, 0, 12, h); ctx.fillRect(w - 12, 0, 12, h);
    btx.fillStyle = '#f2f2f2'; btx.fillRect(0, 0, 12, h); btx.fillRect(w - 12, 0, 12, h);

    if (biome.style === 'cyber' || biome.style === 'city' || biome.style === 'clockwork' || biome.style === 'alien') {
      const sy = Math.round(h * 0.16);
      ctx.fillStyle = biome.accentColor; ctx.fillRect(0, sy, w, 7);
      etx.fillStyle = biome.accentColor; etx.fillRect(0, sy, w, 7);
      ctx.fillStyle = biome.hazardColor; etx.fillStyle = biome.hazardColor;
      for (let hx = 16; hx < w - 16; hx += 36) { ctx.fillRect(hx, h - 18, 18, 8); etx.fillRect(hx, h - 18, 18, 8); }
    }
  }

  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.8);
  const roughnessMap = finalizeLinearTex(cRough);
  const emissiveMap = finalizeColorTex(cEm);
  return {
    map, bumpMap, normalMap, roughnessMap, emissiveMap,
    dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); emissiveMap.dispose(); },
  };
}

/** Corrugated industrial shipping container albedo + normal + roughness texture. */
export function createCargoContainerTexture(baseHex: string, stripeHex: string): {
  map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void;
} {
  const s = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = s;
  cMap.height = cBump.height = cRough.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  if (ctx && btx && rtx) {
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, s, s);
    btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#8c8c8c'; rtx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 12, 4, s - 24);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 4, 12, 4, s - 24);
      btx.fillStyle = '#383838'; btx.fillRect(x, 12, 5, s - 24);
      btx.fillStyle = '#dcdcdc'; btx.fillRect(x + 5, 12, 5, s - 24);
      rtx.fillStyle = '#a8a8a8'; rtx.fillRect(x, 12, 5, s - 24);
      rtx.fillStyle = '#606060'; rtx.fillRect(x + 5, 12, 5, s - 24);
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.lineWidth = 14; ctx.strokeRect(0, 0, s, s);
    rtx.strokeStyle = '#3c3c3c'; rtx.lineWidth = 10; rtx.strokeRect(4, 4, s - 8, s - 8); // chipped worn steel corners
    ctx.fillStyle = stripeHex; ctx.fillRect(18, s * 0.44, 68, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(18, s * 0.56, 42, 6);
  }
  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.8);
  const roughnessMap = finalizeLinearTex(cRough);
  return { map, bumpMap, normalMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/** Weathered sci-fi transit highway texture with dashed center stripe, glowing shoulders & tire-wear roughness. */
export function createRoadTexture(accentHex: string): {
  map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void;
} {
  const w = 256; const h = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = w;
  cMap.height = cBump.height = cRough.height = h;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  if (ctx && btx && rtx) {
    ctx.fillStyle = '#1f2630'; ctx.fillRect(0, 0, w, h);
    btx.fillStyle = '#7c7c7c'; btx.fillRect(0, 0, w, h);
    rtx.fillStyle = '#d4d4d4'; rtx.fillRect(0, 0, w, h);
    const rng = mulberry32(8088);
    // Smooth rubber tire tracks catch subtle specular reflection!
    ctx.fillStyle = 'rgba(10,14,20,0.34)';
    ctx.fillRect(w * 0.2, 0, w * 0.14, h); ctx.fillRect(w * 0.66, 0, w * 0.14, h);
    rtx.fillStyle = '#808080';
    rtx.fillRect(w * 0.2, 0, w * 0.14, h); rtx.fillRect(w * 0.66, 0, w * 0.14, h);
    for (let i = 0; i < 2200; i++) {
      const px = rng() * w; const py = rng() * h;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)'; ctx.fillRect(px, py, 2, 2);
      btx.fillStyle = rng() > 0.5 ? '#9e9e9e' : '#565656'; btx.fillRect(px, py, 2, 2);
    }
    ctx.fillStyle = accentHex; ctx.fillRect(10, 0, 8, h); ctx.fillRect(w - 18, 0, 8, h);
    ctx.fillStyle = '#fde68a';
    for (let y = 16; y < h; y += 72) ctx.fillRect(w * 0.5 - 5, y, 10, 38);
  }
  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.0);
  const roughnessMap = finalizeLinearTex(cRough);
  return { map, bumpMap, normalMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/**
 * 256x256 paired sci-fi carbon hex-weave armor texture set (albedo + Sobel normalMap + roughnessMap + metalnessMap).
 * Glossy hex plates sit over matte recessed carbon seams for razor-sharp rim definition!
 */
export function createHexArmorTexture(baseHex = '#1e293b'): FullPBRSet {
  const s = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cMetal = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = cMetal.width = s;
  cMap.height = cBump.height = cRough.height = cMetal.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  const mtx = cMetal.getContext('2d');
  if (ctx && btx && rtx && mtx) {
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, s, s);
    btx.fillStyle = '#404040'; btx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#c4c4c4'; rtx.fillRect(0, 0, s, s); // matte seams
    mtx.fillStyle = '#383838'; mtx.fillRect(0, 0, s, s);
    const r = 12; const dx = r * 1.5; const dy = r * Math.sqrt(3);
    for (let row = -1; row < s / dy + 2; row++) {
      for (let col = -1; col < s / dx + 2; col++) {
        const cx = col * dx; const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
        ctx.beginPath(); btx.beginPath(); rtx.beginPath(); mtx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = cx + Math.cos(a) * (r - 1.2); const py = cy + Math.sin(a) * (r - 1.2);
          if (k === 0) { ctx.moveTo(px, py); btx.moveTo(px, py); rtx.moveTo(px, py); mtx.moveTo(px, py); }
          else { ctx.lineTo(px, py); btx.lineTo(px, py); rtx.lineTo(px, py); mtx.lineTo(px, py); }
        }
        ctx.closePath(); btx.closePath(); rtx.closePath(); mtx.closePath();
        const alt = (row + col) % 2 === 0;
        ctx.fillStyle = alt ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 1.5; ctx.stroke();
        btx.fillStyle = alt ? '#c2c2c2' : '#9c9c9c'; btx.fill();
        btx.strokeStyle = '#181818'; btx.lineWidth = 2; btx.stroke();
        rtx.fillStyle = alt ? '#424242' : '#646464'; rtx.fill(); // glossy bevel facets
        mtx.fillStyle = alt ? '#dedede' : '#b8b8b8'; mtx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, i * 44); ctx.lineTo(s, i * 44); ctx.stroke(); }
  }
  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.9);
  const roughnessMap = finalizeLinearTex(cRough);
  const metalnessMap = finalizeLinearTex(cMetal);
  return {
    map, bumpMap, normalMap, roughnessMap, metalnessMap,
    dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); metalnessMap.dispose(); },
  };
}

/** 256x256 weathered poured concrete + diagonal hazard stripe texture with normalMap & roughnessMap. */
export function createConcreteBarrierTexture(): {
  map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void;
} {
  const s = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = s;
  cMap.height = cBump.height = cRough.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  if (ctx && btx && rtx) {
    ctx.fillStyle = '#6c7a8d'; ctx.fillRect(0, 0, s, s);
    btx.fillStyle = '#888888'; btx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#e0e0e0'; rtx.fillRect(0, 0, s, s);
    const rng = mulberry32(4141);
    for (let i = 0; i < 1600; i++) {
      const px = rng() * s; const py = rng() * s; const sz = 1 + rng() * 4;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)'; ctx.fillRect(px, py, sz, sz);
      const bv = Math.round(95 + rng() * 75); btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(px, py, sz, sz);
    }
    const grime = ctx.createLinearGradient(0, s * 0.55, 0, s);
    grime.addColorStop(0, 'rgba(15,23,42,0)'); grime.addColorStop(1, 'rgba(15,23,42,0.52)');
    ctx.fillStyle = grime; ctx.fillRect(0, s * 0.55, s, s * 0.45);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 12, s, 44); ctx.clip();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 12, s, 44);
    rtx.fillStyle = '#808080'; rtx.fillRect(0, 12, s, 44); // semi-gloss hazard paint
    ctx.fillStyle = '#111827';
    for (let x = -48; x < s + 48; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x + 22, 12); ctx.lineTo(x - 10, 56); ctx.lineTo(x - 32, 56); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(15,23,42,0.45)'; ctx.fillRect(0, s - 16, s, 4);
    btx.fillStyle = '#303030'; btx.fillRect(0, s - 16, s, 5);
  }
  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.4);
  const roughnessMap = finalizeLinearTex(cRough);
  return { map, bumpMap, normalMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/** 512x512 brushed aerospace hull plating with panel seams, normalMap, roughnessMap & conduits for Home Citadel. */
export function createCitadelDeckTexture(accentHex = '#38bdf8'): {
  map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture; dispose: () => void;
} {
  const s = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cEm = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = cEm.width = s;
  cMap.height = cBump.height = cRough.height = cEm.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  const etx = cEm.getContext('2d');
  if (ctx && btx && rtx && etx) {
    ctx.fillStyle = '#253347'; ctx.fillRect(0, 0, s, s);
    btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#585858'; rtx.fillRect(0, 0, s, s);
    etx.fillStyle = '#000000'; etx.fillRect(0, 0, s, s);
    const rng = mulberry32(9901); const step = 128;
    for (let gx = 0; gx < 4; gx++) {
      for (let gy = 0; gy < 4; gy++) {
        const px = gx * step; const py = gy * step;
        const v = 34 + Math.round(rng() * 14);
        ctx.fillStyle = `rgb(${v},${v + 12},${v + 28})`; ctx.fillRect(px + 3, py + 3, step - 6, step - 6);
        const bv = 120 + Math.round(rng() * 34); btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(px + 4, py + 4, step - 8, step - 8);
        const rv = 62 + Math.round(rng() * 58); rtx.fillStyle = `rgb(${rv},${rv},${rv})`; rtx.fillRect(px + 4, py + 4, step - 8, step - 8);
        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          for (let tx = 14; tx < step - 14; tx += 12) ctx.fillRect(px + tx, py + 14, 3, step - 28);
        }
        ctx.fillStyle = '#64748b'; btx.fillStyle = '#f0f0f0'; rtx.fillStyle = '#303030';
        for (const [rx, ry] of [[12, 12], [step - 12, 12], [12, step - 12], [step - 12, step - 12]]) {
          ctx.beginPath(); ctx.arc(px + rx, py + ry, 2.5, 0, Math.PI * 2); ctx.fill();
          btx.beginPath(); btx.arc(px + rx, py + ry, 2.5, 0, Math.PI * 2); btx.fill();
          rtx.beginPath(); rtx.arc(px + rx, py + ry, 2.5, 0, Math.PI * 2); rtx.fill();
        }
      }
    }
    ctx.strokeStyle = '#0c1320'; ctx.lineWidth = 4;
    btx.strokeStyle = '#181818'; btx.lineWidth = 5;
    rtx.strokeStyle = '#cfcfcf'; rtx.lineWidth = 5;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(s, i * step); ctx.stroke();
      btx.beginPath(); btx.moveTo(i * step, 0); btx.lineTo(i * step, s); btx.stroke();
      btx.beginPath(); btx.moveTo(0, i * step); btx.lineTo(s, i * step); btx.stroke();
      rtx.beginPath(); rtx.moveTo(i * step, 0); rtx.lineTo(i * step, s); rtx.stroke();
      rtx.beginPath(); rtx.moveTo(0, i * step); rtx.lineTo(s, i * step); rtx.stroke();
    }
    ctx.strokeStyle = accentHex; etx.strokeStyle = accentHex; ctx.lineWidth = 2; etx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, step * 2); ctx.lineTo(s, step * 2); ctx.stroke();
    etx.beginPath(); etx.moveTo(0, step * 2); etx.lineTo(s, step * 2); etx.stroke();
  }
  const map = finalizeColorTex(cMap, 5);
  const bumpMap = finalizeLinearTex(cBump, 5);
  const normalMap = heightCanvasToNormalMap(cBump, 2.8, 5);
  const roughnessMap = finalizeLinearTex(cRough, 5);
  const emissiveMap = finalizeColorTex(cEm, 5);
  return {
    map, bumpMap, normalMap, roughnessMap, emissiveMap,
    dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); emissiveMap.dispose(); },
  };
}

export interface BuildThemePBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

const _buildThemePbrCache = new Map<string, BuildThemePBRSet>();

/** Cached 256x256 procedural PBR texture set (albedo + normalMap + roughnessMap + bump) for every build theme! */
export function getBuildThemePBR(theme: string): BuildThemePBRSet {
  const existing = _buildThemePbrCache.get(theme);
  if (existing) return existing;

  const s = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = s;
  cMap.height = cBump.height = cRough.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');

  if (ctx && btx && rtx) {
    const rng = mulberry32(theme.length * 733 + theme.charCodeAt(0) * 97);
    if (theme === 'Timber') {
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#c8c8c8'; rtx.fillRect(0, 0, s, s);
      const planks = 6; const ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph; const tone = 0.86 + rng() * 0.24;
        ctx.fillStyle = `rgb(${Math.round(139 * tone)},${Math.round(90 * tone)},${Math.round(43 * tone)})`;
        ctx.fillRect(0, y + 1, s, ph - 2);
        for (let g = 0; g < 18; g++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,220,175,0.09)' : 'rgba(40,20,6,0.16)';
          ctx.fillRect(0, y + rng() * ph, s, 1 + rng() * 2);
          btx.fillStyle = rng() > 0.5 ? '#969696' : '#686868'; btx.fillRect(0, y + rng() * ph, s, 1.5);
        }
        ctx.fillStyle = '#2d1a0a'; ctx.fillRect(0, y, s, 3);
        btx.fillStyle = '#1c1c1c'; btx.fillRect(0, y, s, 4);
        ctx.fillStyle = '#334155'; rtx.fillStyle = '#505050';
        ctx.fillRect(14, y + ph * 0.35, 4, 4); ctx.fillRect(s - 18, y + ph * 0.65, 4, 4);
        rtx.fillRect(14, y + ph * 0.35, 4, 4); rtx.fillRect(s - 18, y + ph * 0.65, 4, 4);
      }
    } else if (theme === 'Concrete') {
      ctx.fillStyle = '#6c7a8d'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#dadada'; rtx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1800; i++) {
        const px = rng() * s; const py = rng() * s; const sz = 1 + rng() * 3.5;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.1)'; ctx.fillRect(px, py, sz, sz);
        const bv = Math.round(98 + rng() * 68); btx.fillStyle = `rgb(${bv},${bv},${bv})`; btx.fillRect(px, py, sz, sz);
      }
      ctx.strokeStyle = 'rgba(15,23,42,0.5)'; ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, s / 2, s / 2); ctx.strokeRect(s / 2, 0, s / 2, s / 2);
      ctx.strokeRect(0, s / 2, s / 2, s / 2); ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);
      btx.strokeStyle = '#222222'; btx.lineWidth = 4;
      btx.strokeRect(0, 0, s / 2, s / 2); btx.strokeRect(s / 2, s / 2, s / 2, s / 2);
      for (const [hx, hy] of [[24, 24], [s / 2 - 24, 24], [24, s / 2 - 24], [s / 2 - 24, s / 2 - 24], [s / 2 + 24, s / 2 + 24], [s - 24, s - 24]]) {
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
        btx.fillStyle = '#141414'; btx.beginPath(); btx.arc(hx, hy, 4, 0, Math.PI * 2); btx.fill();
      }
    } else if (theme === 'Neon') {
      const hex = createHexArmorTexture('#1b273c');
      const set: BuildThemePBRSet = {
        map: hex.map, bumpMap: hex.bumpMap, normalMap: hex.normalMap, roughnessMap: hex.roughnessMap, dispose: hex.dispose,
      };
      _buildThemePbrCache.set(theme, set);
      return set;
    } else if (theme === 'Obsidian') {
      ctx.fillStyle = '#1d142e'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#707070'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#2c2c2c'; rtx.fillRect(0, 0, s, s); // glossy volcanic glass
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(168,85,247,0.16)' : 'rgba(10,6,18,0.48)';
        const px = rng() * s; const py = rng() * s;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (rng() - 0.5) * 90, py + (rng() - 0.5) * 90); ctx.lineTo(px + (rng() - 0.5) * 90, py + (rng() - 0.5) * 90); ctx.closePath(); ctx.fill();
        btx.fillStyle = rng() > 0.5 ? '#c0c0c0' : '#3a3a3a'; btx.fillRect(px, py, 16, 16);
        rtx.fillStyle = rng() > 0.5 ? '#181818' : '#707070'; rtx.fillRect(px, py, 18, 18);
      }
      ctx.strokeStyle = 'rgba(192,132,252,0.42)'; ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(rng() * s, rng() * s); ctx.lineTo(rng() * s, rng() * s); ctx.stroke(); }
    } else if (theme === 'Sandstone') {
      ctx.fillStyle = '#c89b5e'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#888888'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#e0e0e0'; rtx.fillRect(0, 0, s, s);
      const rows = 5; const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rh; const offset = (r % 2) * 32;
        for (let c = -1; c < 4; c++) {
          const x = c * 85 + offset; const v = 0.88 + rng() * 0.22;
          ctx.fillStyle = `rgb(${Math.round(200 * v)},${Math.round(155 * v)},${Math.round(94 * v)})`;
          ctx.fillRect(x + 2, y + 2, 81, rh - 4);
          ctx.strokeStyle = '#6f4e22'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, 81, rh - 4);
          btx.strokeStyle = '#202020'; btx.lineWidth = 4; btx.strokeRect(x + 2, y + 2, 81, rh - 4);
        }
      }
    } else if (theme === 'Clockwork') {
      ctx.fillStyle = '#996633'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#4a4a4a'; rtx.fillRect(0, 0, s, s); // burnished brass
      for (let y = 0; y < s; y += 3) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,230,160,0.06)' : 'rgba(30,18,6,0.08)'; ctx.fillRect(0, y, s, 1);
      }
      ctx.strokeStyle = '#3b240f'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, s - 12, s - 12); ctx.strokeRect(6, s / 2, s - 12, s / 2 - 6);
      btx.strokeStyle = '#181818'; btx.lineWidth = 6; btx.strokeRect(6, 6, s - 12, s - 12);
      for (let x = 22; x < s - 10; x += 36) {
        for (const y of [20, s / 2 - 14, s / 2 + 14, s - 20]) {
          ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
          btx.fillStyle = '#f8f8f8'; btx.beginPath(); btx.arc(x, y, 5, 0, Math.PI * 2); btx.fill();
          rtx.fillStyle = '#202020'; rtx.beginPath(); rtx.arc(x, y, 5, 0, Math.PI * 2); rtx.fill();
        }
      }
    } else {
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, 0, s, s);
      btx.fillStyle = '#808080'; btx.fillRect(0, 0, s, s);
      rtx.fillStyle = '#242424'; rtx.fillRect(0, 0, s, s); // crystalline sheen
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(224,242,254,0.28)' : 'rgba(192,132,252,0.24)';
        const px = rng() * s; const py = rng() * s;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 64, py + 12); ctx.lineTo(px + 28, py + 72); ctx.closePath(); ctx.fill();
        btx.fillStyle = rng() > 0.5 ? '#d0d0d0' : '#404040';
        btx.beginPath(); btx.moveTo(px, py); btx.lineTo(px + 64, py + 12); btx.lineTo(px + 28, py + 72); btx.closePath(); btx.fill();
      }
    }
  }

  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.5);
  const roughnessMap = finalizeLinearTex(cRough);
  const set: BuildThemePBRSet = {
    map, bumpMap, normalMap, roughnessMap,
    dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); },
  };
  _buildThemePbrCache.set(theme, set);
  return set;
}

/** Ribbed industrial red explosive fuel drum texture with normalMap & roughnessMap. */
export function createBarrelTexture(): {
  map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void;
} {
  const s = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = s;
  cMap.height = cBump.height = cRough.height = s;
  const ctx = cMap.getContext('2d');
  const btx = cBump.getContext('2d');
  const rtx = cRough.getContext('2d');
  if (ctx && btx && rtx) {
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(0, 0, s, s);
    btx.fillStyle = '#787878'; btx.fillRect(0, 0, s, s);
    rtx.fillStyle = '#5e5e5e'; rtx.fillRect(0, 0, s, s);
    for (const ry of [38, 128, 218]) {
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, ry - 8, s, 16);
      ctx.fillStyle = '#f87171'; ctx.fillRect(0, ry - 3, s, 4);
      btx.fillStyle = '#f2f2f2'; btx.fillRect(0, ry - 7, s, 14);
      rtx.fillStyle = '#363636'; rtx.fillRect(0, ry - 5, s, 10);
    }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 74, s, 32); ctx.clip();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, 74, s, 32);
    ctx.fillStyle = '#111827';
    for (let x = -32; x < s + 32; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x + 16, 74); ctx.lineTo(x - 4, 106); ctx.lineTo(x - 20, 106); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.translate(s / 2, 174); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-18, -18, 36, 36);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 4; ctx.strokeRect(-18, -18, 36, 36);
    ctx.restore();
  }
  const map = finalizeColorTex(cMap);
  const bumpMap = finalizeLinearTex(cBump);
  const normalMap = heightCanvasToNormalMap(cBump, 2.8);
  const roughnessMap = finalizeLinearTex(cRough);
  return { map, bumpMap, normalMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); } };
}

/** Stylized corporate transit holo-billboard graphic for Map 1 Shattered Metropolis. */
export function createUrbanBillboardTexture(accentHex: string, hazardHex: string): THREE.CanvasTexture {
  const w = 512; const h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#071426'); grad.addColorStop(1, '#112240');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
    ctx.strokeStyle = accentHex; ctx.lineWidth = 8; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = hazardHex;
    ctx.beginPath(); ctx.moveTo(w - 140, 18); ctx.lineTo(w - 18, 18); ctx.lineTo(w - 18, 130); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 54px sans-serif'; ctx.fillText('SECTOR 01', 36, 108);
    ctx.fillStyle = accentHex; ctx.font = 'bold 34px sans-serif'; ctx.fillText('METRO VAULT PLAZA', 38, 162);
    ctx.fillStyle = hazardHex; ctx.font = 'bold 20px monospace'; ctx.fillText('CAUTION: ACTIVE CONTAINMENT ZONE', 38, 210);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

/** High-contrast circular landing deck texture for Spawn Drop Pad & Helipads. */
export function createPadTexture(accentHex: string): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e2736'; ctx.fillRect(0, 0, s, s);
    ctx.translate(s / 2, s / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 3;
    for (let p = -240; p <= 240; p += 48) {
      ctx.beginPath(); ctx.moveTo(p, -256); ctx.lineTo(p, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-256, p); ctx.lineTo(256, p); ctx.stroke();
    }
    ctx.strokeStyle = accentHex; ctx.lineWidth = 14;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(0, 0, 218, (i * Math.PI) / 4 + 0.08, ((i + 1) * Math.PI) / 4 - 0.08); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226,232,240,0.48)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 2);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-10, -184, 20, 32);
      ctx.restore();
    }
    ctx.fillStyle = accentHex; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

/** Soft contact shadow blob texture to ground every object cleanly. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Additive soft glow halo texture (0-cost bloom alternative!). */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Sharp star-shaped muzzle flash texture. */
export function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.translate(s / 2, s / 2);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.35, 'rgba(255,200,90,0.85)'); g.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,248,210,0.95)';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate((Math.PI / 3) * i);
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(62, 0); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Lightweight GLSL Sky Dome with atmospheric scattering, sun corona, clouds, stars & aurora/rift vortex! */
export function createSkyDomeMaterial(biome: BiomeDef, bloodMoon: boolean): THREE.ShaderMaterial {
  const zenith = new THREE.Color(bloodMoon ? '#2a0812' : biome.skyColor).multiplyScalar(0.58);
  const horizon = new THREE.Color(bloodMoon ? '#7f1d2e' : biome.fogColor);
  const sunCol = new THREE.Color(bloodMoon ? '#ff6b7a' : biome.sunColor);
  const accent = new THREE.Color(biome.accentColor);
  const hasStars =
    bloodMoon ||
    biome.style === 'cyber' || biome.style === 'alien' || biome.style === 'zerorift' ||
    biome.style === 'volcanic' || biome.style === 'arctic';
  const hasAurora = biome.style === 'arctic';
  const hasRift = biome.style === 'zerorift' || biome.style === 'alien';

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: zenith },
      uHorizon: { value: horizon },
      uSunColor: { value: sunCol },
      uAccent: { value: accent },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uHasStars: { value: hasStars ? 1.0 : 0.0 },
      uHasAurora: { value: hasAurora ? 1.0 : 0.0 },
      uHasRift: { value: hasRift ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uAccent;
      uniform vec3 uSunDir;
      uniform float uHasStars;
      uniform float uHasAurora;
      uniform float uHasRift;
      varying vec3 vWorldDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.62));
        float band = exp(-abs(d.y) * 5.2);
        col += uSunColor * band * 0.22;
        float sunDot = max(0.0, dot(d, uSunDir));
        col += uSunColor * pow(sunDot, 12.0) * 0.36;
        col += uSunColor * pow(sunDot, 220.0) * 1.4;
        if (d.y > 0.04) {
          vec2 uv = d.xz / (d.y + 0.28) * 1.8 + vec2(uTime * 0.012, uTime * 0.006);
          float cl = sin(uv.x * 2.1 + sin(uv.y * 1.7)) * sin(uv.y * 2.4 - uv.x * 0.9);
          cl = smoothstep(0.18, 0.72, cl) * smoothstep(0.04, 0.25, d.y) * 0.16;
          col = mix(col, mix(uSunColor, vec3(1.0), 0.35), cl);
        }
        if (uHasStars > 0.5 && d.y > 0.08) {
          vec2 sg = floor(d.xz / (d.y + 0.15) * 95.0);
          float st = hash(sg);
          if (st > 0.992) {
            float tw = 0.65 + 0.35 * sin(uTime * 3.0 + st * 90.0);
            col += vec3(0.9, 0.95, 1.0) * tw * smoothstep(0.08, 0.35, d.y);
          }
        }
        if (uHasAurora > 0.5 && d.y > 0.12) {
          float w = sin(d.x * 8.0 + uTime * 0.45) * 0.08 + sin(d.z * 6.0 - uTime * 0.3) * 0.06;
          float rib = exp(-abs(d.y - 0.34 - w) * 18.0);
          col += mix(vec3(0.1, 0.9, 0.65), vec3(0.35, 0.65, 1.0), sin(d.x * 4.0) * 0.5 + 0.5) * rib * 0.52;
        }
        if (uHasRift > 0.5 && d.y > 0.35) {
          float ang = atan(d.z, d.x) + uTime * 0.28 + d.y * 4.0;
          float rDist = length(d.xz);
          float ring = exp(-abs(rDist - 0.36) * 22.0) * (0.55 + 0.45 * sin(ang * 5.0));
          col += uAccent * ring * 0.95;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Animated GLSL Water / Acid / Lava ShaderMaterial. */
export function createWaterShaderMaterial(biome: BiomeDef): THREE.ShaderMaterial {
  const isAcid = biome.hazardType === 'acid';
  const isLava = biome.hazardType === 'lava';
  const baseCol = isLava ? '#b91c1c' : isAcid ? '#4d7c0f' : '#0369a1';
  const hiCol = isLava ? '#fbbf24' : isAcid ? '#a3e635' : '#7dd3fc';

  return new THREE.ShaderMaterial({
    transparent: !isLava,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(baseCol) },
      uHighlight: { value: new THREE.Color(hiCol) },
      uGlow: { value: isLava || isAcid ? 0.85 : 0.25 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.9 + uTime * 1.9) * 0.08 + cos(p.y * 1.1 + uTime * 1.5) * 0.07;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBase;
      uniform vec3 uHighlight;
      uniform float uGlow;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        float rip = sin(r * 16.0 - uTime * 3.2) * 0.5 + 0.5;
        float shimmer = sin(vUv.x * 26.0 + uTime * 2.0) * cos(vUv.y * 22.0 - uTime * 1.7) * 0.5 + 0.5;
        float foam = smoothstep(0.76, 0.98, r);
        vec3 col = mix(uBase, uHighlight, shimmer * 0.35 + rip * 0.22 + foam * 0.55);
        col *= (1.0 + uGlow * 0.35);
        gl_FragColor = vec4(col, mix(0.84, 0.45, foam * 0.6));
      }
    `,
  });
}

/** Animated scanning hex/plasma curtain shader for the shrinking Rift Storm boundary. */
export function createStormWallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#d946ef') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float scan = sin(vUv.y * 70.0 - uTime * 5.0) * 0.5 + 0.5;
        float pulse = sin(vUv.x * 48.0 + uTime * 1.8) * 0.5 + 0.5;
        float baseFade = exp(-vUv.y * 2.8);
        float alpha = (0.08 + scan * 0.08 + pulse * 0.05 + baseFade * 0.24);
        gl_FragColor = vec4(uColor * (1.2 + baseFade * 0.8), alpha);
      }
    `,
  });
}
