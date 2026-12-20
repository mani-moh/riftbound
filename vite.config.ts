import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({mode}) => ({
  plugins: [react(), ...(mode === 'portable' ? [viteSingleFile()] : [])],
  server: { port: 5173, host: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: mode === 'portable' ? 'playtest' : 'dist' },
}));
