import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Entry, LoggedSet } from '@trana/core/types';
import { doneWork, muscleLoads, plannedWork } from '../load';

const d = exampleData();
const squat = d.programs['squat-focus']!;
const score = (loads: ReturnType<typeof muscleLoads>, m: string) =>
  loads.muscles.find((x) => x.muscle === m)?.score ?? 0;
const entry = (exercise: string, done: number, more: Partial<Entry> = {}): Entry => ({
  slot: null,
  exercise,
  name: d.exercises[exercise]?.name ?? exercise,
  note: '',
  skipped: false,
  sets: Array.from({ length: 4 }, (_, i): LoggedSet => ({ w: 40, r: i < done ? 8 : null })),
  ...more,
});

describe('muscle loads', () => {
  test('a program: sets × activation ÷ 5, with the exercises behind it', () => {
    const loads = muscleLoads(d, plannedWork(d, squat.slots));
    expect(loads.muscles[0]).toEqual({
      muscle: 'quads',
      score: 6.4,
      from: [
        { name: 'Hack squat', score: 4 },
        { name: 'Walking lunges', score: 2.4 },
      ],
    });
    expect(loads.unknown).toEqual([]);
  });

  test('a session: only what was done, with the exercise that was done', () => {
    const loads = muscleLoads(
      d,
      doneWork([
        entry('goblet-squat', 2), // two of four sets, and not the planned exercise
        entry('bench-press', 4, { skipped: true }),
      ]),
    );
    expect(score(loads, 'quads')).toBe(
      (2 * d.exercises['goblet-squat']!.muscles.find((m) => m.muscle === 'quads')!.activation) / 5,
    );
    expect(score(loads, 'chest')).toBe(0);
    expect(loads.muscles.flatMap((m) => m.from.map((f) => f.name))).not.toContain('Bench press');
  });

  test('nothing logged, or no muscles in the bank', () => {
    expect(doneWork([entry('plank', 0, { sets: [{ w: null, r: null }] })])).toEqual([]);
    const loads = muscleLoads(d, doneWork([entry('gone', 3)]));
    expect(loads).toEqual({ muscles: [], unknown: ['gone'] });
  });
});
