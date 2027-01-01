// The muscle map's numbers: how hard each muscle is worked, as a step on a fixed scale so
// programs and workouts can be compared, and which muscles to name. The apps draw it.

import type { z } from 'zod';
import type { Worked } from '../api/schemas';
import type { Loads } from './load';

/** Hard sets where each step begins, from the first to the darkest. */
export const WORKOUT = [0, 2, 3, 4, 5] as const;
/** A whole week adds up to much more: on the scale for one workout nearly everything would be darkest. */
export const WEEK = [0, 4, 7, 10, 13] as const;
type Scale = readonly number[];

/** 0 for not worked, then 1 to 5. */
export const step = (sets: number, scale: Scale = WORKOUT): number =>
  sets <= 0 ? 0 : scale.filter((from) => sets >= from).length;

export function worked(loads: Loads, scale: Scale = WORKOUT): z.infer<typeof Worked> {
  const muscles = loads.muscles.map((m) => ({
    muscle: m.muscle,
    sets: m.score,
    step: step(m.score, scale),
    from: m.from.map((f) => ({ name: f.name, sets: f.score })),
  }));
  // Worth naming: from the third step, five at most; the top one if none get there.
  const high = muscles.filter((m) => m.step >= 3).slice(0, 5);
  const main = new Set((high.length ? high : muscles.slice(0, 1)).map((m) => m.muscle));
  return {
    scale: [...scale],
    muscles: muscles.map((m) => ({ ...m, main: main.has(m.muscle) })),
    unknown: loads.unknown,
  };
}
