import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

export default defineConfig({
  // Relative paths, so the app works under the GitHub Pages sub-path (/gym-log/).
  base: './',
  resolve: {
    alias: {
      '@shared': src('shared'),
      '@features': src('features'),
    },
  },
  define: {
    // Set by the release workflow; local builds show "dev".
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION || 'dev'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
