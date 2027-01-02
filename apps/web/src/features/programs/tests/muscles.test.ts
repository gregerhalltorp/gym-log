import { expect, test } from 'bun:test';
import type { Overview } from '@trana/api';
import { tiles } from '../muscles';

const muscle = (name: string, sets: number, from: string) => ({
  muscle: name as 'quads',
  sets,
  step: 3,
  main: true,
  from: [{ name: from, sets }],
});
const overview = (before: Overview['before'] = null): Overview => ({
  minutes: 50,
  worked: {
    scale: [0, 2, 3, 4, 5],
    unknown: [],
    muscles: [
      muscle('quads', 8, 'Squat'),
      muscle('glutes', 6, 'Squat'),
      muscle('chest', 5, 'Bench'),
      muscle('triceps', 2, 'Bench'),
      muscle('abs', 1, 'Plank'),
    ],
  },
  before,
});
const names = (o: Overview, open: string | null) => tiles(o, open).map((t) => t.muscle);

test('what the open exercise works comes first, then what’s worked most', () => {
  expect(names(overview(), null)).toEqual(['quads', 'glutes', 'chest', 'triceps']);
  expect(names(overview(), 'Plank')).toEqual(['abs', 'quads', 'glutes', 'chest']);
});

test('what it was, only where it’s different', () => {
  const muscles = [
    { muscle: 'quads' as const, sets: 6 },
    { muscle: 'glutes' as const, sets: 6 },
  ];
  const was = tiles(overview({ minutes: 45, muscles }), null).map((t) => t.was);
  expect(was).toEqual([6, null, 0, 0]);
  expect(tiles(overview(), null).every((t) => t.was === null)).toBe(true);
});

test('a muscle that isn’t worked any more is still there to see', () => {
  const o = overview({ minutes: 45, muscles: [{ muscle: 'calves', sets: 4 }] });
  o.worked.muscles = [];
  expect(tiles(o, null)).toEqual([{ muscle: 'calves', sets: 0, step: 0, was: 4 }]);
});
