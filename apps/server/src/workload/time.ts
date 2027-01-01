// How long a workout takes, roughly.

import { frozen } from '@trana/core/data';
import { type GeneratedSlot, readProgram } from '@trana/core/programs';
import type { Data, Exercise, Measure, Program } from '@trana/core/types';

/** Seconds per rep, second or metre. Jumps are quick. */
const PACE: Record<Measure, number> = frozen({ reps: 4, time: 1, distance: 1.2 });
const JUMP = 2;
/** Getting to the equipment and setting it up, per exercise. */
const SETUP = 120;

/** Minutes for warming up before an ordinary workout. */
export const WARMUP = 8;
/** Minutes set aside for warming up, out of the minutes asked for; a fifth of a short workout. */
export const warmupMinutes = (minutes: number): number => Math.min(WARMUP, Math.round(minutes / 5));

type Timed = Pick<GeneratedSlot, 'sets' | 'to' | 'rest'>;

/** Counts the top of the range, and both sides for one-sided exercises. */
export function slotSeconds(
  slot: Timed,
  x: Pick<Exercise, 'measure' | 'unilateral'> & Partial<Pick<Exercise, 'pattern'>>,
): number {
  const pace = x.pattern === 'jump' && x.measure === 'reps' ? JUMP : PACE[x.measure];
  return SETUP + slot.sets * (slot.to * pace * (x.unilateral ? 2 : 1) + slot.rest);
}

/** Whole minutes, without warm-up; exercises that aren't in the bank are left out. */
export function programMinutes(
  exercises: Record<string, Exercise>,
  slots: readonly (Timed & { exercise: string })[],
): number {
  let seconds = 0;
  for (const s of slots) {
    const x = exercises[s.exercise];
    if (x) seconds += slotSeconds(s, x);
  }
  return Math.round(seconds / 60);
}

/** The same with warm-up, for a program someone has. */
export const wholeMinutes = (
  data: Pick<Data, 'exercises'>,
  p: Pick<Program, 'name' | 'slots'>,
): number => programMinutes(data.exercises, readProgram(p).slots) + WARMUP;
