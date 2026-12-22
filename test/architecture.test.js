// Checks the rules in docs/architecture.md by reading the source files.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const appFiles = walk('js').filter(f => f.endsWith('.js') && !f.endsWith('.test.js'));
const slices = fs.readdirSync(path.join(ROOT, 'js/features'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);

/** Relative imports of a JS file, resolved to repo paths. */
function importsOf(file) {
  const src = read(file), out = [];
  const re = /(?:^|[\s;])(?:import|export)\s+(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) if (m[1].startsWith('.')) out.push(rel(path.resolve(ROOT, path.dirname(file), m[1])));
  return out;
}
const sliceOf = f => (f.match(/^js\/features\/([^/]+)\//) || [])[1];

test('every slice has a public index.js', () => {
  for (const s of slices) assert.ok(fs.existsSync(path.join(ROOT, `js/features/${s}/index.js`)), s);
});

test('slices use other slices only through their index.js', () => {
  for (const f of appFiles) {
    const own = sliceOf(f);
    for (const imp of importsOf(f)) {
      const other = sliceOf(imp);
      if (other && other !== own) assert.equal(imp, `js/features/${other}/index.js`, `${f} imports ${imp}`);
    }
  }
});

test('shared code never imports from a slice', () => {
  for (const f of appFiles.filter(f => f.startsWith('js/shared/'))) {
    for (const imp of importsOf(f)) assert.ok(!imp.startsWith('js/features/'), `${f} imports ${imp}`);
  }
});

test('slice styles use the shared tokens, not their own colours', () => {
  const colour = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
  for (const f of walk('js/features').filter(f => f.endsWith('.css'))) {
    const values = [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/:([^;{}]*)/g)].map(m => m[1]);
    for (const v of values) assert.ok(!colour.test(v), `${f}: colour value "${v.trim()}"`);
  }
});

test('every slice stylesheet is linked from index.html', () => {
  const html = read('index.html');
  for (const f of walk('js/features').filter(f => f.endsWith('.css'))) assert.ok(html.includes(`href="${f}"`), f);
});

test('everything the app loads is in the service worker’s offline list', () => {
  const sw = read('sw.js');
  const shell = [...sw.slice(sw.indexOf('const SHELL')).split('];')[0].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const needed = new Set(['./', 'index.html', 'manifest.webmanifest']);
  const html = read('index.html');
  for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) if (!/^https?:/.test(m[1])) needed.add(m[1]);
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) needed.add(m[1]);
  for (const icon of JSON.parse(read('manifest.webmanifest')).icons) needed.add(icon.src);
  for (const m of html.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)) needed.add(m[1]);
  // Every module reachable from the entry script.
  const queue = ['js/app.js'];
  while (queue.length) {
    const f = queue.pop();
    if (needed.has(f) && f !== 'js/app.js') continue;
    needed.add(f);
    for (const imp of importsOf(f)) if (!needed.has(imp)) queue.push(imp);
  }
  for (const f of needed) assert.ok(shell.includes(f), `${f} is missing from SHELL in sw.js`);
  for (const f of shell) if (f !== './') assert.ok(fs.existsSync(path.join(ROOT, f)), `SHELL lists ${f}, which doesn't exist`);
});

test('every app file is reachable from the entry script (no leftovers)', () => {
  const seen = new Set(), queue = ['js/app.js'];
  while (queue.length) { const f = queue.pop(); if (seen.has(f)) continue; seen.add(f); queue.push(...importsOf(f)); }
  for (const f of appFiles) assert.ok(seen.has(f), `${f} isn't used by the app`);
});
