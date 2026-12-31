// The session as it's edited on screen. Set inputs keep exactly the text typed ("17,"
// while typing 17,5), so the screen never rewrites a field under your fingers; numbers are
// parsed when the session is saved. Pure functions only.

import { fmtNum, parseNum } from '@trana/core/format';
import type { Entry, LoggedSet, Session } from '@trana/core/types';
import type { LastTime } from './session';

export interface SetText {
  w: string;
  r: string;
}
export interface EntryForm extends Omit<Entry, 'sets'> {
  sets: SetText[];
}
export interface SessionForm extends Omit<Session, 'entries'> {
  entries: EntryForm[];
}

const setToText = (s: LoggedSet): SetText => ({ w: fmtNum(s.w), r: fmtNum(s.r) });
const textToSet = (t: SetText): LoggedSet => ({ w: parseNum(t.w), r: parseNum(t.r) });

/** A session ready for editing. */
export function toForm(s: Session): SessionForm {
  return { ...s, entries: s.entries.map((e) => ({ ...e, sets: e.sets.map(setToText) })) };
}

/** The session to save, with numbers parsed from the text fields. */
export function fromForm(f: SessionForm): Session {
  return { ...f, entries: f.entries.map((e) => ({ ...e, sets: e.sets.map(textToSet) })) };
}

/**
 * Make the form on screen the same as `next`, changing only what differs, so the fields stay
 * where they are: a new field in place of the one just tapped makes a phone lose its place.
 * False, and nothing changed, if it's another workout or has other exercises. Changes `f` in place.
 */
export function follow(f: SessionForm, next: SessionForm): boolean {
  if (f.program !== next.program || f.date !== next.date) return false;
  if (f.entries.length !== next.entries.length) return false;
  if (f.entries.some((e, i) => e.slot !== next.entries[i]?.slot)) return false;
  const { entries, ...rest } = next;
  if (!next.finished) delete f.finished;
  Object.assign(f, rest);
  f.entries.forEach((e, i) => {
    const { sets = [], ...other } = entries[i] ?? {};
    Object.assign(e, other);
    e.sets.length = Math.min(e.sets.length, sets.length);
    sets.forEach((s, j) => {
      const there = e.sets[j];
      if (there) Object.assign(there, s);
      else e.sets.push({ ...s });
    });
  });
  return true;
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
  const weights = last.entry.sets.map((s) => s.w);
  const lastUsed = [...weights].reverse().find((w) => w != null) ?? null;
  e.sets.forEach((s, i) => {
    if (s.w.trim()) return;
    const w = weights[i] ?? lastUsed;
    if (w != null) s.w = fmtNum(w);
  });
}

/**
 * After the weight of set `from` was changed: the sets after it get the same weight. Sets
 * already done (with reps) keep what was logged. Changes `e` in place.
 */
export function carryWeight(e: EntryForm, from: number): void {
  const w = e.sets[from]?.w;
  if (!w?.trim()) return;
  for (const s of e.sets.slice(from + 1)) if (!s.r.trim()) s.w = w;
}
