import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Il motore wasm arriva dal CDN: deve avere la stessa versione della libreria.
const { dependencies } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

export default defineConfig({
  base: './',
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(dependencies['@mediapipe/tasks-vision']) },
  build: { chunkSizeWarningLimit: 1200 },
});
