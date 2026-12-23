// Test setup (preloaded by bunfig.toml): a browser-like DOM via happy-dom, Solid's browser
// builds, and Solid's compiler for .tsx files, so component tests run under `bun test` like
// the app runs in `bun run dev`.
import { plugin } from 'bun';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { transform } from '@solidjs/compiler';
import { fileURLToPath } from 'node:url';

// A real-looking address: the router resolves link URLs against it.
GlobalRegistrator.register({ url: 'http://localhost/' });

// Filled in by Vite at build time (vite.config.ts); 'dev' as in the dev server.
(globalThis as { __APP_VERSION__?: string }).__APP_VERSION__ = 'dev';

plugin({
  name: 'solid-tsx',
  setup(build) {
    // Bun picks Solid's server build by default; use the browser one, in its development
    // flavour, which warns about reactive mistakes (as the dev server does).
    const builds: Record<string, string> = {
      'solid-js': 'solid-js/dist/solid.dev.js',
      '@solidjs/web': '@solidjs/web/dist/web.dev.js',
      '@solidjs/signals': '@solidjs/signals/dist/dev.js',
    };
    const modules = fileURLToPath(new URL('../node_modules/', import.meta.url));
    build.onResolve({ filter: /^(solid-js|@solidjs\/web|@solidjs\/signals)$/ }, ({ path }) => ({ path: modules + builds[path] }));
    build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => {
      const out = transform(await Bun.file(path).text(), { filename: path, generate: 'dom', dev: false });
      return { contents: out.code, loader: 'ts' };
    });
  },
});
