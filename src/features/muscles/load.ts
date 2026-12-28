// How the map shows the hard sets from @shared/muscle-load: colour steps, and which muscles to
// name. Pure functions only. See docs/muscle-map.md.

import type { Loads, MuscleLoad } from '@shared/muscle-load';

/** Colour steps, on a fixed scale so programs and workouts can be compared: 0 for none, then up to 5. */
export const STEPS = ['under 2', '2–3', '3–4', '4–5', '5 or more'] as const;

export function step(score: number): number {
  if (score <= 0) return 0;
  return score < 2 ? 1 : Math.min(5, Math.floor(score));
}

/** The muscles worth naming: 3 hard sets or more, five at most; the top one if none get there. */
export function mainly(loads: Loads): MuscleLoad[] {
  const top = loads.muscles.filter(m => m.score >= 3).slice(0, 5);
  return top.length ? top : loads.muscles.slice(0, 1);
}
