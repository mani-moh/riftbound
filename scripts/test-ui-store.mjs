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
  console.log('uiStore: PASS');
} finally {
  await server.close();
}
