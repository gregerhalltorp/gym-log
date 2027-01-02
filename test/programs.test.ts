// Programs are changed on the server, and the log on the phone follows: the app's own code
// against the real server, both in memory.

import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { MemoryRecords } from '../apps/server/src/records/memory';
import { createServer } from '../apps/server/src/server';
import { MemoryStore } from '../apps/server/src/store';
import { type Api, createApi } from '../apps/web/src/features/account/api';
import { createLatest, type Latest } from '../apps/web/src/features/latest/latest';
import * as E from '../apps/web/src/features/programs/editor';
import { createSaving, type Saving } from '../apps/web/src/features/saving/saving';
import { clone } from '../packages/core/src/data';
import { exampleData } from '../packages/core/src/testing';
import type { Data } from '../packages/core/src/types';

// Put in by the web app's build, which this doesn't go through.
beforeAll(() => {
  Object.assign(globalThis, { __APP_VERSION__: 'test' });
});
afterAll(() => {
  Reflect.deleteProperty(globalThis, '__APP_VERSION__');
});

let data: Data;
let latest: Latest;
let saving: Saving;
const surprises: unknown[] = [];
beforeEach(async () => {
  data = exampleData();
  surprises.length = 0;
  const server = createServer({
    auth: async (t) => ({ id: t, email: `${t}@example.com` }),
    deleteLogin: async () => {},
    invited: ['me@example.com'],
    store: new MemoryStore(),
    records: new MemoryRecords(),
    ask: () => () => Promise.reject(new Error('not asked')),
    limits: { perPerson: 0, everybody: 0 },
    origins: [],
  });
  const api: Api = createApi({ token: async () => 'me', onOutdated: () => {}, fetch: server });
  const kept = new Map<string, string>();
  const storage = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
  const email = () => 'me@example.com';
  saving = createSaving({
    api,
    email,
    data: () => data,
    catchUp: () => {},
    change(fn) {
      const next = clone(data);
      fn(next);
      data = next;
      return true;
    },
    replace: (next) => {
      data = next;
    },
    storage,
    random: () => 'mark',
    now: Date.now,
    alone: (work) => work(),
    show: () => {},
    log: (what, e) => void surprises.push([what, e]),
    onLoginOver: () => void surprises.push('logged out'),
    onReplaced: (names) => void surprises.push(names),
  });
  latest = createLatest({ api, email, storage, sendAll: () => saving.send(), now: Date.now });
  await saving.run();
  await saving.yes();
});

async function list(): Promise<E.OwnProgram[]> {
  const a = await latest.ask(E.PROGRAMS, E.getPrograms);
  return a.is === 'there' ? a.data.programs : [];
}
const find = async (id: string) => (await list()).find((p) => p.id === id)!;

test('what’s saved on the server is on the phone at once, and is what the server prepares from', async () => {
  const p = await find('squat-focus');
  p.name = 'Legs';
  E.addSlot(p, 'push-ups');
  expect(await latest.change(E.saving(p))).toEqual({
    is: 'there',
    data: { programs: ['squat-focus'] },
  });
  const mine = data.programs['squat-focus']!;
  expect([mine.name, mine.slots.at(-1)]).toMatchObject([
    'Legs',
    { id: 's7', exercise: 'push-ups' },
  ]);
  // Nothing of it is sent back as if it had been changed here.
  expect(await saving.unsent()).toBe(0);
  expect((await find('squat-focus')).version).toBeGreaterThan(p.version);
  expect(await latest.change(E.saving(p))).toEqual({ is: 'no', why: 'changed' });
  expect(surprises).toEqual([]);
});

test('an exercise made just now can be used right away', async () => {
  const own = { ...data.exercises['plank']!, id: 'my-plank', name: 'My plank' };
  data = { ...data, exercises: { ...data.exercises, 'my-plank': own } };
  const draft = { programs: {} as E.Draft['programs'], saved: {} };
  const fresh = draft.programs[E.addProgram(draft.programs)]!;
  E.addSlot(fresh, 'my-plank');
  const a = await latest.change(E.saving(fresh));
  expect(a).toEqual({ is: 'there', data: { programs: ['new-program'] } });
  expect(data.programs['new-program']!.slots[0]!.exercise).toBe('my-plank');
  expect(surprises).toEqual([]);
});

test('archive, go back after a change, delete and undo', async () => {
  await latest.change(E.archiving('squat-focus', true));
  expect(data.programs['squat-focus']!.archived).toBe(true);
  const was = await find('hinge-focus');
  await latest.change((api) =>
    api.PUT('/v1/programs/{program}', {
      params: { path: { program: was.id } },
      body: { name: 'Short', slots: [], version: was.version, wish: 'shorter' },
    }),
  );
  expect(data.programs['hinge-focus']!.previous!.wish).toBe('shorter');
  await latest.change(E.settling('hinge-focus', true));
  expect(data.programs['hinge-focus']).toMatchObject({ name: 'Hinge focus', slots: was.slots });
  await latest.change(E.deleting('hinge-focus'));
  expect(data.programs['hinge-focus']).toBeUndefined();
  await latest.change(E.puttingBack(was));
  expect((await list()).map((p) => p.name)).toEqual([
    'Squat focus',
    'Hinge focus',
    'Strength and carries',
  ]);
  expect(surprises).toEqual([]);
});
