import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true } });
try {
  const { createGameStore } = await server.ssrLoadModule('/stores/useGameStore.ts');
  const store = createGameStore({ status: 'START', score: 17, level: 3 });
  assert.deepEqual(store.getState().gameState, { status: 'START', score: 17, level: 3 });

  store.getState().setGameState((current) => ({ ...current, status: 'PLAYING', score: current.score + 5 }));
  store.getState().setGameState((current) => ({ ...current, score: current.score + 8 }));
  assert.deepEqual(store.getState().gameState, { status: 'PLAYING', score: 30, level: 3 });

  store.getState().setGameState({ status: 'VICTORY', score: 30, level: 3, timer: 12 });
  assert.deepEqual(store.getState().gameState, { status: 'VICTORY', score: 30, level: 3, timer: 12 });
  console.log('gameStore: PASS');
} finally {
  await server.close();
}
