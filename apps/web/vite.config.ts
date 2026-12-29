import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [solid()],
  // Relative paths, so the app works under the GitHub Pages sub-path (/gym-log/).
  base: './',
  resolve: {
    // Import aliases (@shared/…, @features/…) come from "paths" in tsconfig.json, the one
    // list that TypeScript, Bun's tests and Vite all read.
    tsconfigPaths: true,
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
