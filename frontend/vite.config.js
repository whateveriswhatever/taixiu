import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [
    svelte(),
    {
      // The standalone game uses ordered classic scripts, also served by server.py.
      name: 'game-scripts',
      generateBundle() {
        for (const file of readdirSync('js').filter(name => name.endsWith('.js'))) {
          this.emitFile({ type: 'asset', fileName: 'js/' + file, source: readFileSync('js/' + file) });
        }
      },
    },
  ],
  server: {
    port: 5173,
    // Proxy API calls to backend services (assuming they run on localhost ports)
    proxy: {
      '/api/v1/auth': 'http://127.0.0.1:8001',
      '/api/v1/wallet': 'http://127.0.0.1:8002',
      '/api': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (path) => path,
      },
      '/ws': {
        target: 'ws://localhost:8004',
        ws: true,
      },
    },
  },
});

