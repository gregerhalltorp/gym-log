// Requests and made-up answers for the tests in this folder.

import { type Change, readProgram } from '../programs/change-apply';
import type { Generated, GeneratedSlot, ProgramRequest } from '../programs/request';
import type { Data } from '../types';

export const request = (more: Partial<ProgramRequest> = {}): ProgramRequest => ({
  days: 3,
  minutes: 60,
  goal: 'general',
  split: 'any',
  level: 2,
  equipment: 'gym',
  focus: [],
  wishes: '',
  ...more,
});

export const slot = (
  exercise: string,
  sets = 3,
  from = 8,
  to = from,
  rest = 90,
): GeneratedSlot => ({ exercise, sets, from, to, rest, why: '' });

export const answer = (...programs: [name: string, slots: GeneratedSlot[]][]): Generated => ({
  programs: programs.map(([name, slots]) => ({ name, slots })),
  summary: '',
  missing: [],
});

/** A program made by hand, as if an LLM had answered with it. */
export const asAnswer = (data: Data): Generated => ({
  programs: Object.values(data.programs).map(readProgram),
  summary: '',
  missing: [],
});

/** Four days, two for the upper body and two for the lower. */
export const upperLower = (): Generated =>
  answer(
    [
      'Upper 1',
      [
        slot('bench-press', 4, 6, 8, 120),
        slot('barbell-row', 4, 8, 10, 120),
        slot('overhead-press', 3, 8, 10),
        slot('lat-pulldown', 3, 8, 12),
        slot('plank', 3, 45, 45, 60),
      ],
    ],
    [
      'Lower 1',
      [
        slot('hack-squat', 4, 6, 8, 150),
        slot('romanian-deadlift', 4, 8, 8, 150),
        slot('walking-lunges', 3, 10),
        slot('calf-raises', 3, 12, 15, 60),
        slot('dead-bug', 3, 10, 10, 60),
      ],
    ],
    [
      'Upper 2',
      [
        slot('incline-dumbbell-press', 4, 8, 10, 120),
        slot('seated-cable-row', 4, 8, 10, 120),
        slot('push-ups', 3, 10, 15),
        slot('pull-ups', 3, 6, 8, 120),
        slot('pallof-press', 3, 10, 10, 60),
      ],
    ],
    [
      'Lower 2',
      [
        slot('deadlift', 3, 5, 5, 180),
        slot('leg-press', 4, 10, 12, 120),
        slot('bulgarian-split-squat', 3, 8),
        slot('calf-raises', 3, 12, 15, 60),
        slot('ab-wheel', 3, 8, 10, 60),
      ],
    ],
  );

/** Two workouts of 45 minutes for a runner in winter. */
export const runner = (): Generated =>
  answer(
    [
      'Hinge and spring',
      [
        slot('pogo-jumps', 3, 15, 15, 60),
        slot('trap-bar-deadlift', 3, 5, 5, 150),
        slot('bulgarian-split-squat', 3, 6, 6, 120),
        slot('seated-calf-raise', 3, 8, 10, 60),
      ],
    ],
    [
      'Press and one leg',
      [
        slot('single-leg-hops', 2, 8, 8, 60),
        slot('leg-press', 3, 6, 6, 150),
        slot('single-leg-romanian-deadlift', 3, 8, 8, 90),
        slot('single-leg-calf-raise', 2, 10, 10, 60),
        slot('seated-cable-row', 2, 8, 8, 90),
      ],
    ],
  );

/** A change with only what matters filled in. */
export const change = (c: Pick<Change, 'do'> & Partial<Change>): Change => ({
  slot: '',
  after: '',
  exercise: '',
  sets: 0,
  from: 0,
  to: 0,
  rest: 0,
  why: '',
  ...c,
});
