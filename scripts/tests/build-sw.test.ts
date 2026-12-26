import { test, expect } from 'bun:test';
import fs from 'node:fs';
import { swSource } from '../build-sw';

const template = fs.readFileSync('src/service-worker/sw.js', 'utf8');

test('fills in the version and the offline list', () => {
  const out = swSource(template, ['assets/index-abc.js', 'index.html', 'sw.js'], 'v2.1.0');
  expect(out).toContain(`const VERSION = 'gym-log-' + "v2.1.0";`);
  expect(out).toContain('"./"');
  expect(out).toContain('"assets/index-abc.js"');
  expect(out).not.toContain('"sw.js"');
  expect(out).not.toContain('__SHELL__');
  expect(out).not.toContain('__APP_VERSION__');
});

test('refuses a template without placeholders', () => {
  expect(() => swSource('const SHELL = [];', [], 'dev')).toThrow();
});
