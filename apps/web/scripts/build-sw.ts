// After `vite build`: write dist/sw.js from the service worker template, with the app version
// and the list of every built file to keep for offline use.
// Run by `bun run build`; the version comes from APP_VERSION (set by the release workflow).

import fs from 'node:fs';
import path from 'node:path';

const TEMPLATE = 'src/service-worker/sw.js';
const DIST = 'dist';

/** Every file under `dir`, as paths relative to it, sorted. */
export function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(path.relative(dir, p).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/** The service worker source: the template with the version and the offline list filled in. */
export function swSource(template: string, files: string[], version: string): string {
  for (const p of ['__APP_VERSION__', '__SHELL__'])
    if (!template.includes(p)) throw new Error(`${TEMPLATE} has no ${p} placeholder`);
  const shell = ['./', ...files.filter((f) => f !== 'sw.js')];
  return template
    .replace('__APP_VERSION__', JSON.stringify(version))
    .replace('__SHELL__', JSON.stringify(shell, null, 2));
}

if (import.meta.main) {
  const version = process.env.APP_VERSION || 'dev';
  const files = listFiles(DIST);
  fs.writeFileSync(
    path.join(DIST, 'sw.js'),
    swSource(fs.readFileSync(TEMPLATE, 'utf8'), files, version),
  );
  console.log(`dist/sw.js: version ${version}, ${files.length} files for offline use`);
}
