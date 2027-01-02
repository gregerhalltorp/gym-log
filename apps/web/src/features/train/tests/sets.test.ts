import { describe, expect, test } from 'bun:test';
import type { EntryForm } from '../form';
import type { LastTime, PreparedExercise, PreparedSlot } from '../session';
import * as S from '../sets';

const { hint } = S;
const entry = (...sets: [string, string][]): EntryForm => ({
  slot: 's1',
  exercise: 'x',
  name: 'X',
  note: '',
  skipped: false,
  sets: sets.map(([w, r]) => ({ w, r })),
});
const last = (ws: (number | null)[]): LastTime => ({
  session: 'before',
  date: '2026-12-01',
  note: '',
  sets: ws.map((w) => ({ w, r: 8 })),
});
const slot = { id: 's1', exercise: 'x', sets: 3, reps: '8–10', rest: '2 min' } as PreparedSlot;
const bar = { measure: 'reps', load: 'total', weighted: true } as PreparedExercise;

describe('what a set starts from', () => {
  test('every set aims for the heaviest from last time, with the reps done with it', () => {
    const of = (...sets: [number | null, number | null][]) => ({
      ...last([]),
      sets: sets.map(([w, r]) => ({ w, r })),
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
  test('the weight of the set before it, once there is one; else last time’s', () => {
    const e = entry(['', ''], ['42,5', '8'], ['', ''], ['', '']);
    expect([0, 2, 3].map((i) => S.startFrom(e, i, last([40, 60]), slot).w)).toEqual([
      '60',
      '42,5',
      '42,5',
    ]);
  });
  test('reps from last time, or else what the program says', () => {
    const e = entry(['', '']);
    expect(S.startFrom(e, 0, last([60]), slot)).toEqual({ w: '60', r: '8' });
    expect(S.startFrom(e, 0, null, slot)).toEqual({ w: '', r: '8' });
    expect(S.startFrom(e, 0, null, { ...slot, reps: '45 s' }).r).toBe('45');
    expect(S.startFrom(e, 0, null, { ...slot, reps: 'max' }).r).toBe('');
    expect(S.startFrom(e, 0, null).r).toBe('');
  });
  test('what’s been entered comes first', () => {
    expect(S.shownSet({ w: '50', r: '' }, { w: '60', r: '8' })).toEqual({ w: '50', r: '8' });
  });
});

test('plus and minus: from what’s typed, never below 0, without rounding errors', () => {
  expect(['45', '47,5', '', '17,'].map((t) => S.stepped(t, 2.5))).toEqual([
    '47,5',
    '50',
    '2,5',
    '19,5',
  ]);
  expect(S.stepped('2', -2.5)).toBe('0');
  expect(S.stepped('1,1', 1.1)).toBe('2,2');
  expect(S.countStep({ measure: 'time' })).toBe(5);
  expect(S.countStep(bar)).toBe(1);
});

describe('what comes next', () => {
  const done = entry(['60', '8'], ['60', '8']);
  const begun = entry(['60', '8'], ['60', '']);
  const fresh = entry(['', '']);
  const skipped = { ...entry(['', '']), skipped: true };
  test('the first set without reps; a weight alone isn’t done', () => {
    expect([begun, fresh, done].map(S.nextSet)).toEqual([1, 0, null]);
  });
  test('the next exercise with something left, then those before, then none', () => {
    expect(S.nextEntry([begun, done, skipped, fresh], begun)).toBe(fresh);
    expect(S.nextEntry([begun, done, fresh], fresh)).toBe(begun);
    expect(S.nextEntry([done, begun], null)).toBe(begun);
    expect(S.nextEntry([done, skipped], done)).toBeNull();
    expect(S.nextEntry([done, begun], begun)).toBe(begun); // all that’s left
  });
  test('an exercise on one line', () => {
    expect(S.inShort(fresh, bar, slot)).toBe('3 × 8–10');
    expect(S.inShort(fresh, bar, undefined)).toBe('');
    expect(S.inShort(begun, bar, slot)).toBe('1 of 2');
    expect(S.inShort(done, bar, slot)).toBe('✓ 60 kg × 8 / 8');
  });
});
