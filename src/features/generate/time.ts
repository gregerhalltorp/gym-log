// How long a workout takes, roughly. Warm-up isn't counted.

import type { Exercise, Measure } from '@shared/types';
import type { GeneratedSlot } from './request';

/** Seconds per rep, second or metre. */
const PACE: Record<Measure, number> = { reps: 4, time: 1, distance: 1.2 };
/** Getting to the equipment and setting it up, per exercise. */
const SETUP = 120;

type Timed = Pick<GeneratedSlot, 'sets' | 'to' | 'rest'>;

/** Counts the top of the range, and both sides for one-sided exercises. */
export function slotSeconds(slot: Timed, x: Pick<Exercise, 'measure' | 'unilateral'>): number {
  return SETUP + slot.sets * (slot.to * PACE[x.measure] * (x.unilateral ? 2 : 1) + slot.rest);
}

/** Whole minutes; exercises that aren't in the bank are left out. */
export function programMinutes(exercises: Record<string, Exercise>, slots: readonly (Timed & { exercise: string })[]): number {
  let seconds = 0;
  for (const s of slots) { const x = exercises[s.exercise]; if (x) seconds += slotSeconds(s, x); }
  return Math.round(seconds / 60);
}
