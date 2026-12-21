import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const portable = process.argv.includes('--portable');
const target = portable ? pathToFileURL(resolve('playtest/index.html')).href : 'http://127.0.0.1:4173/';
const out = resolve('qa-screenshots', new Date().toISOString().replace(/[:.]/g, '-'));
const viewport = { width: 1280, height: 720 };
const report = { target, viewport, runtime:{node:process.version,platform:process.platform,architecture:process.arch}, captures: [], warnings: [], errors: [], passed: false };
const required = `inventoryEngine spatialGrid vfxPool progressionEngine interactionEngine lodDirector combatPipeline harvestingEngine shapedCrafting smeltingEngine durabilityEngine brewingEngine enchantingEngine armorEngine salvageEngine droneEngine phase2Cert buildingEngine powerGrid blueprintEngine contraptionEngine phase3Cert`.split(' ');
const args = ['--no-sandbox','--disable-setuid-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'];

// No test server or browser on compilation failure. Never reuse an unrelated preview.
execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', portable ? 'build:portable' : 'build'], { stdio: 'inherit' });
await mkdir(out, {recursive:true});
console.log('Artifacts:', out);
let server, browser;
try {
  if (!portable) server = await preview({ preview: {host:'127.0.0.1', port:4173, strictPort:true, open:false} });
  browser = await chromium.launch({headless:true, args});
  report.chromium = browser.version();
  const page = await browser.newPage({viewport, deviceScaleFactor:1, serviceWorkers:'block'});
  page.setDefaultTimeout(90000);
  let abort;
  const fatal = new Promise((_,reject)=> { abort = reason=> {
    const message = String(reason).slice(0,2000);
    report.errors.push(message);
    reject(new Error(message));
  }; });
  page.on('pageerror',error=>abort(error.stack || error));
  page.on('crash',()=>abort('Chromium page crashed'));
  page.on('console',msg=> {
    if (msg.type()==='error') abort(msg.text());
    if (msg.type()==='warning') report.warnings.push(msg.text().slice(0,300));
  });
  page.on('response',r=> { if(r.status()>=400) abort(`HTTP ${r.status()}: ${r.url().slice(0,140)}`); });
  page.on('requestfailed',r=>abort(`${r.failure()?.errorText}: ${r.url().slice(0,140)}`));
  page.on('request',r=> {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.origin!==new URL(target).origin) abort(`Unexpected network dependency: ${u.host}`);
  });
  const button = name=>page.getByRole('button',{name,exact:true});
  const panel = page.locator('[aria-label="Developer Diagnostics Overlay"]');
  const capture = async (name, expectedViewport = viewport)=> {
    await page.evaluate(async()=>{await document.fonts.ready; await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
    const path = resolve(out,`${name}.png`);
    const png = await page.screenshot({path,timeout:90000});
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[expectedViewport.width,expectedViewport.height]);
    report.captures.push(name);
    console.log('Captured', name);
  };
  async function journey() {
    await page.goto(target,{waitUntil:'load'});
    await button('HOME CITADEL').waitFor();
    const previousBiome = page.getByRole('button', { name: 'Previous biome', exact: true });
    const nextBiome = page.getByRole('button', { name: 'Next biome', exact: true });
    await previousBiome.waitFor();
    await nextBiome.waitFor();
    const biomeNavTargets = await Promise.all([previousBiome, nextBiome].map(async (control) => {
      const box = await control.boundingBox();
      assert.ok(box, 'biome navigation control has no layout box');
      return { width: Math.round(box.width), height: Math.round(box.height) };
    }));
    for (const target of biomeNavTargets) {
      assert.ok(target.width >= 44 && target.height >= 44, `biome navigation target too small: ${target.width}x${target.height}`);
    }
    report.biomeNavTargets = biomeNavTargets;
    const canvas = page.locator('.canvas-wrapper canvas').first();
    await canvas.waitFor();
    report.renderer = await canvas.evaluate(c=>{
      const gl=c.getContext('webgl2');
      if(!gl || gl.isContextLost()) throw Error('WebGL2 unavailable');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    });
    console.log(report.renderer);
    await capture('01-menu');
    await button('HOME CITADEL').click();
    await page.getByText('HUB [K]',{exact:true}).waitFor();
    if (!portable) {
      // Prove the local CC0 pipeline is actually wired into the running scene, not just copied to dist.
      await page.waitForFunction(() => {
        const names = performance.getEntriesByType('resource').map(e=>e.name);
        return names.some(n=>n.includes('/assets/models/industrial-storage-cart.glb'))
          && names.some(n=>n.includes('/assets/hdri/kloppenheim_06-1k.hdr'));
      }, null, {timeout:90000});
      report.cc0Assets = ['industrial-storage-cart.glb','kloppenheim_06-1k.hdr'];
      console.log('CC0 assets requested: GLB + HDRI');
    }
    // Do not confuse the default HUD or empty diagnostics snapshot with a running scene.
    await page.keyboard.press('F9');
    await panel.getByText('citadel_hub',{exact:true}).waitFor();
    await page.keyboard.press('F9');
    await panel.waitFor({state:'hidden'});
    await capture('02-citadel');
    await page.keyboard.press('k');
    await button(/^crafting$/i).click();
    await button('3×3 Workbench').click();
    const bench = page.getByText('WORKBENCH · 3×3 GRID',{exact:true});
    await bench.waitFor();
    await capture('03-workbench');
    await page.keyboard.press('Escape');
    await bench.waitFor({state:'hidden'});
    const tool = button('DISMANTLE [X]');
    assert.equal(await tool.count(),0);
    await page.keyboard.press('b');
    await tool.waitFor();
    await capture('04-build');
    await page.keyboard.press('b');
    await tool.waitFor({state:'hidden'});
    await page.keyboard.press('F9');
    const run = button('Run Sanity Checks');
    await run.focus();
    await page.keyboard.press('Enter');
    const summary = panel.getByText(/^\d+\/\d+ PASS$/);
    await summary.waitFor();
    report.result = await summary.innerText();
    report.checks = await panel.locator('span[title]').evaluateAll(rows=> rows.map(el=>({label:el.textContent,detail:el.title})));
    await panel.evaluate(el=>{el.scrollTop=0;});
    await capture('05-diagnostics');
    await panel.evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await capture('06-diagnostics-tail');
    console.log('F9:',report.result);
    const labels = new Set(report.checks.map(c=>c.label));
    assert.equal(labels.size,report.checks.length,'duplicate checks');
    for (const name of required) assert.ok(labels.has(`${name}: PASS`),`Missing/failed ${name}`);
    assert.deepEqual(report.checks.filter(c=>c.detail!=='OK'||!c.label.endsWith(': PASS')),[]);
    assert.equal(report.result,`${labels.size}/${labels.size} PASS`);
    await page.keyboard.press('F9');
    await panel.waitFor({state:'hidden'});
    assert.equal(report.captures.length,6);
  }
  await Promise.race([fatal,journey()]);
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.captures.slice(0,6), ['01-menu','02-citadel','03-workbench','04-build','05-diagnostics','06-diagnostics-tail']);
  report.responsive = [];
  for (const size of [{width:1024,height:600},{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(size);
    await page.goto(target,{waitUntil:'load'});
    await button('HOME CITADEL').waitFor();
    const layout = await page.evaluate(() => {
      const visible = [...document.querySelectorAll('button')].filter(el => el.getClientRects().length && getComputedStyle(el).visibility!=='hidden');
      const outside = visible.filter(el => {const r=el.getBoundingClientRect();return r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1;});
      return {width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,
        buttonCount:visible.length,outside:outside.map(el=>({label:el.innerText,box:[el.getBoundingClientRect().x,el.getBoundingClientRect().y,el.getBoundingClientRect().width,el.getBoundingClientRect().height]}))};
    });
    assert.equal(layout.documentWidth,size.width,`horizontal overflow at ${size.width}x${size.height}`);
    assert.ok(layout.buttonCount>=4,`main menu controls missing at ${size.width}x${size.height}`);
    assert.deepEqual(layout.outside,[],`clipped buttons at ${size.width}x${size.height}`);
    report.responsive.push({width:size.width,height:size.height,buttonCount:layout.buttonCount});
    await capture(`responsive-${size.width}x${size.height}`,size);
  }
  assert.equal(report.captures.length,9);
  report.passed=true;
} catch (error) {
  report.failure=String(error);
  throw error;
} finally {
  await Promise.allSettled([browser?.close(),server?.close()]);
  await writeFile(resolve(out,'report.json'), JSON.stringify(report,null,2)+'\n');
}
