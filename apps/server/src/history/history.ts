// Past workouts, newest first: what was done in each. In numbers and codes; the app has the words.

import {
  entryHasData,
  orderedEntries,
  programList,
  sessionNumbers,
  sessionsNewestFirst,
} from '@trana/core/data';
import { doneSets } from '@trana/core/format';
import type { Data } from '@trana/core/types';
import type { z } from 'zod';
import type { History } from '../api/schemas';

/** How many workouts at a time. */
export const MOST = 30;

/** `program`: only of that one. `before`: go on after this workout. */
export function history(
  data: Data,
  { program, before }: { program?: string; before?: string } = {},
): z.infer<typeof History> {
  const numbers = sessionNumbers(data);
  const all = sessionsNewestFirst(data).filter((s) => !program || s.program === program);
  const from = before ? all.findIndex((s) => s.id === before) + 1 : 0;
  return {
    // Archived ones too: old workouts may be of those.
    programs: programList(data, { includeArchived: true }).map(({ id, name }) => ({ id, name })),
    sessions: all.slice(from, from + MOST).map((s) => ({
      id: s.id,
      date: s.date,
      program: s.program,
      // As it's called now, or then if it's gone.
      programName: data.programs[s.program]?.name ?? s.programName,
      n: numbers.get(s.id) ?? 1,
      started: s.started,
      finished: s.finished ?? null,
      entries: orderedEntries(data.programs[s.program]?.slots ?? [], s)
        .filter((e) => entryHasData(e) || e.skipped || e.note)
        .map((e) => {
          const x = data.exercises[e.exercise];
          return {
            exercise: e.exercise,
            name: e.name,
            note: e.note,
            skipped: e.skipped,
            measure: x?.measure ?? 'reps',
            load: x?.load ?? 'total',
            sets: e.skipped ? [] : doneSets(e.sets),
          };
        }),
    })),
    more: all.length > from + MOST,
  };
}
