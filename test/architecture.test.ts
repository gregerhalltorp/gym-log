// Checks the rules in docs/architecture.md by reading the source files.

import { test, expect } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dir, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p: string) => fs.existsSync(path.join(ROOT, p));

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const isTest = (f: string) => /\.test\.tsx?$/.test(f);
const sourceFiles = walk('src').filter(f => /\.tsx?$/.test(f) && !f.includes('/tests/') && !f.endsWith('.d.ts'));
const cssFiles = walk('src').filter(f => f.endsWith('.css'));
const slices = fs.readdirSync(path.join(ROOT, 'src/features'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);

/** Resolve an import specifier from `file` to a repo path (or null for packages). */
function resolve(file: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@shared/')) base = `src/shared/${spec.slice(8)}`;
  else if (spec.startsWith('@features/')) base = `src/features/${spec.slice(10)}`;
  else if (spec.startsWith('.')) base = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) if (exists(c) && fs.statSync(path.join(ROOT, c)).isFile()) return c;
  throw new Error(`${file}: can't resolve "${spec}"`);
}

/** Imports of a file: the specifier as written and the file it resolves to. */
function importsOf(file: string): { spec: string; target: string }[] {
  const out: { spec: string; target: string }[] = [];
  const re = /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
  for (const m of read(file).matchAll(re)) {
    const spec = m[1]!, target = resolve(file, spec);
    if (target) out.push({ spec, target });
  }
  return out;
}
const sliceOf = (f: string) => f.match(/^src\/features\/([^/]+)\//)?.[1];

test('tests are in a tests/ folder next to what they test', () => {
  for (const f of [...walk('src'), ...walk('scripts'), ...walk('server')].filter(isTest)) expect(f).toMatch(/\/tests\/[^/]+$/);
});

test('every slice has a public index.ts', () => {
  for (const s of slices) expect(exists(`src/features/${s}/index.ts`), s).toBe(true);
});

test('slices use other slices only through @features/<slice>', () => {
  for (const f of sourceFiles) {
    const own = sliceOf(f);
    for (const { spec, target } of importsOf(f)) {
      const other = sliceOf(target);
      if (!other || other === own) continue;
      expect(`${f} imports ${spec}`).toBe(`${f} imports @features/${other}`);
    }
  }
});

test('inside a slice, files import each other with relative paths', () => {
  for (const f of sourceFiles) {
    const own = sliceOf(f);
    if (!own) continue;
    for (const { spec } of importsOf(f)) expect(spec.startsWith(`@features/${own}`), `${f} imports ${spec}`).toBe(false);
  }
});

test('shared code never imports from a slice', () => {
  for (const f of sourceFiles.filter(f => f.startsWith('src/shared/'))) {
    for (const { spec, target } of importsOf(f)) expect(target.startsWith('src/features/'), `${f} imports ${spec}`).toBe(false);
  }
});

test('only the shell uses the router; slices navigate through ctx', () => {
  for (const f of sourceFiles.filter(f => f.startsWith('src/features/') || f.startsWith('src/shared/'))) {
    for (const { spec } of importsOf(f)) expect(spec.startsWith('@solidjs/router'), `${f} imports the router`).toBe(false);
  }
});

test('every token used in the styles exists', () => {
  const defined = new Set([...read('src/styles/base.css').matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]));
  for (const f of cssFiles) for (const m of read(f).matchAll(/var\((--[a-z0-9-]+)/g)) expect(defined.has(m[1]), `${f}: ${m[1]} isn't defined in base.css`).toBe(true);
});

test('slice styles use the shared tokens, not their own colours', () => {
  const colour = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
  for (const f of cssFiles.filter(f => f.startsWith('src/features/'))) {
    const values = [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/:([^;{}]*)/g)].map(m => m[1]!);
    for (const v of values) expect(colour.test(v), `${f}: colour value "${v.trim()}"`).toBe(false);
  }
});

test('each slice stylesheet is imported by its own slice', () => {
  for (const css of cssFiles.filter(f => f.startsWith('src/features/'))) {
    const owners = sourceFiles.filter(f => sliceOf(f) === sliceOf(css) && importsOf(f).some(i => i.target === css));
    expect(owners.length, `${css} isn't imported by its slice`).toBeGreaterThan(0);
  }
});

/** Every file reached by following imports from `entries`. */
function reached(...entries: string[]): Set<string> {
  const seen = new Set<string>(), queue = entries;
  while (queue.length) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    if (f.endsWith('.ts') || f.endsWith('.tsx')) queue.push(...importsOf(f).map(i => i.target));
  }
  return seen;
}

test('the app knows nothing about the server’s code, and the server uses the app’s only through public APIs', () => {
  const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const f of sourceFiles) expect(read(f), f).not.toMatch(/from '[^']*server\//);
  for (const f of walk('server').filter(f => f.endsWith('.ts') && !f.includes('/tests/'))) expect(read(f), f).not.toMatch(/from '(?:[^']*\/src\/|@features\/[^']+\/)/);
});

test('program generation runs outside the browser: no screens or stylesheets', () => {
  expect([...reached('src/features/generate/index.ts')].filter(f => /\.(tsx|css)$/.test(f))).toEqual([]);
});

test('every source file and stylesheet is used by the app (no leftovers)', () => {
  // Start where the page does: the script index.html loads.
  const entry = read('index.html').match(/<script type="module" src="\/([^"]+)"/)?.[1];
  expect(entry, 'index.html loads no module script').toBeDefined();
  // The generate slice has no screen yet; remove it here when the app uses it (docs/program-generation.md).
  const seen = reached(entry!, 'src/features/generate/index.ts');
  const typeOnly = new Set(['src/shared/types.ts', 'src/shared/context.ts']);
  for (const f of [...sourceFiles, ...cssFiles]) if (!typeOnly.has(f)) expect(seen.has(f), `${f} isn't used by the app`).toBe(true);
});
