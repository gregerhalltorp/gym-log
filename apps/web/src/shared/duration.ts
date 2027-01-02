// How long a workout took. In the app and not on the server: which day something started
// depends on where the phone is. Pure functions only.

import { ymd } from '@trana/core/format';
import type { Session } from '@trana/core/types';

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
