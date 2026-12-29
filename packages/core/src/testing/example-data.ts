// Example data for tests: the exercises that come with the app plus three made-up programs.
// The app itself comes without programs.

import { newData } from '../catalogue';
import type { Data, Program, Slot } from '../types';

const slot = (id: string, exercise: string, sets: number, reps: string, rest: string): Slot => ({
  id,
  exercise,
  sets,
  reps,
  rest,
  hint: '',
});

const programs = (): Program[] => [
  {
    id: 'squat-focus',
    name: 'Squat focus',
    order: 0,
    archived: false,
    slots: [
      slot('s1', 'hack-squat', 4, '6–8', '2–3 min'),
      slot('s2', 'bench-press', 3, '8', '60–90 s'),
      slot('s3', 'barbell-row', 3, '8–10', '60–90 s'),
      slot('s4', 'walking-lunges', 3, '10 per leg', '60–90 s'),
      slot('s5', 'captains-chair-knee-raises', 3, '12', 'Straight into plank'),
      slot('s6', 'plank', 3, '45 s', '60 s after each round'),
    ],
  },
  {
    id: 'hinge-focus',
    name: 'Hinge focus',
    order: 1,
    archived: false,
    slots: [
      slot('s1', 'romanian-deadlift', 4, '8', '2–3 min'),
      slot('s2', 'overhead-press', 3, '8', '60–90 s'),
      slot('s3', 'pull-ups', 3, '8–10', '60–90 s'),
      slot('s4', 'bulgarian-split-squat', 3, '8 per leg', '60–90 s'),
      slot('s5', 'pallof-press', 3, '10 per side', 'Straight into dead bug'),
      slot('s6', 'dead-bug', 3, '10 per side', '60 s after each round'),
    ],
  },
  {
    id: 'strength-and-carries',
    name: 'Strength and carries',
    order: 2,
    archived: false,
    slots: [
      slot('s1', 'deadlift', 3, '5', '2–3 min'),
      slot('s2', 'incline-dumbbell-press', 3, '10', '60–90 s'),
      slot('s3', 'seated-cable-row', 3, '10', '60–90 s'),
      slot('s4', 'leg-press', 3, '12', '60–90 s'),
      slot('s5', 'calf-raises', 3, '15', '60 s'),
      slot('s6', 'ab-wheel', 3, '8–10', 'Straight into carry'),
      slot('s7', 'farmers-carry', 3, '30–40 m', 'Straight into side plank'),
      slot('s8', 'side-plank', 2, '30 s per side', '60 s after each round'),
    ],
  },
];

export function exampleData(): Data {
  const data = newData();
  for (const p of programs()) data.programs[p.id] = p;
  return data;
}
