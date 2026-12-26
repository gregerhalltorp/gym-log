// How version 1 names map to exercises, and the original three-day program in version 1
// form (upgraded on first run). The exercises themselves are in catalogue.json.

import type { V1Data, V1Exercise } from './types';

// How version 1 names map to bank exercises. `slot` is what a program slot gets,
// `log` is what past logged entries under that name were. Keys are lower case.
export const V1_NAMES: Record<string, { slot: string; log: string }> = {
  'hack squat': { slot: 'hack-squat', log: 'hack-squat' },
  'bench press': { slot: 'bench-press', log: 'bench-press' },
  'barbell or dumbbell row': { slot: 'barbell-row', log: 'barbell-row' },
  'walking lunges': { slot: 'walking-lunges', log: 'walking-lunges' },
  "captain's chair knee raises or reverse crunch": { slot: 'captains-chair-knee-raises', log: 'captains-chair-knee-raises' },
  'hanging knee raises': { slot: 'hanging-knee-raises', log: 'hanging-knee-raises' },
  'plank': { slot: 'plank', log: 'plank' },
  'romanian deadlift': { slot: 'romanian-deadlift', log: 'romanian-deadlift' },
  'overhead press': { slot: 'overhead-press', log: 'overhead-press' },
  'pull-ups or lat pulldown': { slot: 'pull-ups', log: 'lat-pulldown' },
  'bulgarian split squat': { slot: 'bulgarian-split-squat', log: 'bulgarian-split-squat' },
  'pallof press': { slot: 'pallof-press', log: 'pallof-press' },
  'dead bug': { slot: 'dead-bug', log: 'dead-bug' },
  'deadlift or trap bar deadlift': { slot: 'deadlift', log: 'deadlift' },
  'incline dumbbell press': { slot: 'incline-dumbbell-press', log: 'incline-dumbbell-press' },
  'seated cable row': { slot: 'seated-cable-row', log: 'seated-cable-row' },
  'leg press or goblet squat': { slot: 'leg-press', log: 'goblet-squat' },
  'calf raises': { slot: 'calf-raises', log: 'calf-raises' },
  'ab wheel': { slot: 'ab-wheel', log: 'ab-wheel' },
  "farmer's carry (per hand)": { slot: 'farmers-carry', log: 'farmers-carry' },
  'side plank': { slot: 'side-plank', log: 'side-plank' },
};

const s = (id: string, name: string, sets: number, reps: string, rest: string, unit: V1Exercise['unit'] = 'reps', weighted = true): V1Exercise => ({ id, name, sets, reps, rest, unit, weighted });

// The original program, as a version 1 program. New installs start from this.
export const V1_DEFAULT_PROGRAM: NonNullable<V1Data['program']> = {
  days: {
    A: { name: 'Squat focus', exercises: [
      s('a1', 'Hack squat', 4, '6–8', '2–3 min'),
      s('a2', 'Bench press', 3, '8', '60–90 s'),
      s('a3', 'Barbell or dumbbell row', 3, '8–10', '60–90 s'),
      s('a4', 'Walking lunges', 3, '10 per leg', '60–90 s'),
      s('a5', "Captain's chair knee raises or reverse crunch", 3, '12', 'Straight into plank', 'reps', false),
      s('a6', 'Plank', 3, '45 s', '60 s after each round', 's', false),
    ] },
    B: { name: 'Hinge focus', exercises: [
      s('b1', 'Romanian deadlift', 4, '8', '2–3 min'),
      s('b2', 'Overhead press', 3, '8', '60–90 s'),
      s('b3', 'Pull-ups or lat pulldown', 3, '8–10', '60–90 s'),
      s('b4', 'Bulgarian split squat', 3, '8 per leg', '60–90 s'),
      s('b5', 'Pallof press', 3, '10 per side', 'Straight into dead bug'),
      s('b6', 'Dead bug', 3, '10 per side', '60 s after each round', 'reps', false),
    ] },
    C: { name: 'Strength and carries', exercises: [
      s('c1', 'Deadlift or trap bar deadlift', 3, '5', '2–3 min'),
      s('c2', 'Incline dumbbell press', 3, '10', '60–90 s'),
      s('c3', 'Seated cable row', 3, '10', '60–90 s'),
      s('c4', 'Leg press or goblet squat', 3, '12', '60–90 s'),
      s('c5', 'Calf raises', 3, '15', '60 s'),
      s('c6', 'Ab wheel', 3, '8–10', 'Straight into carry', 'reps', false),
      s('c7', "Farmer's carry (per hand)", 3, '30–40 m', 'Straight into side plank', 'm'),
      s('c8', 'Side plank', 2, '30 s per side', '60 s after each round', 's', false),
    ] },
  },
};
