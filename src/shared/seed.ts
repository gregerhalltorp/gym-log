// Starting data: the exercise bank with estimated muscles and activation (1–5),
// and the original three-day program in version 1 form (upgraded on first run).
// Estimates are rough and meant to be adjusted in the app.

import type { Exercise, Load, Measure, Muscle, Pattern, V1Data, V1Exercise } from './types';

interface Opts { measure?: Measure; weighted?: boolean; load?: Load; archived?: boolean }

const ex = (id: string, name: string, pattern: Pattern, muscles: Partial<Record<Muscle, number>>, opts: Opts = {}): Exercise => ({
  id,
  name,
  measure: opts.measure || 'reps',
  weighted: opts.weighted !== false,
  load: opts.load || 'total',
  pattern,
  muscles: (Object.entries(muscles) as [Muscle, number][]).map(([muscle, activation]) => ({ muscle, activation })),
  notes: '',
  archived: !!opts.archived,
});

const perHand: Opts = { load: 'per-hand' };
const bodyweight: Opts = { weighted: false };

export const SEED_EXERCISES: Exercise[] = [
  ex('hack-squat', 'Hack squat', 'squat', { quads: 5, glutes: 3, adductors: 2 }),
  ex('leg-press', 'Leg press', 'squat', { quads: 5, glutes: 3, adductors: 2 }),
  ex('goblet-squat', 'Goblet squat', 'squat', { quads: 4, glutes: 3, adductors: 2, abs: 2 }),
  ex('walking-lunges', 'Walking lunges', 'lunge', { quads: 4, glutes: 4, adductors: 2, hamstrings: 2 }, perHand),
  ex('bulgarian-split-squat', 'Bulgarian split squat', 'lunge', { quads: 4, glutes: 4, adductors: 2 }, perHand),
  ex('bench-press', 'Bench press', 'horizontal-push', { chest: 5, triceps: 3, 'front-delts': 3 }),
  ex('incline-dumbbell-press', 'Incline dumbbell press', 'horizontal-push', { chest: 4, 'front-delts': 4, triceps: 3 }, perHand),
  ex('overhead-press', 'Overhead press', 'vertical-push', { 'front-delts': 5, 'side-delts': 3, triceps: 3, traps: 2 }),
  ex('barbell-row', 'Barbell row', 'horizontal-pull', { 'upper-back': 4, lats: 4, 'rear-delts': 3, biceps: 3, 'lower-back': 2 }),
  ex('dumbbell-row', 'Dumbbell row', 'horizontal-pull', { lats: 4, 'upper-back': 4, 'rear-delts': 3, biceps: 3 }, perHand),
  ex('seated-cable-row', 'Seated cable row', 'horizontal-pull', { 'upper-back': 4, lats: 4, 'rear-delts': 3, biceps: 3 }),
  ex('pull-ups', 'Pull-ups', 'vertical-pull', { lats: 5, biceps: 3, 'upper-back': 3, grip: 2 }),
  ex('lat-pulldown', 'Lat pulldown', 'vertical-pull', { lats: 4, biceps: 3, 'upper-back': 3 }),
  ex('romanian-deadlift', 'Romanian deadlift', 'hinge', { hamstrings: 5, glutes: 4, 'lower-back': 3, grip: 2 }),
  ex('deadlift', 'Deadlift', 'hinge', { glutes: 4, hamstrings: 4, 'lower-back': 4, grip: 4, quads: 3, 'upper-back': 3, traps: 3 }),
  ex('trap-bar-deadlift', 'Trap bar deadlift', 'hinge', { quads: 4, glutes: 4, grip: 4, hamstrings: 3, 'lower-back': 3, traps: 3 }),
  ex('calf-raises', 'Calf raises', 'isolation', { calves: 5 }, perHand),
  ex('captains-chair-knee-raises', "Captain's chair knee raises", 'trunk-flexion', { abs: 4, 'hip-flexors': 4 }, bodyweight),
  ex('reverse-crunch', 'Reverse crunch', 'trunk-flexion', { abs: 3, 'hip-flexors': 2 }, bodyweight),
  ex('lying-leg-raises', 'Lying leg raises', 'trunk-flexion', { 'hip-flexors': 5, abs: 4 }, bodyweight),
  ex('hanging-knee-raises', 'Hanging knee raises', 'trunk-flexion', { abs: 4, 'hip-flexors': 4, grip: 3, forearms: 2 }, { weighted: false, archived: true }),
  ex('plank', 'Plank', 'anti-extension', { abs: 3, obliques: 2 }, { weighted: false, measure: 'time' }),
  ex('side-plank', 'Side plank', 'anti-lateral-flexion', { obliques: 4, abs: 2 }, { weighted: false, measure: 'time' }),
  ex('dead-bug', 'Dead bug', 'anti-extension', { abs: 3, 'hip-flexors': 2 }, bodyweight),
  ex('pallof-press', 'Pallof press', 'anti-rotation', { obliques: 4, abs: 3 }),
  ex('ab-wheel', 'Ab wheel', 'anti-extension', { abs: 5, lats: 2, 'hip-flexors': 2 }, bodyweight),
  ex('farmers-carry', "Farmer's carry", 'carry', { grip: 5, traps: 4, forearms: 4, obliques: 3, abs: 2 }, { load: 'per-hand', measure: 'distance' }),
];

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
