// Which muscles an exercise is mainly for, and how much each muscle is worked by a program or
// a session, in "hard sets": sets × activation ÷ 5. Pure functions only. See docs/muscle-map.md.

import { MUSCLES } from './data';
import { doneSets } from './format';
import type { Data, Entry, Exercise, Muscle } from './types';

/** Some sets of an exercise, planned or done. */
export interface Work {
  exercise: string;
  name: string;
  sets: number;
}

export interface MuscleLoad {
  muscle: Muscle;
  /** Hard sets. */
  score: number;
  /** The exercises behind it, biggest first. */
  from: { name: string; score: number }[];
}

export interface Loads {
  /** Only muscles that are worked, most first. */
  muscles: MuscleLoad[];
  /** Names of exercises with no muscles in the bank: the map can't show them. */
  unknown: string[];
}

type Bank = Pick<Data, 'exercises'>;

/** What a program plans. */
export function plannedWork(
  data: Bank,
  slots: readonly { exercise: string; sets: number }[],
): Work[] {
  return slots.map((s) => ({
    exercise: s.exercise,
    name: data.exercises[s.exercise]?.name ?? s.exercise,
    sets: s.sets,
  }));
}

/** What was done in a session: skipped exercises and sets not done are left out. */
export function doneWork(entries: readonly Entry[]): Work[] {
  return entries
    .filter((e) => !e.skipped)
    .map((e) => ({ exercise: e.exercise, name: e.name, sets: doneSets(e.sets).length }))
    .filter((w) => w.sets > 0);
}

export function muscleLoads(data: Bank, work: readonly Work[]): Loads {
  // Added up as whole numbers (sets × activation) and divided last, so 3 stays exactly 3.
  const parts = new Map<Muscle, Map<string, number>>();
  const unknown = new Set<string>();
  for (const w of work) {
    const muscles = data.exercises[w.exercise]?.muscles ?? [];
    if (!muscles.length) unknown.add(w.name);
    for (const m of muscles) {
      const by = parts.get(m.muscle) ?? new Map<string, number>();
      by.set(w.name, (by.get(w.name) ?? 0) + w.sets * m.activation);
      parts.set(m.muscle, by);
    }
  }
  const muscles = MUSCLES.flatMap((muscle) => {
    const by = parts.get(muscle);
    if (!by) return [];
    const from = [...by].sort((a, b) => b[1] - a[1]);
    return [
      {
        muscle,
        score: from.reduce((sum, [, v]) => sum + v, 0) / 5,
        from: from.map(([name, v]) => ({ name, score: v / 5 })),
      },
    ];
  });
  return { muscles: muscles.sort((a, b) => b.score - a.score), unknown: [...unknown] };
}

/** Muscles an exercise works at 4 or 5; if none, the ones it works hardest. */
export function mainMuscles({ muscles }: Pick<Exercise, 'muscles'>): Muscle[] {
  const worked = muscles.filter((m) => m.activation > 0);
  const top = Math.max(...worked.map((m) => m.activation));
  return worked.filter((m) => m.activation >= Math.min(4, top)).map((m) => m.muscle);
}
