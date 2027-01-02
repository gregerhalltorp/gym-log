import { describe, expect, test } from 'bun:test';
import type { Session } from '@trana/core/types';
import { addSet, type EntryForm, fromForm, removeSet, toForm } from '../form';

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
  test('an added set is empty; removing keeps at least one', () => {
    const e = entry([['55', '8']]);
    addSet(e);
    expect(e.sets).toEqual([
      { w: '55', r: '8' },
      { w: '', r: '' },
    ]);
    removeSet(e);
    removeSet(e);
    expect(e.sets).toEqual([{ w: '55', r: '8' }]);
  });
});
