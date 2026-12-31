// What History shows: the program filter and one card per past session. Pure functions only.

import {
  entryHasData,
  orderedEntries,
  programList,
  sessionNumbers,
  sessionsNewestFirst,
} from '@trana/core/data';
import { dateLabel, summarize } from '@trana/core/format';
import type { Data } from '@trana/core/types';

/** 'all', or a program id. */
export type Filter = string;

export interface FilterOption {
  id: Filter;
  label: string;
}
export interface Row {
  name: string;
  note: string;
  result: string;
}
export interface Card {
  id: string;
  date: string;
  program: string;
  n: number;
  title: string;
  programName: string;
  rows: Row[];
}

/** All, then every program, archived ones included (old sessions may use them). */
export function filterOptions(data: Data): FilterOption[] {
  return [
    { id: 'all', label: 'All' },
    ...programList(data, { includeArchived: true }).map((p) => ({ id: p.id, label: p.name })),
  ];
}

/**
 * Sessions newest first, for one program or all. Each card lists the exercises that have
 * something to show: logged sets, a note, or Skipped. Program names come from the program
 * as it is now, or from the session if the program is gone.
 */
export function cards(data: Data, filter: Filter): Card[] {
  const numbers = sessionNumbers(data);
  return sessionsNewestFirst(data)
    .filter((s) => filter === 'all' || s.program === filter)
    .map((s) => ({ ...s, n: numbers.get(s.id) ?? 1 }))
    .map((s) => ({
      id: s.id,
      date: s.date,
      program: s.program,
      n: s.n,
      title: dateLabel(s.date),
      programName:
        (data.programs[s.program]?.name ?? s.programName ?? '') +
        (s.n > 1 ? ` · session ${s.n}` : ''),
      rows: orderedEntries(data, s)
        .filter((e) => entryHasData(e) || e.skipped || e.note)
        .map((e) => ({
          name: e.name,
          note: e.note,
          result: e.skipped ? 'Skipped' : summarize(e, data.exercises[e.exercise]) || '–',
        })),
    }));
}
