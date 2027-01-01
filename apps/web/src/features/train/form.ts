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

/** An entry, and a session, ready for editing. */
export const toEntryForm = (e: Entry): EntryForm => ({ ...e, sets: e.sets.map(setToText) });
export const toForm = (s: Session): SessionForm => ({ ...s, entries: s.entries.map(toEntryForm) });

/** The session to save, with numbers parsed from the text fields. */
export function fromForm(f: SessionForm): Session {
  return { ...f, entries: f.entries.map((e) => ({ ...e, sets: e.sets.map(textToSet) })) };
}

/** The same number, however it's written: "17," stays as it was typed when 17 has been saved. */
const sameText = (typed: string, saved: string): boolean => parseNum(typed) === parseNum(saved);

/**
 * Make the form on screen the same as `next`, changing only what differs, so the fields stay
 * where they are: a new field in place of the one just tapped makes a phone lose its place.
 * False, and nothing changed, if it's another workout. Changes `f` in place.
 */
export function follow(f: SessionForm, next: SessionForm): boolean {
  if (f.program !== next.program || f.date !== next.date) return false;
  const { entries, ...rest } = next;
  if (!next.finished) delete f.finished;
  Object.assign(f, rest);
  const left = [...f.entries];
  f.entries = entries.map((n) => {
    const i = left.findIndex((e) => e.slot === n.slot && (n.slot || e.exercise === n.exercise));
    const [e] = i < 0 ? [] : left.splice(i, 1);
    if (!e) return n;
    const { sets, ...other } = n;
    Object.assign(e, other);
    e.sets.length = Math.min(e.sets.length, sets.length);
    sets.forEach((s, j) => {
      const there = e.sets[j];
      if (!there) e.sets.push(s);
      else {
        if (!sameText(there.w, s.w)) there.w = s.w;
        if (!sameText(there.r, s.r)) there.r = s.r;
      }
    });
    return e;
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
 * What to aim for in set `i`, from last time: the heaviest weight, since the first sets are
 * often lighter, and the reps that were done with it.
 */
export function hint(last: LastTime | null, i: number): LoggedSet {
  const sets = last?.entry.sets ?? [];
  const weights = sets.map((s) => s.w).filter((w) => w !== null);
  if (!weights.length) return sets[i] ?? { w: null, r: null };
  const w = Math.max(...weights);
  const same = sets[i];
  return { w, r: (same?.w === w ? same : sets.find((s) => s.w === w))?.r ?? null };
}

/** Fill empty weight fields with last time's heaviest weight. Changes `e` in place. */
export function useLastWeights(e: EntryForm, last: LastTime | null): void {
  const { w } = hint(last, 0);
  if (w !== null) for (const s of e.sets) if (!s.w.trim()) s.w = fmtNum(w);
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
