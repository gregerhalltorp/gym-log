import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Data, Entry, Session } from '@trana/core/types';
import { cards, filterOptions } from '../list';

const entry = (slot: string, exercise: string, name: string, more: Partial<Entry> = {}): Entry => ({
  slot,
  exercise,
  name,
  note: '',
  skipped: false,
  sets: [{ w: null, r: null }],
  ...more,
});
const session = (date: string, program: string, entries: Entry[]): Session => ({
  id: `${date}_${program}`,
  date,
  started: 0,
  program,
  programName: 'Old name',
  entries,
});

function data(): Data {
  const d = exampleData();
  for (const s of [
    session('2026-12-01', 'squat-focus', [
      entry('s1', 'hack-squat', 'Hack squat', {
        sets: [
          { w: 30, r: 8 },
          { w: 30, r: 8 },
        ],
      }),
      entry('s2', 'bench-press', 'Bench press', { skipped: true }),
      entry('s3', 'dumbbell-row', 'Dumbbell row'), // nothing logged: left out
      entry('s4', 'walking-lunges', 'Walking lunges', { note: 'Tunga ben' }),
    ]),
    session('2026-12-03', 'hinge-focus', [
      entry('s1', 'romanian-deadlift', 'Romanian deadlift', { sets: [{ w: 50, r: 8 }] }),
    ]),
    session('2026-12-05', 'gone', [entry('s1', 'plank', 'Plank', { sets: [{ w: null, r: 45 }] })]),
  ])
    d.sessions[s.id] = s;
  return d;
}

describe('history list', () => {
  test('filter: All first, then the programs', () => {
    expect(filterOptions(data()).map((o) => o.id)).toEqual([
      'all',
      'squat-focus',
      'hinge-focus',
      'strength-and-carries',
    ]);
  });

  test('newest first, filtered by program', () => {
    expect(cards(data(), 'all').map((c) => c.date)).toEqual([
      '2026-12-05',
      '2026-12-03',
      '2026-12-01',
    ]);
    expect(cards(data(), 'hinge-focus').map((c) => c.id)).toEqual(['2026-12-03_hinge-focus']);
    expect(cards(data(), 'strength-and-carries')).toEqual([]);
  });

  test('rows: results, Skipped, notes; empty exercises left out', () => {
    const c = cards(data(), 'squat-focus')[0]!;
    expect(c.programName).toBe('Squat focus');
    expect(c.rows).toEqual([
      { name: 'Hack squat', note: '', result: '30 kg × 8 / 8' },
      { name: 'Bench press', note: '', result: 'Skipped' },
      { name: 'Walking lunges', note: 'Tunga ben', result: '–' },
    ]);
  });

  test('a deleted program keeps the name saved with the session', () => {
    expect(cards(data(), 'all')[0]!.programName).toBe('Old name');
  });
});
