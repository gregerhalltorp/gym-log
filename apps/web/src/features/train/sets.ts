// Logging set by set: which one is next, what it starts from, and plus and minus.
// A set is done when it has reps (or seconds, or metres). Pure functions only.

import { fmtNum, parseNum, summarize } from '@trana/core/format';
import type { LoggedSet } from '@trana/core/types';
import type { EntryForm, SetText } from './form';
import type { LastTime, PreparedExercise, PreparedSlot } from './session';

export const isDone = (s: SetText): boolean => parseNum(s.r) !== null;
const isComplete = (e: EntryForm): boolean => e.sets.every(isDone);
/** It needs nothing more: every set is done, or it's skipped. */
export const isOver = (e: EntryForm): boolean => e.skipped || isComplete(e);

/** The first set that isn't done; null when all are. */
export function nextSet(e: EntryForm): number | null {
  const i = e.sets.findIndex((s) => !isDone(s));
  return i < 0 ? null : i;
}

/** The next exercise with something left to do after `from`, or before it if that's all there is. */
export function nextEntry(entries: readonly EntryForm[], from: EntryForm | null): EntryForm | null {
  const at = from ? entries.indexOf(from) : -1;
  return [...entries.slice(at + 1), ...entries.slice(0, at + 1)].find((e) => !isOver(e)) ?? null;
}

/**
 * What to aim for in set `i`, from last time: the heaviest weight, since the first sets are
 * often lighter, and the reps that were done with it.
 */
export function hint(last: LastTime | null, i: number): LoggedSet {
  const sets = last?.sets ?? [];
  const weights = sets.map((s) => s.w).filter((w) => w !== null);
  if (!weights.length) return sets[i] ?? { w: null, r: null };
  const w = Math.max(...weights);
  const same = sets[i];
  return { w, r: (same?.w === w ? same : sets.find((s) => s.w === w))?.r ?? null };
}

/** "8–10" → 8, "45 s" → 45; null when it says no number. */
const planned = (slot: PreparedSlot | undefined): number | null =>
  parseNum(/\d+/.exec(slot?.reps ?? '')?.[0]);

/**
 * What a set that isn't done starts from, and is logged as if it's right: the weight of the set
 * before it, or else last time's, and last time's reps, or else what the program says.
 */
export function startFrom(
  e: EntryForm,
  i: number,
  last: LastTime | null,
  slot?: PreparedSlot,
): SetText {
  const aim = hint(last, i);
  const before = e.sets.slice(0, i).findLast((s) => s.w.trim())?.w;
  return { w: before ?? fmtNum(aim.w), r: fmtNum(aim.r ?? planned(slot)) };
}

/** The set as it's shown: what's been entered, and for the rest what it starts from. */
export const shownSet = (s: SetText, from: SetText): SetText => ({
  w: s.w.trim() ? s.w : from.w,
  r: s.r.trim() ? s.r : from.r,
});

/** One tap on plus or minus. Never below 0. */
export const stepped = (text: string, by: number): string =>
  fmtNum(Math.max(0, Number(((parseNum(text) ?? 0) + by).toFixed(3))));

/** How much a tap changes the reps, seconds or metres. */
export const countStep = (x: Pick<PreparedExercise, 'measure'> | undefined): number =>
  x?.measure === 'time' || x?.measure === 'distance' ? 5 : 1;

/** An exercise on one line: "✓ 60 kg × 8 / 8 / 7", "1 of 3", or what's planned. */
export function inShort(
  e: EntryForm,
  x: PreparedExercise | undefined,
  slot: PreparedSlot | undefined,
): string {
  const done = e.sets.filter(isDone).length;
  if (!done) return slot ? `${slot.sets} × ${slot.reps}` : '';
  if (!isComplete(e)) return `${done} of ${e.sets.length}`;
  return `✓ ${setsText(e.sets, x)}`;
}

/** "45 kg × 10". */
export const setsText = (sets: readonly SetText[], x: PreparedExercise | undefined): string =>
  summarize({ sets: sets.map((s) => ({ w: parseNum(s.w), r: parseNum(s.r) })) }, x);
