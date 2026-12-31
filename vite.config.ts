import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: 'public/game',
  build: mode === 'offline' ? {} : {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'game-license',
      generateBundle() {
        // Publish the same text the game reads from the repository.
        this.emitFile({
          type: 'asset', fileName: 'LICENSE.txt',
          source: readFileSync(new URL('./LICENSE', import.meta.url)),
        });
      },
    },
  ],
}));
