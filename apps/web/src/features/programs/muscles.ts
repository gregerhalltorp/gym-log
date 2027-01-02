// Which muscles to show while a program is changed: those the open exercise works, hardest
// first, and then those the program works most. Pure.

import type { Overview } from '@trana/api';

export interface Tile {
  muscle: string;
  sets: number;
  step: number;
  /** Before the changes; null if it's the same. */
  was: number | null;
}
const MOST = 4;

export function tiles({ worked, before }: Overview, openExercise: string | null): Tile[] {
  const now = new Map(worked.muscles.map((m) => [m.muscle as string, m]));
  const was = new Map(before?.muscles.map((m) => [m.muscle as string, m.sets]));
  // What's gone altogether counts too.
  const all = [...new Set([...now.keys(), ...was.keys()])].map((muscle) => ({
    muscle,
    sets: now.get(muscle)?.sets ?? 0,
    step: now.get(muscle)?.step ?? 0,
    open: now.get(muscle)?.from.find((f) => f.name === openExercise)?.sets ?? 0,
  }));
  return all
    .sort((a, b) => b.open - a.open || b.sets - a.sets)
    .slice(0, MOST)
    .map(({ open: _, ...m }) => {
      const then = was.get(m.muscle) ?? 0;
      return { ...m, was: before && then !== m.sets ? then : null };
    });
}
