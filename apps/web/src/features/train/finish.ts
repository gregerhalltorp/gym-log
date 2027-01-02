// What Train says about how a session went. The counting is done by the server
// (apps/server/src/workload/summary.ts). Pure functions only.

import { minutesText } from '@shared/duration';
import type { Summary } from '@trana/api';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "5 exercises · 18 sets · 3 240 kg lifted · 1 skipped · 52 min"; only the time until the rest is known. */
export function summaryLine(s: Summary | null, took: number | null): string {
  const kg = String(Math.round(s?.kg ?? 0)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return [
    s ? plural(s.exercises, 'exercise') : '',
    s ? plural(s.sets, 'set') : '',
    s?.kg ? `${kg} kg lifted` : '',
    s?.skipped ? `${s.skipped} skipped` : '',
    took ? minutesText(took) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
