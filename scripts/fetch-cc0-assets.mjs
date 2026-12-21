#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const cacheRoot = path.join(root, '.asset-cache', 'polyhaven');
const modelOut = path.join(root, 'public', 'assets', 'models');
const hdriOut = path.join(root, 'public', 'assets', 'hdri');
const api = 'https://api.polyhaven.com';
const headers = { 'User-Agent': 'RiftboundCC0AssetPipeline/1.0', 'Accept': 'application/json' };
const licenseUrl = 'https://polyhaven.com/license';

async function fetchBytes(url) {
  const res = await fetch(url, { headers: { 'User-Agent': headers['User-Agent'] } });
  if (!res.ok) throw new Error(`GET ${url} failed: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
async function json(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GET ${url} failed: HTTP ${res.status}`);
  return res.json();
}
async function storeVerified(url, target, expectedMd5, expectedSize) {
  const bytes = await fetchBytes(url);
  const md5 = createHash('md5').update(bytes).digest('hex');
  if (expectedMd5 && md5.toLowerCase() !== expectedMd5.toLowerCase()) {
    throw new Error(`MD5 mismatch for ${url}: ${md5} != ${expectedMd5}`);
  }
  if (expectedSize !== undefined && bytes.length !== expectedSize) {
    throw new Error(`Size mismatch for ${url}: ${bytes.length} != ${expectedSize}`);
  }
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  return { url, sizeBytes: bytes.length, md5 };
}
function run(args) {
  const result = spawnSync(path.join(root, 'node_modules', '.bin', 'gltf-transform'), args, {
    cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024,
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(`gltf-transform ${args[0]} failed (${result.status ?? result.signal})`);
}
async function hashFile(file) {
  return createHash('sha256').update(await readFile(file)).digest('hex');
}
async function downloadModel(id) {
  const metadata = await json(`${api}/info/${encodeURIComponent(id)}`);
  const files = await json(`${api}/files/${encodeURIComponent(id)}`);
  const variant = files.gltf?.['1k']?.gltf;
  if (!variant?.url || !variant.include) throw new Error(`Poly Haven returned no 1K GLTF files for ${id}`);
  const stage = path.join(cacheRoot, id);
  await rm(stage, { recursive: true, force: true });
  await mkdir(stage, { recursive: true });
  const downloads = [];
  const sourcePath = path.join(stage, path.basename(new URL(variant.url).pathname));
  downloads.push(await storeVerified(variant.url, sourcePath, variant.md5, variant.size));
  const sourceDoc = JSON.parse(await readFile(sourcePath, 'utf8'));
  for (const [relative, file] of Object.entries(variant.include)) {
    const clean = path.normalize(relative);
    if (path.isAbsolute(clean) || clean.startsWith('..')) throw new Error(`Unsafe asset dependency path: ${relative}`);
    downloads.push(await storeVerified(file.url, path.join(stage, clean), file.md5, file.size));
  }
  const binFile = path.join(stage, path.basename(new URL(variant.url).pathname).replace(/_1k\.gltf$/i, '.bin'));
  if (sourceDoc.buffers?.length && !downloads.some((d) => d.url.endsWith('.bin')) && !await fileExists(binFile)) {
    throw new Error(`Model ${id} references binary buffers not included by the API`);
  }
  const copied = path.join(stage, `${id}-raw.glb`);
  const optimized = path.join(modelOut, `${id.replaceAll('_', '-')}.glb`);
  run(['copy', sourcePath, copied]);
  await mkdir(modelOut, { recursive: true });
  run(['optimize', copied, optimized,
    '--compress', 'draco', '--texture-compress', 'webp', '--texture-size', '1024',
    '--flatten', 'false', '--join', 'false', '--instance', 'false']);
  run(['validate', optimized]);
  const outputStat = await (await import('node:fs/promises')).stat(optimized);
  return {
    id, name: metadata.name, author: metadata.authors ? Object.keys(metadata.authors) : [],
    license: 'CC0-1.0', licenseUrl,
    sourceUrl: `https://polyhaven.com/a/${id}`, apiUrl: `${api}/files/${id}`,
    sourceResolution: '1K', sourcePolycount: metadata.polycount ?? null,
    downloads, output: path.relative(root, optimized), outputBytes: outputStat.size,
    outputSha256: await hashFile(optimized), optimized: { geometry: 'Draco', textures: 'WebP, max 1024px', hierarchyPreserved: true },
  };
}
async function fileExists(file) {
  try { await readFile(file); return true; } catch { return false; }
}

await mkdir(hdriOut, { recursive: true });
const hdriId = 'kloppenheim_06';
const hdriFiles = await json(`${api}/files/${hdriId}`);
const hdri = hdriFiles.hdri?.['1k']?.hdr;
if (!hdri?.url) throw new Error(`Poly Haven returned no 1K HDR file for ${hdriId}`);
const hdriPath = path.join(hdriOut, `${hdriId}-1k.hdr`);
const hdriDownload = await storeVerified(hdri.url, hdriPath, hdri.md5, hdri.size);
const models = [];
for (const id of ['industrial_storage_cart']) {
  console.log(`\nFetching, Draco/WebP-optimizing and validating ${id} (official Poly Haven CC0)`);
  models.push(await downloadModel(id));
}
const manifest = {
  generatedAt: new Date().toISOString(),
  note: 'Original assets are Poly Haven CC0. Derived GLBs were optimized locally. See each sourceUrl/licenseUrl; hashes are recorded for reproducibility.',
  hdris: [{ id: hdriId, name: 'Kloppenheim 06', author: 'Greg Zaal', license: 'CC0-1.0', licenseUrl, sourceUrl: `https://polyhaven.com/a/${hdriId}`, resolution: '1K', file: path.relative(root, hdriPath), ...hdriDownload }],
  models,
};
const manifestPath = path.join(root, 'public', 'assets', 'ASSET_MANIFEST.json');
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`\nWrote ${path.relative(root, manifestPath)}`);
