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
    const menuFooter = page.getByText(/Boss:.*Mecha-Colossus/);
    const footerFontSize = await menuFooter.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    assert.ok(footerFontSize >= 12, `Main menu footer text is too small: ${footerFontSize}px`);
    report.menuFooterFontSize = footerFontSize;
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
    const workbenchTouchControls = [
      page.getByRole('button', { name: 'Close', exact: true }),
      ...['All', 'Meds', 'Mats', 'Tac', 'Comp', 'Util'].map((name) => button(name)),
      button('Clear Grid'),
      button(/^CRAFT/),
      button(/^MAX ×/),
    ];
    report.workbenchTouchTargets = [];
    for (const control of workbenchTouchControls) {
      const box = await control.boundingBox();
      assert.ok(box, 'Workbench control has no layout box');
      const target = { width: box.width, height: box.height };
      assert.ok(target.width >= 44 && target.height >= 44, `Workbench touch target too small: ${target.width}x${target.height}`);
      report.workbenchTouchTargets.push(target);
    }
    const recipeActions = page.getByTestId('recipe-action');
    const recipeActionCount = await recipeActions.count();
    assert.ok(recipeActionCount > 0, 'Workbench has no recipe actions');
    for (let i = 0; i < recipeActionCount; i += 1) {
      const box = await recipeActions.nth(i).boundingBox();
      assert.ok(box, 'Workbench recipe action has no layout box');
      const target = { width: box.width, height: box.height };
      assert.ok(target.width >= 44 && target.height >= 44, `Workbench recipe action too small: ${target.width}x${target.height}`);
      report.workbenchTouchTargets.push(target);
    }
    const categoryFilters = page.locator('[aria-label="Recipe category filters"]');
    const filterBoxes = await categoryFilters.getByRole('button').evaluateAll((buttons) => buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }));
    assert.equal(filterBoxes.length, 6, 'Workbench must show six recipe category filters');
    assert.equal(new Set(filterBoxes.map((box) => Math.round(box.y))).size, 2, 'Workbench category filters should form exactly two rows');
    assert.ok(filterBoxes.every((box) => box.width >= 44 && box.height >= 44), 'Workbench category filter is below the touch target minimum');
    const noMatch = page.getByText('NO MATCH', { exact: true });
    const noMatchSize = await noMatch.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    assert.ok(noMatchSize >= 14, `Workbench empty-result heading is too small: ${noMatchSize}px`);
    const noMatchHint = page.getByText('Arrange materials or tap FILL in the Recipe Book', { exact: true });
    const noMatchHintSize = await noMatchHint.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    assert.ok(noMatchHintSize >= 12, `Workbench empty-result help text is too small: ${noMatchHintSize}px`);
    const disabledCraft = page.getByRole('button', { name: 'CRAFT', exact: true });
    const disabledBulk = page.getByRole('button', { name: 'MAX ×0', exact: true });
    assert.equal(await disabledCraft.isDisabled(), true, 'Workbench CRAFT button should be disabled without a recipe match');
    assert.equal(await disabledBulk.isDisabled(), true, 'Workbench MAX button should be disabled without a recipe match');
    for (const control of [disabledCraft, disabledBulk]) {
      const opacity = await control.evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));
      assert.ok(opacity >= 0.75 && opacity <= 0.85, `Disabled Workbench craft control should have a clear disabled-state opacity, got ${opacity}`);
    }
    const recipeTitles = await page.getByTestId('recipe-title').evaluateAll((titles) => titles.map((title) => ({
      text: title.textContent?.trim(),
      title: title.getAttribute('title'),
      clientWidth: title.clientWidth,
      scrollWidth: title.scrollWidth,
      clientHeight: title.clientHeight,
      scrollHeight: title.scrollHeight,
    })));
    assert.ok(recipeTitles.length > 0, 'Workbench recipe titles are missing');
    for (const recipeTitle of recipeTitles) {
      assert.equal(recipeTitle.text, recipeTitle.title, `Workbench recipe title tooltip mismatch: ${JSON.stringify(recipeTitle)}`);
      assert.ok(recipeTitle.scrollWidth <= recipeTitle.clientWidth + 1, `Workbench recipe title is clipped horizontally: ${JSON.stringify(recipeTitle)}`);
      assert.ok(recipeTitle.scrollHeight <= recipeTitle.clientHeight + 1, `Workbench recipe title is clipped vertically: ${JSON.stringify(recipeTitle)}`);
    }
    report.workbenchRecipeTitles = recipeTitles.length;
    const searchRecipes = page.getByPlaceholder('Search recipes...');
    const searchBox = await searchRecipes.boundingBox();
    assert.ok(searchBox, 'Workbench recipe search has no layout box');
    assert.ok(searchBox.width >= 44 && searchBox.height >= 44, `Workbench search target too small: ${searchBox.width}x${searchBox.height}`);
    const materialControls = page.getByTestId('material-brush');
    const materialCount = await materialControls.count();
    assert.ok(materialCount > 0, 'Workbench has no material brush controls');
    for (let i = 0; i < materialCount; i += 1) {
      const box = await materialControls.nth(i).boundingBox();
      assert.ok(box, 'Workbench material brush has no layout box');
      assert.ok(box.width >= 44 && box.height >= 44, `Workbench material target too small: ${box.width}x${box.height}`);
    }
    const recipeList = page.locator('[aria-label="Recipe list"]');
    const recipeListState = await recipeList.evaluate((el) => {
      const list = el.getBoundingClientRect();
      return {
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        partialCards: [...el.children].filter((child) => {
          const card = child.getBoundingClientRect();
          return card.top < list.bottom - 1 && card.bottom > list.bottom + 1;
        }).map((child) => {
          const card = child.getBoundingClientRect();
          return { top: Math.round(card.top - list.top), bottom: Math.round(card.bottom - list.top), height: Math.round(card.height) };
        }),
      };
    });
    assert.ok(recipeListState.scrollHeight > recipeListState.clientHeight, 'Workbench recipe list is not scrollable');
    assert.equal(recipeListState.partialCards.length, 0, `Workbench recipe list clips a recipe card at the viewport edge: ${JSON.stringify(recipeListState)}`);
    report.workbenchRecipeList = recipeListState;
    const listBox = await recipeList.boundingBox();
    assert.ok(listBox, 'Workbench recipe list has no layout box');
    await page.mouse.move(listBox.x + listBox.width / 2, listBox.y + listBox.height / 2);
    await page.mouse.wheel(0, 1600);
    await page.waitForFunction(() => {
      const el = document.querySelector('[aria-label="Recipe list"]');
      return el && el.scrollTop > 0;
    });
    const scrolledRecipeList = await recipeList.evaluate((el) => {
      const lastCard = el.lastElementChild?.getBoundingClientRect();
      const list = el.getBoundingClientRect();
      return {
        scrollTop: el.scrollTop,
        maxScroll: el.scrollHeight - el.clientHeight,
        lastCardTopGap: lastCard ? lastCard.top - list.top : null,
        lastCardBottomGap: lastCard ? list.bottom - lastCard.bottom : null,
      };
    });
    assert.ok(scrolledRecipeList.scrollTop > 0, 'Workbench recipe list did not respond to wheel scrolling');
    assert.ok(scrolledRecipeList.scrollTop >= scrolledRecipeList.maxScroll - 1, `Workbench recipe list did not reach its end: ${JSON.stringify(scrolledRecipeList)}`);
    assert.ok(scrolledRecipeList.lastCardTopGap !== null && scrolledRecipeList.lastCardTopGap >= -1, `Last Workbench recipe is clipped at the top: ${JSON.stringify(scrolledRecipeList)}`);
    assert.ok(scrolledRecipeList.lastCardBottomGap !== null && scrolledRecipeList.lastCardBottomGap >= -1, `Last Workbench recipe is clipped at the bottom: ${JSON.stringify(scrolledRecipeList)}`);
    report.workbenchRecipeListAtEnd = scrolledRecipeList;
    await recipeList.evaluate((el) => { el.scrollTop = 0; });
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
      const footer = document.querySelector('[data-testid="menu-footer"]');
      const footerBox = footer?.getClientRects().length ? footer.getBoundingClientRect() : null;
      const footerChildren = footerBox ? [...footer.children].map((child) => {
        const r = child.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }) : [];
      return {width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,
        buttonCount:visible.length,outside:outside.map(el=>({label:el.innerText,box:[el.getBoundingClientRect().x,el.getBoundingClientRect().y,el.getBoundingClientRect().width,el.getBoundingClientRect().height]})),
        footerVisible: Boolean(footerBox),footerChildrenInside: footerBox ? footerChildren.every((r) => r.left >= footerBox.left - 1 && r.right <= footerBox.right + 1 && r.top >= footerBox.top - 1 && r.bottom <= footerBox.bottom + 1) : null};
    });
    assert.equal(layout.documentWidth,size.width,`horizontal overflow at ${size.width}x${size.height}`);
    assert.ok(layout.buttonCount>=4,`main menu controls missing at ${size.width}x${size.height}`);
    assert.deepEqual(layout.outside,[],`clipped buttons at ${size.width}x${size.height}`);
    if (size.height > 450) {
      assert.equal(layout.footerVisible, true, `menu footer missing at ${size.width}x${size.height}`);
      assert.equal(layout.footerChildrenInside, true, `menu footer text clips at ${size.width}x${size.height}`);
      const footerFontSize = await page.getByTestId('menu-footer').evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
      assert.ok(footerFontSize >= 12, `Main menu footer text is too small at ${size.width}x${size.height}: ${footerFontSize}px`);
      report.menuFooterFontSizeByViewport ??= {};
      report.menuFooterFontSizeByViewport[`${size.width}x${size.height}`] = footerFontSize;
    } else {
      assert.equal(layout.footerVisible, false, `short landscape menu footer should stay hidden at ${size.width}x${size.height}`);
      assert.equal(layout.footerChildrenInside, null, `hidden landscape footer must not report child bounds at ${size.width}x${size.height}`);
    }
    report.responsive.push({width:size.width,height:size.height,buttonCount:layout.buttonCount,footerVisible:layout.footerVisible,footerChildrenInside:layout.footerChildrenInside});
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
