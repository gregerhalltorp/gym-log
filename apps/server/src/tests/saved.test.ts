// The addresses that answer from what's saved, through the whole server.

import { expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import { asRecords } from '../../scripts/as-records';
import { MemoryRecords } from '../records/memory';
import { createServer } from '../server';
import { MemoryStore } from '../store';

const id = '7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a01';
const session = (note: string, base: number) => ({
  kind: 'session' as const,
  id,
  base,
  data: {
    id,
    date: '2026-12-30',
    started: 1,
    updated: 1,
    program: 'squat-focus',
    programName: 'Squat focus',
    entries: [
      {
        slot: 's1',
        exercise: 'hack-squat',
        name: 'Hack squat',
        sets: [{ w: 50, r: 8 }],
        note,
        skipped: false,
      },
    ],
  },
});

async function setUp() {
  const records = new MemoryRecords();
  await records.save('me', [...asRecords(exampleData()), session('first', 0)], 0);
  let reads = 0;
  const { read } = records;
  records.read = (...a) => {
    reads++;
    return read.apply(records, a);
  };
  const start = (release: string) =>
    createServer({
      auth: async (t) => ({ id: t, email: `${t}@example.com` }),
      deleteLogin: async () => {},
      invited: ['me@example.com', 'you@example.com'],
      store: new MemoryStore(),
      records,
      ask: () => () => Promise.reject(new Error('not asked')),
      limits: { perPerson: 0, everybody: 0 },
      origins: ['https://app.example'],
      release,
    });
  const get = async (path: string, label = '', who = 'me', release = 'r1', body?: unknown) => {
    const res = await start(release)(
      new Request(`https://server.example/v1/${path}`, {
        ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        headers: {
          ...(body ? { 'content-type': 'application/json' } : {}),
          authorization: `Bearer ${who}`,
          origin: 'https://app.example',
          ...(label ? { 'if-none-match': label } : {}),
        },
      }),
    );
    const text = await res.text();
    return {
      status: res.status,
      label: res.headers.get('etag') ?? '',
      json: text ? JSON.parse(text) : null,
      res,
    };
  };
  const post = (path: string, body: unknown, who = 'me') => get(path, '', who, 'r1', body);
  return { records, get, post, reads: () => reads };
}

test('history and progress, only one’s own', async () => {
  const { get } = await setUp();
  expect((await get('history')).json.sessions[0].entries[0]).toMatchObject({ note: 'first' });
  expect((await get('progress/hack-squat')).json.points).toHaveLength(1);
  expect((await get('history', '', 'you')).json).toMatchObject({ sessions: [], programs: [] });
  expect(await get('progress/nothing')).toMatchObject({
    status: 404,
    json: { error: 'not-found' },
  });
  expect((await get('history?before=x')).status).toBe(400);
});

test('a workout added up, only one’s own', async () => {
  const { get } = await setUp();
  const { json, label } = await get(`sessions/${id}/summary`);
  expect(json).toMatchObject({ exercises: 1, sets: 1, skipped: 0, kg: 400 });
  expect(json.worked.muscles[0]).toMatchObject({ muscle: 'quads', sets: 1, step: 1, main: true });
  expect((await get(`sessions/${id}/summary`, label)).status).toBe(304);
  expect((await get(`sessions/${id}/summary`, '', 'you')).status).toBe(404);
  expect((await get('sessions/x/summary')).status).toBe(400);
});

test('the workouts, prepared: for one day, only one’s own', async () => {
  const { get } = await setUp();
  const { json, label } = await get('workouts?date=2026-12-30');
  expect(json.exercises['hack-squat'].last).toMatchObject([{ session: id, sets: [{ w: 50 }] }]);
  expect(json.next).toHaveLength(3);
  expect((await get('workouts?date=2026-12-30', label)).status).toBe(304);
  expect((await get('workouts?date=2026-12-31', label)).status).toBe(200); // up next can differ
  expect((await get('workouts?date=2026-12-30', '', 'you')).json.programs).toEqual([]);
  expect((await get('workouts')).status).toBe(400);
});

test('a program being edited: how long it takes and what it works, with one’s own exercises', async () => {
  const { post, records } = await setUp();
  const slots = [{ exercise: 'hack-squat', sets: 4, reps: '8–10', rest: '2 min' }];
  const { status, json } = await post('overview', { slots });
  expect(status).toBe(200);
  // 2 min to set up, and 4 × (10 reps of 4 s, and 2 min of rest), and 8 of warm-up
  expect(json.minutes).toBe(21);
  expect(json.worked.muscles[0]).toMatchObject({ muscle: 'quads', sets: 4 });
  expect(json.before).toBeNull();
  const was = (await post('overview', { slots: [], before: slots })).json.before;
  expect(was.minutes).toBe(json.minutes);
  expect(was.muscles[0].sets).toBe(json.worked.muscles[0].sets);
  expect((await post('overview', { slots: [] })).json.worked.muscles).toEqual([]);
  expect((await post('overview', { slots: [{ exercise: 'x' }] })).status).toBe(400);
  const mine = { ...exampleData().exercises['hack-squat']!, id: 'my-squat', name: 'My squat' };
  const before = (await records.version('me'))!;
  await records.save('me', [{ kind: 'exercise', id: mine.id, base: 0, data: mine }], 5);
  const own = { slots: [{ ...slots[0]!, exercise: mine.id }] };
  const { from } = (await post('overview', own)).json.worked.muscles[0];
  expect(from).toEqual([{ name: 'My squat', sets: 4 }]);
  expect((await post('overview', own, 'you')).json.worked.unknown).toEqual(['my-squat']);
  expect(await records.version('me')).toBe(before + 1); // only what was saved here
});

test('nothing has changed: says so without reading it all', async () => {
  const { get, reads, records } = await setUp();
  const first = await get('history');
  expect(first.res.headers.get('access-control-expose-headers')).toBe('etag');
  expect(reads()).toBe(1);
  expect(await get('history', first.label)).toMatchObject({ status: 304, json: null });
  expect(reads()).toBe(1);
  // Not after a change, another release, or for someone else
  await records.save('me', [session('second', (await records.version('me'))!)], 5);
  const second = await get('history', first.label);
  expect(second.json.sessions[0].entries[0].note).toBe('second');
  expect((await get('history', second.label, 'me', 'r2')).status).toBe(200);
  expect((await get('history', second.label, 'you')).status).toBe(200);
});

test('a deleted account gets nothing', async () => {
  const { get, records } = await setUp();
  const { label } = await get('history');
  await records.remove('me');
  expect((await get('history', label)).status).toBe(401);
});
