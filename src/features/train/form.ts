// The session as it's edited on screen. Set inputs keep exactly the text typed ("17,"
// while typing 17,5), so the screen never rewrites a field under your fingers; numbers are
// parsed when the session is saved. Pure functions only.

import { fmtNum, parseNum } from '@shared/format';
import type { Entry, LoggedSet, Session } from '@shared/types';
import type { LastTime } from './session';

export interface SetText { w: string; r: string }
export interface EntryForm extends Omit<Entry, 'sets'> { sets: SetText[] }
export interface SessionForm extends Omit<Session, 'entries'> { entries: EntryForm[] }

const setToText = (s: LoggedSet): SetText => ({ w: fmtNum(s.w), r: fmtNum(s.r) });
const textToSet = (t: SetText): LoggedSet => ({ w: parseNum(t.w), r: parseNum(t.r) });

/** A session ready for editing. */
export function toForm(s: Session): SessionForm {
  return { ...s, entries: s.entries.map(e => ({ ...e, sets: e.sets.map(setToText) })) };
}

/** The session to save, with numbers parsed from the text fields. */
export function fromForm(f: SessionForm): Session {
  return { ...f, entries: f.entries.map(e => ({ ...e, sets: e.sets.map(textToSet) })) };
}

/** Add a set below the last one, carrying over its weight. Changes `e` in place. */
export function addSet(e: EntryForm): void {
  const prev = e.sets[e.sets.length - 1];
  e.sets.push({ w: prev ? prev.w : '', r: '' });
}

/** Remove the last set, keeping at least one. Changes `e` in place. */
export function removeSet(e: EntryForm): void {
  if (e.sets.length > 1) e.sets.pop();
}

/**
 * Fill empty weight fields with last time's weights: set by set, and the last weight used
 * for sets beyond what was done last time. Fields already typed in are left alone.
 * Changes `e` in place.
 */
export function useLastWeights(e: EntryForm, last: LastTime | null): void {
  if (!last) return;
  const weights = last.entry.sets.map(s => s.w);
  const lastUsed = [...weights].reverse().find(w => w != null) ?? null;
  e.sets.forEach((s, i) => {
    if (s.w.trim()) return;
    const w = weights[i] ?? lastUsed;
    if (w != null) s.w = fmtNum(w);
  });
}

/**
 * After the first set's weight was typed: put it in the sets below that aren't done yet (no
 * reps) and have no weight, or still have `before`, the first set's previous weight (so
 * correcting it corrects them too). Changes `e` in place.
 */
export function fillWeights(e: EntryForm, before: string): void {
  const [first, ...rest] = e.sets;
  if (!first || !first.w.trim()) return;
  for (const s of rest) if (!s.r.trim() && (!s.w.trim() || s.w === before)) s.w = first.w;
}
