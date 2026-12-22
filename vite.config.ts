import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';

export default defineConfig(({mode}) => ({
  plugins: [react(), ...(mode === 'portable' ? [viteSingleFile()] : [])],
  define: { __LIVE_ENABLED__: JSON.stringify(mode === 'live'), __LIVE_VERSION__: JSON.stringify(execSync('git rev-parse HEAD', {encoding:'utf8'}).trim()) },
  server: { port: 5173, host: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: mode === 'portable' ? 'playtest' : 'dist' },
}));
