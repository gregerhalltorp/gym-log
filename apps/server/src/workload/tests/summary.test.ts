import { expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Entry } from '@trana/core/types';
import { summary } from '../summary';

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

test('counts what was logged; per-hand weights count twice; time adds no weight', () => {
  const d = exampleData();
  expect(
    summary(d, {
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
  ).toMatchObject({ exercises: 3, sets: 4, skipped: 1, kg: 1200 });
});
