import { expect, test } from 'bun:test';
import { card, type PastSession } from '../list';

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

test('the words on a card: results, Skipped, notes, and which session that day', () => {
  const c = card({
    id: 'a',
    date: '2026-12-01',
    program: 'legs',
    programName: 'Legs',
    n: 2,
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
  });
  expect(c.title).toStartWith('1 Dec');
  expect(c.programName).toBe('Legs · session 2');
  expect(c.rows.map((r) => [r.result, r.note])).toEqual([
    ['30 kg × 8 / 7', ''],
    ['24 kg/hand × 30 m', ''],
    ['Skipped', ''],
    ['–', 'Tired'],
  ]);
});
