import { expect, test } from 'bun:test';
import { byMonth, type PastSession, words } from '../list';

const entry = (more: Partial<PastSession['entries'][number]>) => ({
  exercise: 'x',
  name: 'X',
  note: '',
  skipped: false,
  measure: 'reps' as const,
  load: 'total' as const,
  sets: [],
  ...more,
});

const past = (more: Partial<PastSession>): PastSession => ({
  id: 'a',
  date: '2026-12-01',
  program: 'legs',
  programName: 'Legs',
  n: 1,
  started: Date.parse('2026-12-01T10:00:01'),
  finished: Date.parse('2026-12-01T10:52:30'),
  entries: [],
  ...more,
});

test('on one line: the day, how long it took and how many sets', () => {
  const set = { w: 30, r: 8 };
  const line = (more: Partial<PastSession>) => {
    const { day, short } = words(past(more));
    return [day, ...short];
  };
  expect(line({ entries: [entry({ sets: [set, set] }), entry({ sets: [set] })] })).toEqual([
    'Tuesday 1 December',
    '52 min',
    '3 sets',
  ]);
  expect(line({ n: 2, finished: null })).toEqual(['Tuesday 1 December, session 2']);
  // From before start times were kept: a whole minute.
  expect(
    line({ started: Date.parse('2026-12-01T10:00'), entries: [entry({ sets: [set] })] }),
  ).toEqual(['Tuesday 1 December', '1 set']);
});

test('by month, in the order they come', () => {
  const days = ['2027-01-02', '2027-01-01', '2026-12-31', '2026-01-31'];
  expect(
    byMonth(days.map((date) => past({ date }))).map((m) => [m.name, m.sessions.length]),
  ).toEqual([
    ['January 2027', 2],
    ['December 2026', 1],
    ['January 2026', 1],
  ]);
});

test('what was done: results, Skipped and notes', () => {
  const c = words(
    past({
      entries: [
        entry({
          sets: [
            { w: 30, r: 8 },
            { w: 30, r: 7 },
          ],
        }),
        entry({ load: 'per-hand', measure: 'distance', sets: [{ w: 24, r: 30 }] }),
        entry({ skipped: true }),
        entry({ note: 'Tired' }),
      ],
    }),
  );
  expect(c.rows.map((r) => [r.result, r.note])).toEqual([
    ['30 kg × 8 / 7', ''],
    ['24 kg/hand × 30 m', ''],
    ['Skipped', ''],
    ['–', 'Tired'],
  ]);
});
