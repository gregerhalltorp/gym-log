import { expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import { PRIVACY_KEEPING } from '@trana/core/programs';
import { exampleData } from '@trana/core/testing';
import type { SaveBody } from '../../api/schemas';
import { MemoryRecords } from '../../records/memory';
import { createServer } from '../../server';
import { MemoryStore } from '../../store';

function setUp() {
  const deleted: string[] = [];
  const server = createServer({
    auth: async (t) => ({ id: t, email: `${t}@example.com` }),
    deleteLogin: async (user) => {
      deleted.push(user);
    },
    invited: ['me@example.com', 'you@example.com'],
    store: new MemoryStore(),
    records: new MemoryRecords(),
    ask: () => () => Promise.reject(new Error('not asked')),
    limits: { perPerson: 0, everybody: 0 },
    origins: [],
  });
  const remove = (who: string) =>
    server(
      new Request('https://server.example/v1/me', {
        method: 'DELETE',
        headers: { authorization: `Bearer ${who}` },
      }),
    );
  const call = async (who: string | null, query = '', body?: unknown) => {
    const res = await server(
      new Request(`https://server.example/v1/records${query}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(who ? { authorization: `Bearer ${who}` } : {}),
          'content-type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
    );
    return { status: res.status, json: (await res.json()) as any };
  };
  const save = (who: string, ...changes: unknown[]) =>
    call(who, '', { privacy: PRIVACY_KEEPING, changes });
  return { call, save, remove, deleted };
}
const legs = { id: 'legs', name: 'Legs', order: 1, slots: [], archived: false };
const change = { kind: 'program', id: 'legs', base: 0, data: legs };

test('save and fetch, and only one’s own', async () => {
  const { call, save } = setUp();
  expect((await save('me', change)).json).toEqual({ results: [{ saved: true, version: 1 }] });
  expect((await call('me')).json.records[0].data).toEqual(legs);
  expect((await call('me', '?since=1')).json.records).toEqual([]);
  expect((await call('you')).json.records).toEqual([]);
  // Saying that you're someone else doesn't help.
  const lie = { privacy: PRIVACY_KEEPING, user: 'me', changes: [{ ...change, user: 'me' }] };
  await call('you', '?user=me', {
    ...lie,
    changes: [{ ...change, data: { ...legs, name: 'Ha' } }],
  });
  expect((await call('me')).json.records[0].data.name).toBe('Legs');
  expect((await call('you', '?user=me')).json.records[0].data.name).toBe('Ha');
});

test('not without a login, an invitation, and yes to being kept', async () => {
  const { call, save } = setUp();
  expect((await call(null)).status).toBe(401);
  expect((await save('stranger', change)).status).toBe(403);
  const old = await call('me', '', { privacy: PRIVACY_KEEPING - 1, changes: [change] });
  expect([old.status, old.json.error]).toEqual([403, 'privacy']);
  expect((await call('me')).json.records).toEqual([]);
});

test('has to be in our form, and nothing is saved if one of them isn’t', async () => {
  const { call, save } = setUp();
  const date = { kind: 'session', id: '2026-12-30_legs', base: 0, data: null };
  const other = { ...change, id: 'arms' };
  const limit = { kind: 'limit', id: 'joint:knee', base: 0 };
  const hip = { ...limit, data: { on: { joint: 'hip' }, level: 'avoid', note: '' } };
  for (const bad of [date, other, hip, { ...change, kind: 'user' }, { ...change, base: -1 }]) {
    const r = await save('me', change, bad);
    expect([r.status, r.json.error]).toEqual([400, 'bad-request']);
  }
  expect((await call('me', '?since=x')).status).toBe(400);
  expect((await call('me')).json.records).toEqual([]);
});

test('everything the app can have gets through as it was, notes too', async () => {
  const { call, save } = setUp();
  const d = exampleData();
  const hack = { ...newData().exercises['hack-squat']!, notes: 'Seat 4', feels: 'works' };
  const changes: SaveBody['changes'] = [
    ...Object.values(d.programs).map((p) => ({
      kind: 'program' as const,
      id: p.id,
      base: 0,
      data: { ...p, previous: { name: 'Old', slots: p.slots, wish: 'shorter', at: 1 } },
    })),
    { kind: 'exercise', id: 'hack-squat', base: 0, data: hack as never },
    { kind: 'exercise', id: 'plank', base: 0, data: null },
    {
      kind: 'limit',
      id: 'position:hanging',
      base: 0,
      data: { on: { position: 'hanging' }, level: 'careful', note: 'ok warm', until: '2027-01-15' },
    },
    {
      kind: 'settings',
      id: 'settings',
      base: 0,
      data: { privacy: { version: 2, at: 1 }, notLimits: ['kneeling'] },
    },
  ];
  expect((await save('me', ...changes)).status).toBe(200);
  const { records } = (await call('me')).json;
  expect(records.map((r: any) => r.data)).toEqual(changes.map((c) => c.data));
});

test('deleting the account: everything of theirs, nothing of anyone else’s, and it stays gone', async () => {
  const { call, save, remove, deleted } = setUp();
  await save('me', change);
  await save('you', change);
  expect((await remove('me')).status).toBe(200);
  expect(deleted).toEqual(['me']);
  // Another phone, still logged in for a while, can't put it back.
  for (const r of [await call('me'), await save('me', change)])
    expect([r.status, r.json.error]).toEqual([401, 'login']);
  expect((await call('you')).json.records).toHaveLength(1);
  expect((await remove('me')).status).toBe(200); // the reply got lost: asked again
});
