import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true } });
try {
  const { createUiStore } = await server.ssrLoadModule('/stores/useUiStore.ts');
  const store = createUiStore();
  const initial = store.getState();

  assert.equal(initial.isGameMenuOpen, false);
  assert.equal(initial.isHowToPlayOpen, false);
  assert.equal(initial.hubOpen, false);
  assert.equal(initial.hubTab, 'sectors');
  assert.equal(initial.invOpen, false);
  assert.equal(initial.invFilter, 'all');
  assert.equal(initial.invSort, 'rarity');
  assert.equal(initial.mapOpen, false);
  assert.equal(initial.diagnosticsOpen, false);
  assert.equal(initial.furnaceOpen, false);
  assert.equal(initial.anvilOpen, false);
  assert.equal(initial.brewingOpen, false);
  assert.equal(initial.enchantOpen, false);
  assert.equal(initial.loomOpen, false);
  assert.equal(initial.electronicsOpen, false);
  assert.equal(initial.codexOpen, false);
  assert.equal(initial.blueprintModalOpen, false);
  assert.equal(initial.garageOpen, false);

  initial.setMapOpen((current) => !current);
  initial.setMapOpen((current) => !current);
  initial.setDiagnosticsOpen((current) => !current);
  initial.setDiagnosticsOpen((current) => !current);
  assert.equal(store.getState().mapOpen, false);
  assert.equal(store.getState().diagnosticsOpen, false);

  initial.setHubTab('crafting');
  initial.setHubOpen(true);
  initial.setInvFilter('material');
  initial.setInvSort('name');
  initial.setInvOpen(true);
  initial.setMapOpen((current) => !current);
  initial.setDiagnosticsOpen((current) => !current);
  initial.setIsGameMenuOpen(true);
  initial.setIsHowToPlayOpen(true);
  initial.setFurnaceOpen(true);
  initial.setAnvilOpen(true);
  initial.setBrewingOpen(true);
  initial.setEnchantOpen(true);
  initial.setLoomOpen(true);
  initial.setElectronicsOpen(true);
  initial.setCodexOpen(true);
  initial.setBlueprintModalOpen(true);
  initial.setGarageOpen(true);

  const opened = store.getState();
  assert.equal(opened.hubTab, 'crafting');
  assert.equal(opened.hubOpen, true);
  assert.equal(opened.invFilter, 'material');
  assert.equal(opened.invSort, 'name');
  assert.equal(opened.invOpen, true);
  assert.equal(opened.mapOpen, true);
  assert.equal(opened.diagnosticsOpen, true);
  assert.equal(opened.isGameMenuOpen, true);
  assert.equal(opened.isHowToPlayOpen, true);
  assert.equal(opened.furnaceOpen, true);
  assert.equal(opened.anvilOpen, true);
  assert.equal(opened.brewingOpen, true);
  assert.equal(opened.enchantOpen, true);
  assert.equal(opened.loomOpen, true);
  assert.equal(opened.electronicsOpen, true);
  assert.equal(opened.codexOpen, true);
  assert.equal(opened.blueprintModalOpen, true);
  assert.equal(opened.garageOpen, true);

  opened.closeAllOverlays();
  const closed = store.getState();
  assert.equal(closed.isGameMenuOpen, false);
  assert.equal(closed.isHowToPlayOpen, false);
  assert.equal(closed.hubOpen, false);
  assert.equal(closed.invOpen, false);
  assert.equal(closed.mapOpen, false);
  assert.equal(closed.diagnosticsOpen, false);
  assert.equal(closed.furnaceOpen, false);
  assert.equal(closed.anvilOpen, false);
  assert.equal(closed.brewingOpen, false);
  assert.equal(closed.enchantOpen, false);
  assert.equal(closed.loomOpen, false);
  assert.equal(closed.electronicsOpen, false);
  assert.equal(closed.codexOpen, false);
  assert.equal(closed.blueprintModalOpen, false);
  assert.equal(closed.garageOpen, false);

  opened.setGarageOpen(false);
  assert.equal(store.getState().garageOpen, false);
  opened.setGarageOpen((current) => !current);
  assert.equal(store.getState().garageOpen, true);
  opened.setGarageOpen(false);
  assert.equal(store.getState().garageOpen, false);
  console.log('uiStore: PASS');
} finally {
  await server.close();
}
