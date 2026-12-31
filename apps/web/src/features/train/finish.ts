// What Train says about a finished session. Pure functions only.

import { doneSets, ymd } from '@trana/core/format';
import type { Data, Session } from '@trana/core/types';

export interface SessionSummary {
  exercises: number;
  sets: number;
  skipped: number;
  kg: number;
}

/**
 * Exercises and sets with something logged, exercises skipped, and the weight moved: weight
 * × reps, counted twice for exercises logged per hand. Timed sets and carries add no weight.
 */
export function sessionSummary(
  data: Pick<Data, 'exercises'>,
  session: Pick<Session, 'entries'>,
): SessionSummary {
  const out: SessionSummary = { exercises: 0, sets: 0, skipped: 0, kg: 0 };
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

const MINUTE = 60_000;
/** Longer than this and it was left open. */
const LONGEST = 12 * 60 * MINUTE;

/**
 * How many whole minutes a session took, or has been going at `now`. Breaks count: it's from
 * the first thing logged until Finish. Null if it isn't known: it was logged on another day,
 * or left open, or it's from before start times were kept (data.ts gave those a whole minute).
 */
export function minutes(
  s: Pick<Session, 'date' | 'started' | 'finished'>,
  now: number,
): number | null {
  if (s.started % MINUTE === 0 || ymd(new Date(s.started)) !== s.date) return null;
  const ms = (s.finished ?? now) - s.started;
  return ms < 0 || ms > LONGEST ? null : Math.floor(ms / MINUTE);
}
/** "42 min", "1 h 5 min". */
export const minutesText = (n: number): string =>
  n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "5 exercises · 18 sets · 3 240 kg lifted · 1 skipped". */
export function summaryLine(s: SessionSummary, took: number | null = null): string {
  const kg = String(Math.round(s.kg)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return [
    plural(s.exercises, 'exercise'),
    plural(s.sets, 'set'),
    s.kg > 0 ? `${kg} kg lifted` : '',
    s.skipped ? `${s.skipped} skipped` : '',
    took ? minutesText(took) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
