import { test, describe, expect } from 'bun:test';
import { toForm, fromForm, addSet, removeSet, useLastWeights, fillWeights, type EntryForm } from '../form';
import type { Session } from '@shared/types';
import type { LastTime } from '../session';

const session: Session = {
  id: '2026-12-22_hinge-focus', date: '2026-12-22', program: 'hinge-focus', programName: 'Hinge focus',
  entries: [{ slot: 's1', exercise: 'romanian-deadlift', name: 'Romanian deadlift', note: 'Höj', skipped: false,
    sets: [{ w: 57.5, r: 8 }, { w: null, r: null }] }],
};
const entry = (sets: [string, string][]): EntryForm =>
  ({ slot: 's1', exercise: 'x', name: 'X', note: '', skipped: false, sets: sets.map(([w, r]) => ({ w, r })) });
const last = (ws: (number | null)[]): LastTime =>
  ({ session: session, entry: { slot: 's1', exercise: 'x', name: 'X', note: '', skipped: false, sets: ws.map(w => ({ w, r: 8 })) } });

describe('form', () => {
  test('shows numbers as text with a decimal comma, and parses them back', () => {
    const f = toForm(session);
    expect(f.entries[0]!.sets).toEqual([{ w: '57,5', r: '8' }, { w: '', r: '' }]);
    f.entries[0]!.sets[1] = { w: '60.', r: '6' };
    expect(fromForm(f).entries[0]!.sets).toEqual([{ w: 57.5, r: 8 }, { w: 60, r: 6 }]);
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
    expect(e.sets).toEqual([{ w: '55', r: '8' }, { w: '55', r: '' }]);
    removeSet(e); removeSet(e);
    expect(e.sets).toEqual([{ w: '55', r: '8' }]);
  });
  test('last weights fill only empty fields, set by set, then the last weight used', () => {
    const e = entry([['', ''], ['60', ''], ['', ''], ['', '']]);
    useLastWeights(e, last([50, 55, 57.5]));
    expect(e.sets.map(s => s.w)).toEqual(['50', '60', '57,5', '57,5']);
  });
  test('last weights do nothing without a last time', () => {
    const e = entry([['', '']]);
    useLastWeights(e, null);
    expect(e.sets[0]!.w).toBe('');
  });
  test('the first weight fills the sets below that are empty and not done', () => {
    const e = entry([['40', ''], ['', ''], ['50', ''], ['', '8']]);
    fillWeights(e, '');
    expect(e.sets.map(s => s.w)).toEqual(['40', '40', '50', '']);
  });
  test('correcting the first weight corrects the filled ones, but not sets already done', () => {
    const e = entry([['42,5', '8'], ['40', '8'], ['40', ''], ['50', '']]);
    fillWeights(e, '40');
    expect(e.sets.map(s => s.w)).toEqual(['42,5', '40', '42,5', '50']);
  });
  test('clearing the first weight changes nothing else', () => {
    const e = entry([['', ''], ['40', '']]);
    fillWeights(e, '40');
    expect(e.sets[1]!.w).toBe('40');
  });
});
