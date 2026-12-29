// How the map shows the hard sets from @shared/muscle-load: colour steps, and which muscles to
// name. Pure functions only. See docs/muscle-map.md.

import type { Loads, MuscleLoad } from '@trana/core/muscle-load';

/** Colour steps, on a fixed scale so programs and workouts can be compared: 0 for none, then up to 5. */
export interface Scale {
  title: string;
  labels: readonly string[];
  from: readonly number[];
}
export const WORKOUT: Scale = {
  title: 'Hard sets',
  labels: ['under 2', '2–3', '3–4', '4–5', '5 or more'],
  from: [0, 2, 3, 4, 5],
};
/** A whole week adds up to much more: on the scale for one workout nearly everything would be darkest. */
export const WEEK: Scale = {
  title: 'Hard sets a week',
  labels: ['under 4', '4–7', '7–10', '10–13', '13 or more'],
  from: [0, 4, 7, 10, 13],
};

export const step = (score: number, { from }: Scale = WORKOUT): number =>
  score <= 0 ? 0 : from.filter((f) => score >= f).length;

/** The muscles worth naming: from the third step, five at most; the top one if none get there. */
export function mainly(loads: Loads, scale: Scale = WORKOUT): MuscleLoad[] {
  const top = loads.muscles.filter((m) => step(m.score, scale) >= 3).slice(0, 5);
  return top.length ? top : loads.muscles.slice(0, 1);
}
