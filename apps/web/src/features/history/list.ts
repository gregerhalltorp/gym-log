// The words in History. What there is comes from the server
// (apps/server/src/history/history.ts). Pure functions only.

import { minutes, minutesText } from '@shared/duration';
import type { History } from '@trana/api';
import { summarize } from '@trana/core/format';

export type PastSession = History['sessions'][number];

export interface Words {
  program: string;
  /** "Friday 1 January"; the year is in the heading. */
  day: string;
  /** "48 min" and "17 sets", or only what's known. */
  short: string[];
  rows: { name: string; note: string; result: string }[];
}

/** At noon, so it's the same day wherever the phone is. */
const noon = (date: string) => new Date(`${date}T12:00`);
const part = (date: string, what: Intl.DateTimeFormatOptions) =>
  noon(date).toLocaleDateString('en-GB', what);

export function words(s: PastSession): Words {
  const { finished } = s;
  const took = finished === null ? null : minutes({ ...s, finished }, finished);
  const sets = s.entries.reduce((n, e) => n + e.sets.length, 0);
  return {
    program: s.programName,
    day: `${part(s.date, { weekday: 'long' })} ${noon(s.date).getDate()} ${part(s.date, { month: 'long' })}${s.n > 1 ? `, session ${s.n}` : ''}`,
    short: [
      took ? minutesText(took) : '',
      sets ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : '',
    ].filter(Boolean),
    rows: s.entries.map((e) => ({
      name: e.name,
      note: e.note,
      result: e.skipped ? 'Skipped' : summarize(e, e) || '–',
    })),
  };
}

export interface Month {
  /** "January 2027" */
  name: string;
  sessions: PastSession[];
}

/** In the order they come. */
export function byMonth(sessions: readonly PastSession[]): Month[] {
  const months: Month[] = [];
  for (const s of sessions) {
    const name = `${part(s.date, { month: 'long' })} ${noon(s.date).getFullYear()}`;
    if (months.at(-1)?.name !== name) months.push({ name, sessions: [] });
    months.at(-1)?.sessions.push(s);
  }
  return months;
}
