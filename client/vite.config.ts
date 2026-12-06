import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: {
    host: '0.0.0.0',
    proxy: { '/socket': { target: 'ws://127.0.0.1:3001', ws: true } },
  },
  build: { outDir: '../dist/client', emptyOutDir: true },
});
