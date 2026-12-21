#!/usr/bin/env node
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco');
const target = path.join(root, 'public', 'assets', 'draco');
await mkdir(target, { recursive: true });
for (const file of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
  await copyFile(path.join(source, file), path.join(target, file));
}
console.log(`Copied Draco decoders to ${path.relative(root, target)}`);
