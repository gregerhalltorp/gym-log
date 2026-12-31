// How an exercise has developed: the best set of each workout, and what was done.

import { sessionsNewestFirst } from '@trana/core/data';
import { doneSets } from '@trana/core/format';
import type { Data } from '@trana/core/types';
import type { z } from 'zod';
import type { Progress } from '../api/schemas';

/** Null if there's no such exercise. */
export function progress(
  data: Pick<Data, 'exercises' | 'sessions'>,
  exercise: string,
): z.infer<typeof Progress> | null {
  const x = data.exercises[exercise];
  if (!x) return null;
  const { measure, load, weighted } = x;
  const points = sessionsNewestFirst(data)
    .reverse()
    .flatMap((s) => {
      // The same exercise can be in a workout twice, in different slots.
      const sets = s.entries
        .filter((e) => e.exercise === exercise && !e.skipped)
        .map((e) => doneSets(e.sets))
        .filter((done) => done.length);
      const values = sets
        .flat()
        .map((set) => (weighted ? set.w : set.r))
        .filter((v) => v != null);
      return values.length
        ? [{ session: s.id, date: s.date, value: Math.max(...values), sets }]
        : [];
    });
  return { measure, load, weighted, points };
}
