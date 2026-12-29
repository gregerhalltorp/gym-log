// What the App page says about the data on this device and about a file being imported.
// Pure functions only.

import { dateLabel, ymd } from '@trana/core/format';
import type { Data } from '@trana/core/types';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "12 sessions on this device. Last export: 3 Dec." */
export function deviceLine(data: Pick<Data, 'sessions' | 'settings'>): string {
  const n = Object.keys(data.sessions).length;
  const lb = data.settings?.lastBackup;
  return `${plural(n, 'session')} on this device. ${lb ? `Last export: ${dateLabel(ymd(new Date(lb)))}.` : 'Not exported yet.'}`;
}

export interface ImportSummary {
  sessions: string;
  range: string;
  rest: string;
}

/** The parts of "This file has 9 sessions (7 Nov – 22 Dec), 3 programs and 28 exercises." */
export function importSummary(incoming: Data): ImportSummary {
  const dates = Object.values(incoming.sessions)
    .map((s) => s.date)
    .sort();
  const first = dates[0];
  const last = dates.at(-1);
  return {
    sessions: plural(dates.length, 'session'),
    range: first && last ? ` (${dateLabel(first)} – ${dateLabel(last)})` : '',
    rest: `${plural(Object.keys(incoming.programs).length, 'program')} and ${plural(Object.keys(incoming.exercises).length, 'exercise')}`,
  };
}
