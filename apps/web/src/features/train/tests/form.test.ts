import { describe, expect, test } from 'bun:test';
import type { Session } from '@trana/core/types';
import {
  addSet,
  carryWeight,
  type EntryForm,
  fromForm,
  hint,
  removeSet,
  toForm,
  useLastWeights,
} from '../form';
import type { LastTime } from '../session';

const session: Session = {
  id: '2026-12-22_hinge-focus',
  date: '2026-12-22',
  started: 0,
  program: 'hinge-focus',
  programName: 'Hinge focus',
  entries: [
    {
      slot: 's1',
      exercise: 'romanian-deadlift',
      name: 'Romanian deadlift',
      note: 'Höj',
      skipped: false,
      sets: [
        { w: 57.5, r: 8 },
        { w: null, r: null },
      ],
    },
  ],
};
const entry = (sets: [string, string][]): EntryForm => ({
  slot: 's1',
  exercise: 'x',
  name: 'X',
  note: '',
  skipped: false,
  sets: sets.map(([w, r]) => ({ w, r })),
});
const last = (ws: (number | null)[]): LastTime => ({
  session: session,
  entry: {
    slot: 's1',
    exercise: 'x',
    name: 'X',
    note: '',
    skipped: false,
    sets: ws.map((w) => ({ w, r: 8 })),
  },
});

describe('form', () => {
  test('shows numbers as text with a decimal comma, and parses them back', () => {
    const f = toForm(session);
    expect(f.entries[0]!.sets).toEqual([
      { w: '57,5', r: '8' },
      { w: '', r: '' },
    ]);
    f.entries[0]!.sets[1] = { w: '60.', r: '6' };
    expect(fromForm(f).entries[0]!.sets).toEqual([
      { w: 57.5, r: 8 },
      { w: 60, r: 6 },
    ]);
    expect(fromForm(f).entries[0]!.note).toBe('Höj');
  });
  test('text that isn’t a number is saved as empty', () => {
    const f = toForm(session);
    f.entries[0]!.sets[0] = { w: 'abc', r: '' };
    expect(fromForm(f).entries[0]!.sets[0]).toEqual({ w: null, r: null });
  });
  test('adding a set carries the weight over; removing keeps at least one', () => {
    const e = entry([['55', '8']]);
    addSet(e);
    expect(e.sets).toEqual([
      { w: '55', r: '8' },
      { w: '55', r: '' },
    ]);
    removeSet(e);
    removeSet(e);
    expect(e.sets).toEqual([{ w: '55', r: '8' }]);
  });
  test('every set aims for the heaviest from last time, with the reps done with it', () => {
    const of = (...sets: [number | null, number | null][]) => ({
      ...last([]),
      entry: { ...last([]).entry, sets: sets.map(([w, r]) => ({ w, r })) },
    });
    const ramp = of([40, 12], [60, 8], [60, 6], [50, 10]);
    expect([0, 1, 2, 3, 4].map((i) => hint(ramp, i))).toEqual([
      { w: 60, r: 8 },
      { w: 60, r: 8 },
      { w: 60, r: 6 }, // the same set had that weight: its own reps
      { w: 60, r: 8 },
      { w: 60, r: 8 },
    ]);
    // Without weights: set by set.
    const plank = of([null, 45], [null, 30]);
    expect([0, 1, 2].map((i) => hint(plank, i).r)).toEqual([45, 30, null]);
    expect(hint(null, 0)).toEqual({ w: null, r: null });
  });
  test('last weights fill only empty fields, with the heaviest', () => {
    const e = entry([
      ['', ''],
      ['60', ''],
      ['', ''],
      ['', ''],
    ]);
    useLastWeights(e, last([50, 55, 57.5]));
    expect(e.sets.map((s) => s.w)).toEqual(['57,5', '60', '57,5', '57,5']);
  });
  test('last weights do nothing without a last time', () => {
    const e = entry([['', '']]);
    useLastWeights(e, null);
    expect(e.sets[0]!.w).toBe('');
  });
  test('a changed weight carries on to every set after it, but not before it', () => {
    const e = entry([
      ['40', '8'],
      ['45', ''],
      ['40', ''],
      ['', ''],
    ]);
    carryWeight(e, 1);
    expect(e.sets.map((s) => s.w)).toEqual(['40', '45', '45', '45']);
  });
  test('sets already done keep what was logged', () => {
    const e = entry([
      ['42,5', '8'],
      ['40', '8'],
      ['40', ''],
    ]);
    carryWeight(e, 0);
    expect(e.sets.map((s) => s.w)).toEqual(['42,5', '40', '42,5']);
  });
  test('clearing a weight changes nothing else', () => {
    const e = entry([
      ['', ''],
      ['40', ''],
    ]);
    carryWeight(e, 0);
    expect(e.sets[1]!.w).toBe('40');
  });
});
