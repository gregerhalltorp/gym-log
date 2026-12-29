import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Entry } from '@trana/core/types';
import { sessionSummary, summaryLine } from '../finish';

const entry = (
  exercise: string,
  sets: [number | null, number | null][],
  skipped = false,
): Entry => ({
  slot: null,
  exercise,
  name: exercise,
  note: '',
  skipped,
  sets: sets.map(([w, r]) => ({ w, r })),
});

describe('session summary', () => {
  test('counts what was logged; per-hand weights count twice; time adds no weight', () => {
    const d = exampleData();
    expect(
      sessionSummary(d, {
        entries: [
          entry('hack-squat', [
            [40, 10],
            [40, 10],
            [null, null],
          ]), // 800 kg
          entry('walking-lunges', [[10, 20]]), // per hand: 400 kg
          entry('plank', [[null, 45]]),
          entry('goblet-squat', [[null, null]]), // nothing logged
          entry('bench-press', [[50, 8]], true),
        ],
      }),
    ).toEqual({ exercises: 3, sets: 4, skipped: 1, kg: 1200 });
  });
  test('in words', () => {
    expect(summaryLine({ exercises: 5, sets: 18, skipped: 1, kg: 3240.4 })).toBe(
      '5 exercises · 18 sets · 3\u00a0240 kg lifted · 1 skipped',
    );
    expect(summaryLine({ exercises: 1, sets: 1, skipped: 0, kg: 0 })).toBe('1 exercise · 1 set');
  });
});
