// The words for what's saved and what's waiting. Pure functions only.

import type { Counts } from './records';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "9 sessions, 3 programs and 4 changed exercises"; '' if there's nothing. */
export function countText(c: Counts): string {
  const parts = [
    c.sessions && plural(c.sessions, 'session'),
    c.programs && plural(c.programs, 'program'),
    c.exercises && plural(c.exercises, 'changed exercise'),
    c.limits && plural(c.limits, 'limit'),
  ].filter((p) => typeof p === 'string');
  const last = parts.pop();
  return parts.length ? `${parts.join(', ')} and ${last}` : (last ?? '');
}

/** What the account panel says once the log is saved with the account. */
export function savedText(s: {
  busy: boolean;
  waiting: number;
  refused: number;
  offline: boolean;
}): string {
  const toSend = s.waiting - s.refused;
  if (s.busy && toSend) return 'Saving…';
  if (toSend)
    return `${plural(toSend, 'change')} waiting to be sent.${s.offline ? ' There’s no connection right now.' : ''}`;
  return s.offline
    ? 'Saved with your account. There’s no connection right now, so there may be news from your other phones.'
    : 'Saved with your account.';
}
