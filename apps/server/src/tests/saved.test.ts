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
  const get = async (path: string, label = '', who = 'me', release = 'r1') => {
    const res = await start(release)(
      new Request(`https://server.example/v1/${path}`, {
        headers: {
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
  return { records, get, reads: () => reads };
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
