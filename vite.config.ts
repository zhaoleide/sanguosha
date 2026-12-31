import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  publicDir: 'public/game',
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
});
