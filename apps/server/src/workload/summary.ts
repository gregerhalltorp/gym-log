// What was done in a workout, added up: for the screen after Finish.

import { doneSets } from '@trana/core/format';
import type { Data, Session } from '@trana/core/types';
import type { z } from 'zod';
import type { Summary } from '../api/schemas';
import { doneWork, muscleLoads } from './load';
import { worked } from './worked';

type Counts = Omit<z.infer<typeof Summary>, 'worked'>;

/**
 * Exercises and sets with something logged, exercises skipped, and the weight moved: weight
 * × reps, counted twice for exercises logged per hand. Timed sets and carries add no weight.
 */
function countUp(data: Pick<Data, 'exercises'>, session: Pick<Session, 'entries'>): Counts {
  const out: Counts = { exercises: 0, sets: 0, skipped: 0, kg: 0 };
  for (const e of session.entries) {
    if (e.skipped) {
      out.skipped++;
      continue;
    }
    const done = doneSets(e.sets);
    const ex = data.exercises[e.exercise];
    if (!done.length) continue;
    out.exercises++;
    out.sets += done.length;
    if (ex && ex.measure === 'reps' && ex.weighted)
      for (const s of done) out.kg += (s.w ?? 0) * (s.r ?? 0) * (ex.load === 'per-hand' ? 2 : 1);
  }
  return out;
}

export const summary = (
  data: Pick<Data, 'exercises'>,
  session: Pick<Session, 'entries'>,
): z.infer<typeof Summary> => ({
  ...countUp(data, session),
  worked: worked(muscleLoads(data, doneWork(session.entries))),
});
