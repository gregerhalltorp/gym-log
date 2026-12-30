// Checks the rules in docs/architecture.md by reading the source files.

import { expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dir, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p: string) => fs.existsSync(path.join(ROOT, p));

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const isTest = (f: string) => /\.test\.tsx?$/.test(f);
const sourceFiles = walk('apps/web/src').filter(
  (f) => /\.tsx?$/.test(f) && !f.includes('/tests/') && !f.endsWith('.d.ts'),
);
const cssFiles = walk('apps/web/src').filter((f) => f.endsWith('.css'));
const slices = fs
  .readdirSync(path.join(ROOT, 'apps/web/src/features'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

/** Resolve an import specifier from `file` to a repo path (or null for packages). */
function resolve(file: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@trana/core/')) base = `packages/core/src/${spec.slice(12)}`;
  else if (spec.startsWith('@shared/')) base = `apps/web/src/shared/${spec.slice(8)}`;
  else if (spec.startsWith('@features/')) base = `apps/web/src/features/${spec.slice(10)}`;
  else if (spec.startsWith('.'))
    base = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`])
    if (exists(c) && fs.statSync(path.join(ROOT, c)).isFile()) return c;
  throw new Error(`${file}: can't resolve "${spec}"`);
}

/** What a file imports, as written; also import('…'). */
const specsOf = (file: string): string[] =>
  [
    ...read(file).matchAll(
      /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]|\bimport\('([^']+)'\)/g,
    ),
  ].map((m) => (m[1] ?? m[2])!);

/** Imports of a file: the specifier as written and the file it resolves to. */
function importsOf(file: string): { spec: string; target: string }[] {
  const out: { spec: string; target: string }[] = [];
  for (const spec of specsOf(file)) {
    const target = resolve(file, spec);
    if (target) out.push({ spec, target });
  }
  return out;
}
const sliceOf = (f: string) => f.match(/^apps\/web\/src\/features\/([^/]+)\//)?.[1];

const codeIn = (dir: string) => walk(dir).filter((f) => /\.tsx?$/.test(f));

test('core uses nothing else: no app and no packages', () => {
  for (const f of codeIn('packages/core/src').filter(
    // The check that every part's tests load (bunfig.toml) needs Bun's test functions.
    (f) => !f.includes('/tests/') && !f.endsWith('/testing/left-behind.ts'),
  ))
    for (const s of specsOf(f)) expect(s.startsWith('.'), `${f} imports ${s}`).toBe(true);
});

test('the app and the server know nothing about each other, only about core and the API between them', () => {
  for (const app of ['apps/web', 'apps/server']) {
    for (const f of codeIn(`${app}/src`))
      for (const s of specsOf(f)) {
        const fine = s.startsWith('.')
          ? path.posix.join(path.posix.dirname(f), s).startsWith(`${app}/`)
          : !s.startsWith('@trana/') || /^@trana\/(core\/|api$|api\/)/.test(s);
        expect(fine, `${f} imports ${s}`).toBe(true);
      }
  }
});

test('the server doesn’t use the description it’s the source of, except to compare', () => {
  for (const f of codeIn('apps/server/src').filter((f) => !f.includes('/tests/')))
    for (const s of specsOf(f)) expect(s.startsWith('@trana/api'), `${f} imports ${s}`).toBe(false);
});

test('test data stays in the tests', () => {
  for (const f of [
    ...sourceFiles,
    ...codeIn('apps/server/src'),
    ...codeIn('packages/core/src'),
  ].filter((f) => !/\/(tests|testing)\//.test(f)))
    for (const s of specsOf(f)) expect(s.endsWith('/testing'), `${f} imports ${s}`).toBe(false);
});

test('tests are in a tests/ folder next to what they test', () => {
  for (const f of [
    ...walk('apps/web/src'),
    ...walk('apps/web/scripts'),
    ...walk('apps/server/src'),
    ...walk('apps/server/scripts'),
    ...walk('packages/core/src'),
  ].filter(isTest))
    expect(f).toMatch(/\/tests\/[^/]+$/);
});

test('every slice has a public index.ts', () => {
  for (const s of slices) expect(exists(`apps/web/src/features/${s}/index.ts`), s).toBe(true);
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
    for (const { spec } of importsOf(f))
      expect(spec.startsWith(`@features/${own}`), `${f} imports ${spec}`).toBe(false);
  }
});

test('shared code never imports from a slice', () => {
  for (const f of sourceFiles.filter((f) => f.startsWith('apps/web/src/shared/'))) {
    for (const { spec, target } of importsOf(f))
      expect(target.startsWith('apps/web/src/features/'), `${f} imports ${spec}`).toBe(false);
  }
});

test('only the shell uses the router; slices navigate through ctx', () => {
  for (const f of sourceFiles.filter(
    (f) => f.startsWith('apps/web/src/features/') || f.startsWith('apps/web/src/shared/'),
  )) {
    for (const { spec } of importsOf(f))
      expect(spec.startsWith('@solidjs/router'), `${f} imports the router`).toBe(false);
  }
});

test('every token used in the styles exists', () => {
  const defined = new Set(
    [...read('apps/web/src/styles/base.css').matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]),
  );
  for (const f of cssFiles)
    for (const m of read(f).matchAll(/var\((--[a-z0-9-]+)/g))
      expect(defined.has(m[1]), `${f}: ${m[1]} isn't defined in base.css`).toBe(true);
});

test('slice styles use the shared tokens, not their own colours', () => {
  const colour = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
  for (const f of cssFiles.filter((f) => f.startsWith('apps/web/src/features/'))) {
    const values = [
      ...read(f)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .matchAll(/:([^;{}]*)/g),
    ].map((m) => m[1]!);
    for (const v of values) expect(colour.test(v), `${f}: colour value "${v.trim()}"`).toBe(false);
  }
});

test('each slice stylesheet is imported by its own slice', () => {
  for (const css of cssFiles.filter((f) => f.startsWith('apps/web/src/features/'))) {
    const owners = sourceFiles.filter(
      (f) => sliceOf(f) === sliceOf(css) && importsOf(f).some((i) => i.target === css),
    );
    expect(owners.length, `${css} isn't imported by its slice`).toBeGreaterThan(0);
  }
});

/** Every file reached by following imports from `entries`. */
function reached(...entries: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = entries;
  while (queue.length) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    if (f.endsWith('.ts') || f.endsWith('.tsx')) queue.push(...importsOf(f).map((i) => i.target));
  }
  return seen;
}

test('every source file and stylesheet is used by the app (no leftovers)', () => {
  // Start where the page does: the script index.html loads.
  const entry = read('apps/web/index.html').match(/<script type="module" src="\/([^"]+)"/)?.[1];
  expect(entry, 'index.html loads no module script').toBeDefined();
  const seen = reached(`apps/web/${entry}`);
  const typeOnly = new Set(['apps/web/src/shared/types.ts', 'apps/web/src/shared/context.ts']);
  for (const f of [...sourceFiles, ...cssFiles])
    if (!typeOnly.has(f)) expect(seen.has(f), `${f} isn't used by the app`).toBe(true);
});
