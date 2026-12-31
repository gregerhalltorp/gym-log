// The words on a card in History. What there is comes from the server
// (apps/server/src/history/history.ts). Pure functions only.

import type { History } from '@trana/api';
import { dateLabel, summarize } from '@trana/core/format';

export type PastSession = History['sessions'][number];

export interface Row {
  name: string;
  note: string;
  result: string;
}
export interface Card {
  id: string;
  title: string;
  programName: string;
  rows: Row[];
}

export const card = (s: PastSession): Card => ({
  id: s.id,
  title: dateLabel(s.date),
  programName: s.programName + (s.n > 1 ? ` · session ${s.n}` : ''),
  rows: s.entries.map((e) => ({
    name: e.name,
    note: e.note,
    result: e.skipped ? 'Skipped' : summarize(e, e) || '–',
  })),
});
