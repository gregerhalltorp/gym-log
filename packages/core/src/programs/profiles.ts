// What a program needs when it supports another activity. The values and their sources are
// in docs/profiles.md: change them there and here together. A new activity is a new profile;
// nothing else needs to know about it.

import { frozen } from '../data';
import { mainMuscles } from '../muscle-load';
import type { Exercise, Muscle } from '../types';
import { area } from './area';

export type Activity = 'running' | 'cross-country-skiing';
/** build: before the season. keep: while competing. */
export type Phase = 'build' | 'keep';
export interface Purpose {
  activity: Activity;
  phase: Phase;
}

type Range = readonly [min: number, max: number];

/** Something every week should have. */
export interface Need {
  what: string;
  fits: (x: Exercise) => boolean;
  only?: Phase;
}

export interface PhasePlan {
  /** Strength workouts a week: what to suggest, not a rule. */
  days: number;
  /** For the big lifts. */
  sets: Range;
  reps: Range;
  /** Seconds, for the big lifts. */
  rest: Range;
  /** Sets for the legs in the whole week, calves included and jumps not. The most is a hard limit. */
  legSets: Range;
  /** Landings per workout; the most is a hard limit. */
  landings: Range;
}
export interface Profile {
  name: string;
  /** Muscles that need the most, and ones where a little is enough. */
  more: readonly Muscle[];
  less: readonly Muscle[];
  needs: readonly Need[];
  phases: Record<Phase, PhasePlan>;
  /** For the LLM: what matters, in plain words. */
  coaching: string;
  /** For the person: how to fit it in with the activity. */
  advice: string;
}

const legs = (x: Exercise) => area(x) === 'legs' && x.pattern !== 'jump';
const smallFor = (m: Muscle) => (x: Exercise) =>
  x.pattern === 'isolation' && mainMuscles(x)[0] === m;
const jump: Need = { what: 'a jump', fits: (x) => x.pattern === 'jump', only: 'build' };
const oneLeg: Need = {
  what: 'strength work on one leg (a lunge, split squat, step-up or single-leg hinge)',
  fits: (x) => legs(x) && !!x.unilateral && x.pattern !== 'isolation',
  only: 'build',
};

export const PROFILES: Record<Activity, Profile> = frozen({
  running: {
    name: 'running',
    more: ['calves', 'glutes', 'hamstrings', 'quads'],
    less: ['chest', 'front-delts', 'triceps', 'biceps'],
    needs: [
      { what: 'a squat or leg press', fits: (x) => x.pattern === 'squat' },
      { what: 'a hinge', fits: (x) => x.pattern === 'hinge' },
      { what: 'a calf raise', fits: smallFor('calves') },
      oneLeg,
      jump,
    ],
    phases: {
      build: {
        days: 2,
        sets: [3, 4],
        reps: [3, 8],
        rest: [120, 180],
        legSets: [12, 18],
        landings: [30, 60],
      },
      keep: {
        days: 1,
        sets: [2, 3],
        reps: [3, 6],
        rest: [120, 180],
        legSets: [4, 8],
        landings: [20, 30],
      },
    },
    coaching:
      'The aim is a stronger, springier stride, not bigger muscles: heavy leg work with few reps, calves in every program (at least one calf exercise in the week with bent knees), and just enough for the upper body. Jumps start low: pogo jumps first, then hops on one leg; bounding and drop jumps only for the advanced.',
    advice:
      'Leave at least a day between heavy leg work and hard running, and six hours between strength training and any run.',
  },
  'cross-country-skiing': {
    name: 'cross-country skiing',
    more: ['lats', 'triceps', 'upper-back', 'abs'],
    less: ['chest', 'biceps', 'front-delts', 'calves'],
    needs: [
      {
        what: 'a pulldown or pull-up',
        fits: (x) =>
          x.pattern === 'vertical-pull' &&
          !mainMuscles(x).includes('triceps') &&
          x.muscles.some((m) => m.muscle === 'biceps'),
      },
      {
        what: 'a straight-arm pulldown, the closest there is to poling',
        fits: (x) => x.id === 'straight-arm-pulldown',
      },
      { what: 'a triceps exercise', fits: (x) => mainMuscles(x)[0] === 'triceps' },
      { what: 'a row', fits: (x) => x.pattern === 'horizontal-pull' },
      { what: 'a leg exercise', fits: legs },
      { what: 'trunk work', fits: (x) => area(x) === 'core' },
      {
        what: 'a push, to balance the shoulders',
        fits: (x) => x.pattern === 'horizontal-push' || x.pattern === 'vertical-push',
        only: 'build',
      },
      oneLeg,
      jump,
    ],
    phases: {
      build: {
        days: 2,
        sets: [3, 4],
        reps: [4, 8],
        rest: [120, 180],
        legSets: [6, 12],
        landings: [15, 30],
      },
      keep: {
        days: 1,
        sets: [2, 3],
        reps: [4, 6],
        rest: [120, 180],
        legSets: [2, 6],
        landings: [10, 15],
      },
    },
    coaching:
      'The upper body gets the most work, above all the pulling and pushing down of the poling motion, with a strong trunk. One or two leg exercises per program, before the arms. For jumps, squat jumps or skater jumps, which resemble the push in skating.',
    advice: 'Do the heavy work well before hard ski sessions, not the day before a race.',
  },
});

/** How many times the feet land in a set of jumps, roughly. Bounding is counted in metres, two per leap. */
export const landings = (x: Exercise, sets: number, to: number): number =>
  x.pattern !== 'jump'
    ? 0
    : x.measure === 'distance'
      ? sets * Math.round(to / 2)
      : sets * to * (x.unilateral ? 2 : 1);

/** Whether a leg exercise counts towards the week's leg sets. */
export const isLegWork = legs;
