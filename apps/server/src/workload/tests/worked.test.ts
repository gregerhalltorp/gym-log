import { expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import { muscleLoads, plannedWork } from '../load';
import { step, WEEK, worked } from '../worked';

const named = (w: ReturnType<typeof worked>) => w.muscles.filter((m) => m.main);

test('steps for a workout, and for a week', () => {
  expect([0, 0.4, 1.9, 2, 3, 4.9, 5, 12].map((n) => step(n))).toEqual([0, 1, 1, 2, 3, 4, 5, 5]);
  expect([0, 1, 4, 8.5, 12.9, 16].map((n) => step(n, WEEK))).toEqual([0, 1, 2, 3, 4, 5]);
});

test('names the muscles worked the most, five at most', () => {
  const d = exampleData();
  const squat = worked(muscleLoads(d, plannedWork(d, d.programs['squat-focus']!.slots)));
  expect(named(squat).map((m) => m.muscle)).toEqual(['quads', 'glutes', 'abs', 'chest']);
  expect(squat.scale).toEqual([0, 2, 3, 4, 5]);
  const every = Object.values(d.programs).flatMap((p) => p.slots);
  expect(named(worked(muscleLoads(d, plannedWork(d, every))))).toHaveLength(5);
});

test('with little done, names the top one; with nothing, none', () => {
  const d = exampleData();
  const little = worked(muscleLoads(d, [{ exercise: 'hack-squat', name: 'Hack squat', sets: 1 }]));
  expect(named(little).map((m) => [m.muscle, m.step])).toEqual([['quads', 1]]);
  expect(worked({ muscles: [], unknown: ['Gone'] })).toEqual({
    scale: [0, 2, 3, 4, 5],
    muscles: [],
    unknown: ['Gone'],
  });
});
