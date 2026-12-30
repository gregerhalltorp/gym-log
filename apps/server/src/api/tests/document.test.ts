import { expect, test } from 'bun:test';
import { API as WRITTEN } from '@trana/api';
import written from '@trana/api/openapi.json';
import { apiDocument } from '../document';
import { API, OLDEST } from '../versions';

test('packages/api/openapi.json is what the server does; if not: bun run api', () => {
  expect(JSON.parse(JSON.stringify(apiDocument()))).toEqual(written as object);
});

test('every address says what it’s called and that it needs a login', () => {
  const all = Object.values(apiDocument().paths ?? {}).flatMap((p) => [
    p.get,
    p.post,
    p.put,
    p.delete,
  ]);
  const used = all.filter((o) => o !== undefined);
  expect(used.length).toBeGreaterThan(3);
  for (const o of used)
    expect([typeof o.operationId, o.security]).toEqual(['string', [{ google: [] }]]);
});

test('the apps are built for the server’s number, and that one gets answers', () => {
  expect(WRITTEN).toBe(API);
  expect(OLDEST).toBeLessThanOrEqual(API);
});
