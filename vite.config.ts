import { defineConfig } from 'vite';

// Three.js is one large chunk. That is expected for this game.
export default defineConfig({
  build: { chunkSizeWarningLimit: 1200 },
});
