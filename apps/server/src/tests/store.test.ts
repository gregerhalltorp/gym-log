import { afterEach, describe, expect, test } from 'bun:test';
import type { Firestore } from '@google-cloud/firestore';
import type { Reply } from '../api/schemas';
import { FirestoreStore } from '../firestore-store';
import { DAY, GIVE_UP, KEEP, MemoryStore, type Store } from '../store';
import { databases, hasEmulator } from './emulator';

// Both stores have to do the same. Firestore's part needs its emulator, which runs on GitHub.
const kinds: [string, () => Store][] = [['in memory', () => new MemoryStore()]];
const firestore = databases('test');
if (hasEmulator) kinds.push(['in Firestore', () => new FirestoreStore(firestore.empty())]);
afterEach(() => firestore.cleanUp());

const now = Date.UTC(2026, 11, 28, 12);
const limits = { perPerson: 2, everybody: 3 };
const done: Reply = {
  status: 'done',
  kind: 'programs',
  answer: { programs: [], summary: 'x', missing: [] },
  minutes: [],
  worked: { scale: [], muscles: [], unknown: [] },
  warnings: ['w'],
};
const none: Reply = { status: 'failed', reason: 'unavailable' };

for (const [name, make] of kinds)
  describe(`the store ${name}`, () => {
    test('a question is new once, and then has a result for a week', async () => {
      const s = make();
      expect(await s.result('u', 'a', now)).toBeNull();
      expect(await s.begin('u', 'a', limits, now)).toBe('new');
      expect(await s.begin('u', 'a', limits, now)).toEqual({ status: 'working' });
      await s.finish('u', 'a', done, now);
      expect(await s.begin('u', 'a', limits, now)).toEqual(done);
      expect(await s.result('u', 'a', now + KEEP)).toEqual(done);
      expect(await s.result('u', 'a', now + KEEP + 1)).toBeNull();
      expect(await s.result('other', 'a', now)).toBeNull();
    });
    test('limits per person and for everybody, and again the next day', async () => {
      const s = make();
      expect([
        await s.begin('u', 'a', limits, now),
        await s.begin('u', 'b', limits, now),
        await s.begin('u', 'c', limits, now),
      ]).toEqual(['new', 'new', 'too-many-today']);
      expect([await s.begin('v', 'a', limits, now), await s.begin('v', 'b', limits, now)]).toEqual([
        'new',
        'busy-today',
      ]);
      expect(await s.begin('u', 'c', limits, now + DAY)).toBe('new');
    });
    test('no answer is given back to the day it was counted on, and may be asked again', async () => {
      const s = make();
      const late = Date.UTC(2026, 11, 28, 23, 59);
      const one = { perPerson: 1, everybody: 1 };
      expect(await s.begin('u', 'a', one, late)).toBe('new');
      await s.finish('u', 'a', none, late + 120_000);
      expect(await s.begin('u', 'b', one, late)).toBe('new');
      expect(await s.begin('u', 'a', one, late + 120_000)).toBe('new');
    });
    test('a server that disappeared gave no answer', async () => {
      const s = make();
      await s.begin('u', 'a', limits, now);
      expect(await s.result('u', 'a', now + GIVE_UP + 1)).toEqual(none);
    });
    test('two at the same time can’t both take the last one', async () => {
      const s = make();
      const all = await Promise.all(
        ['a', 'b', 'c', 'd'].map((id) => s.begin('u', id, limits, now)),
      );
      expect(all.filter((r) => r === 'new').length).toBe(2);
    }, 20_000);
    test('usage adds up', async () => {
      const s = make();
      await s.addUsage('u', { model: 'claude-x', input: 100, output: 10 }, now);
      await s.addUsage('u', { model: 'claude-x', input: 5, output: 1 }, now);
      if (s instanceof MemoryStore)
        expect([...s.usage.values()]).toEqual([{ input: 105, output: 11 }]);
      else
        expect(
          (
            await (s as unknown as { db: Firestore }).db.doc('usage/2026-12_u_claude-x').get()
          ).data(),
        ).toMatchObject({ user: 'u', month: '2026-12', input: 105, output: 11 });
    });
    test('forgetting someone takes their results and usage, not anyone else’s', async () => {
      const s = make();
      for (const u of ['u', 'u2']) {
        await s.begin(u, 'a', limits, now);
        await s.finish(u, 'a', done, now);
        await s.addUsage(u, { model: 'claude-x', input: 1, output: 1 }, now);
      }
      await s.forget('u');
      expect([await s.result('u', 'a', now), await s.result('u2', 'a', now)]).toEqual([null, done]);
    });
  });
