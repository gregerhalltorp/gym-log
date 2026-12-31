import { afterEach, describe, expect, test } from 'bun:test';
import type { Firestore } from '@google-cloud/firestore';
import { newData } from '@trana/core/catalogue';
import type { RecordChange } from '../../api/schemas';
import { DAY } from '../../store';
import { databases, hasEmulator } from '../../tests/emulator';
import { FirestoreRecords } from '../firestore';
import { MemoryRecords } from '../memory';

// Both stores have to do the same. Firestore's part needs its emulator, which runs on GitHub.
const kinds: [string, () => MemoryRecords | FirestoreRecords][] = [
  ['in memory', () => new MemoryRecords()],
];
const firestore = databases('records');
if (hasEmulator) kinds.push(['in Firestore', () => new FirestoreRecords(firestore.empty())]);
afterEach(() => firestore.cleanUp());

const now = Date.UTC(2026, 11, 30, 12);
const program = (id: string, name: string, base = 0): RecordChange => ({
  kind: 'program',
  id,
  base,
  data: { id, name, order: 1, slots: [], archived: false },
});
const session = (id: string, note: string, updated: number, base = 0): RecordChange => ({
  kind: 'session',
  id,
  base,
  data: {
    id,
    date: '2026-12-30',
    started: now,
    updated,
    program: 'legs',
    programName: 'Legs',
    entries: [
      {
        slot: 's1',
        exercise: 'hack-squat',
        name: 'Hack squat',
        sets: [
          { w: 52.5, r: 8 },
          { w: 52.5, r: null },
        ],
        note,
        skipped: false,
      },
    ],
  },
});
type Records = MemoryRecords | FirestoreRecords;
/** For accounts that are there. */
const since = async (s: Records, user: string, version: number, most: number) =>
  (await s.since(user, version, most))!;
const save = async (s: Records, user: string, changes: RecordChange[], at: number) =>
  (await s.save(user, changes, at))!;
const [a, b] = ['7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a01', '7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a02'];

for (const [name, make] of kinds)
  describe(`records ${name}`, () => {
    test('what’s saved comes back, and only what’s new since last time', async () => {
      const s = make();
      expect(await since(s, 'u', 0, 10)).toEqual({
        records: [],
        version: 0,
        more: false,
        fresh: false,
      });
      const first = await save(s, 'u', [program('legs', 'Legs'), session(a, 'heavy', now)], now);
      expect(first.results).toEqual([
        { saved: true, version: 1 },
        { saved: true, version: 2 },
      ]);
      const all = await since(s, 'u', 0, 10);
      expect([all.version, all.records.map((r) => [r.kind, r.id, r.version])]).toEqual([
        2,
        [
          ['program', 'legs', 1],
          ['session', a, 2],
        ],
      ]);
      expect(all.records[1]!.data).toEqual(session(a, 'heavy', now).data as never);
      await s.save('u', [program('legs', 'Leg day', 1)], now);
      const later = await since(s, 'u', all.version, 10);
      expect(later.records.map((r) => [r.id, r.version])).toEqual([['legs', 3]]);
      expect(await since(s, 'u', 3, 10)).toEqual({
        records: [],
        version: 3,
        more: false,
        fresh: false,
      });
    });

    test('sending the same thing again changes nothing', async () => {
      const s = make();
      await s.save('u', [session(a, 'x', now)], now);
      expect((await save(s, 'u', [session(a, 'x', now)], now)).results).toEqual([
        { saved: true, version: 1 },
      ]);
      expect((await since(s, 'u', 0, 10)).version).toBe(1);
      expect(await s.replaced('u')).toEqual([]);
    });

    test('someone who missed a change doesn’t overwrite it', async () => {
      const s = make();
      await s.save('u', [program('legs', 'Legs')], now);
      await s.save('u', [program('legs', 'From the iPhone', 1)], now);
      const [r] = (await save(s, 'u', [program('legs', 'From the Android', 1)], now)).results;
      expect([r!.saved, r!.version, r!.newer?.data]).toMatchObject([
        false,
        2,
        { name: 'From the iPhone' },
      ]);
      expect((await since(s, 'u', 0, 10)).records[0]!.data).toMatchObject({
        name: 'From the iPhone',
      });
    });

    test('two workouts are two workouts, also of the same program on the same day', async () => {
      const s = make();
      await s.save('u', [session(a, 'phone one', now)], now);
      await s.save('u', [session(b, 'phone two', now)], now);
      expect((await since(s, 'u', 0, 10)).records.map((r) => r.id)).toEqual([a, b]);
    });

    test('the same workout changed in two places: the last edited stays, the other is put aside', async () => {
      const s = make();
      const note = async () => {
        const [r] = (await since(s, 'u', 0, 10)).records;
        return r?.kind === 'session' && r.data?.entries[0]?.note;
      };
      const aside = async () => JSON.stringify((await s.replaced('u')).map((r) => r.record.data));
      await s.save('u', [session(a, 'first', now)], now);
      await s.save('u', [session(a, 'corrected', now + 2000, 1)], now + 5000);
      const [older] = (await save(s, 'u', [session(a, 'older', now + 1000, 1)], now + 5000))
        .results;
      expect([older!.saved, await note()]).toEqual([false, 'corrected']);
      expect(await aside()).toContain('older');
      const [last] = (await save(s, 'u', [session(a, 'last', now + 3000, 1)], now + 5000)).results;
      expect([last!.saved, await note()]).toEqual([true, 'last']);
      expect(await aside()).toContain('corrected');
      expect((await s.replaced('u'))[0]!.expires).toEqual(new Date(now + 5000 + 30 * DAY));
    });

    test('deleted leaves a mark, and an old phone doesn’t bring it back', async () => {
      const s = make();
      await s.save('u', [session(a, 'x', now), program('legs', 'Legs')], now);
      const gone = [
        { kind: 'session', id: a, base: 1, data: null },
        { kind: 'program', id: 'legs', base: 2, data: null },
      ] satisfies RecordChange[];
      expect((await save(s, 'u', gone, now)).results.map((r) => r.saved)).toEqual([true, true]);
      expect((await since(s, 'u', 2, 10)).records.map((r) => r.data)).toEqual([null, null]);
      const back = [session(a, 'edited', now + 1000, 1), program('legs', 'Mine', 2)];
      expect((await save(s, 'u', back, now + 2000)).results.map((r) => r.saved)).toEqual([
        false,
        false,
      ]);
      expect(await s.replaced('u')).toHaveLength(1); // the workout that was edited isn't thrown away
    });

    test('a lot is fetched in parts, without missing any', async () => {
      const s = make();
      await s.save(
        'u',
        Array.from({ length: 5 }, (_, i) => program(`p${i}`, 'P')),
        now,
      );
      const got: string[] = [];
      let version = 0;
      for (let more = true; more; ) {
        const r = await since(s, 'u', version, 2);
        got.push(...r.records.map((x) => x.id));
        ({ version, more } = r);
      }
      expect(got).toEqual(['p0', 'p1', 'p2', 'p3', 'p4']);
    });

    test('a phone that’s ahead of the server starts over', async () => {
      const s = make();
      await s.save('u', [program('legs', 'Legs')], now);
      const r = await since(s, 'u', 512, 10);
      expect([r.fresh, r.version, r.records.length]).toEqual([true, 1, 1]);
    });

    test('some kinds can be read by themselves, deleted ones marked', async () => {
      const s = make();
      await save(s, 'me', [session(a, 'x', now), program('legs', 'Legs'), program('b', 'B')], now);
      await save(s, 'me', [{ kind: 'program', id: 'b', base: 3, data: null }], now);
      await save(s, 'me', [{ kind: 'settings', id: 'settings', base: 0, data: {} }], now);
      const read = async (user: string, ...kinds: Parameters<Records['read']>[1]) =>
        (await s.read(user, kinds))?.map((r) => `${r.kind} ${r.id} ${r.data ? 'here' : 'gone'}`);
      expect((await read('me', 'program', 'settings'))?.sort()).toEqual([
        'program b gone',
        'program legs here',
        'settings settings here',
      ]);
      expect(await read('me', 'session')).toEqual([`session ${a} here`]);
      expect(await read('me', 'limit')).toEqual([]);
      expect(await read('you', 'program')).toEqual([]);
      expect([await s.version('me'), await s.version('you')]).toEqual([5, 0]);
      await s.remove('me', now);
      expect(await s.read('me', ['program'])).toBeNull();
      expect(await s.version('me')).toBeNull();
    });
    test('nobody sees or changes anyone else’s', async () => {
      const s = make();
      await s.save('u', [program('legs', 'Mine')], now);
      expect((await since(s, 'v', 0, 10)).records).toEqual([]);
      const theirs = [
        program('legs', 'Theirs', 1),
        { kind: 'program', id: 'x', base: 0, data: null },
      ];
      await s.save('v', theirs as RecordChange[], now);
      expect((await since(s, 'u', 0, 10)).records.map((r) => r.data)).toMatchObject([
        { name: 'Mine' },
      ]);
    });

    test('a deleted account is empty, and nothing can be saved in it', async () => {
      const s = make();
      await s.save('u', [program('legs', 'Legs')], now);
      await s.save('v', [program('legs', 'Legs')], now);
      await s.remove('u', now);
      expect(await s.since('u', 0, 10)).toBeNull();
      expect(await save(s, 'u', [program('legs', 'Legs')], now)).toBeNull();
      expect((await since(s, 'v', 0, 10))?.records).toHaveLength(1);
      if (s instanceof FirestoreRecords) {
        const left = await (s as unknown as { db: Firestore }).db
          .collection('people/u/records')
          .get();
        expect(left.size).toBe(0);
      }
    });

    test('many at the same time each get a version of their own', async () => {
      const s = make();
      const all = await Promise.all(
        ['a', 'b', 'c', 'd', 'e'].map((id) => save(s, 'u', [program(id, id)], now)),
      );
      expect(all.map((r) => r.results[0]!.version).sort()).toEqual([1, 2, 3, 4, 5]);
      expect((await since(s, 'u', 0, 10)).records).toHaveLength(5);
    }, 20_000);

    test('everything the app comes with can be kept', async () => {
      const s = make();
      const { exercises } = newData();
      const changes = Object.values(exercises)
        .slice(0, 100)
        .map((e): RecordChange => ({ kind: 'exercise', id: e.id, base: 0, data: e }));
      const { results } = await save(s, 'u', changes, now);
      expect(results.every((r) => r.saved)).toBe(true);
    });
  });
