// Train's rules: which program is up next, last time, the default pick in a slot, and
// building or reopening a session. Pure functions only. See docs/data-model.md.

import { alternatives } from '@features/exercises';
import {
  clone,
  entryHasData,
  programList,
  sessionHasData,
  sessionsNewestFirst,
  sessionsOn,
} from '@trana/core/data';
import type { Data, Entry, Session, Slot } from '@trana/core/types';

/**
 * The workout going on: the session last saved today, if it isn't finished. Older sessions
 * never count, so forgetting to tap Finish only matters until the next day.
 */
export function inProgress(data: Data, today: string): Session | null {
  let latest: Session | null = null;
  for (const s of Object.values(data.sessions)) {
    if (
      s.date === today &&
      sessionHasData(s) &&
      (!latest || (s.updated ?? 0) > (latest.updated ?? 0))
    )
      latest = s;
  }
  return latest && !latest.finished ? latest : null;
}

/**
 * The active program done least recently; programs never done come first, in their order.
 * A workout in progress doesn't count as done yet.
 */
export function upNext(data: Data, today: string): string | null {
  const last: Record<string, string> = {};
  const going = inProgress(data, today)?.id;
  for (const s of Object.values(data.sessions)) {
    if (s.id === going) continue;
    const d = last[s.program];
    if (!d || s.date > d) last[s.program] = s.date;
  }
  let best: { id: string; d: string } | null = null;
  for (const p of programList(data)) {
    const d = last[p.id] || '';
    if (!best || d < best.d) best = { id: p.id, d };
  }
  return best ? best.id : null;
}

/** A workout this recently edited is still going, even if midnight has passed. */
const STILL_GOING_MS = 3 * 60 * 60 * 1000;

/**
 * Whether Train should move on to today: the app stayed open past midnight while showing
 * what was then today (`followed`). Not if another date was picked, or while the workout
 * is still going. `lastEdit` and `now` are milliseconds since 1970.
 */
export function isNewDay(at: {
  shown: string;
  followed: string;
  today: string;
  lastEdit: number;
  now: number;
}): boolean {
  return (
    at.today !== at.followed && at.shown === at.followed && at.now - at.lastEdit >= STILL_GOING_MS
  );
}

export interface LastTime {
  session: Session;
  entry: Entry;
}

/** The newest session other than `excludeId` with logged sets for this exercise. */
export function lastFor(data: Data, exId: string, excludeId?: string): LastTime | null {
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId) continue;
    const e = s.entries.find((e) => e.exercise === exId && entryHasData(e));
    if (e) return { session: s, entry: e };
  }
  return null;
}

/** Which exercise to preselect in a slot: last time's pick in this slot if it's still allowed, else the planned one. */
export function defaultPick(data: Data, programId: string, slot: Slot, excludeId?: string): string {
  const allowed = new Set([slot.exercise, ...alternatives(data, slot.exercise).map((a) => a.id)]);
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId || s.program !== programId) continue;
    const e = s.entries.find((e) => e.slot === slot.id && entryHasData(e));
    if (e)
      return allowed.has(e.exercise) && data.exercises[e.exercise] ? e.exercise : slot.exercise;
  }
  return slot.exercise;
}

function newEntry(data: Data, programId: string, slot: Slot, excludeId: string): Entry {
  const exId = defaultPick(data, programId, slot, excludeId);
  const ex = data.exercises[exId];
  return {
    slot: slot.id,
    exercise: exId,
    name: ex ? ex.name : exId,
    sets: Array.from({ length: Math.max(1, +slot.sets || 1) }, () => ({ w: null, r: null })),
    note: '',
    skipped: false,
  };
}

/** The highest session number of a program on a date; 0 if there are none. */
export function latestNumber(
  data: Pick<Data, 'sessions'>,
  date: string,
  programId: string,
): number {
  return sessionsOn(data, date, programId).length;
}

/** The number of a session that day, whether it's saved or about to be. */
export function numberOf(
  data: Pick<Data, 'sessions'>,
  s: Pick<Session, 'id' | 'date' | 'program'>,
): number {
  const saved = sessionsOn(data, s.date, s.program);
  const i = saved.findIndex((x) => x.id === s.id);
  return i < 0 ? saved.length + 1 : i + 1;
}

/** A new, empty session for a program on a date. */
export function newSession(data: Data, date: string, programId: string): Session {
  const p = data.programs[programId];
  const id = crypto.randomUUID();
  return {
    id,
    date,
    started: Date.now(),
    program: programId,
    programName: p ? p.name : programId,
    entries: p ? p.slots.map((sl) => newEntry(data, programId, sl, id)) : [],
  };
}

/**
 * The session to show for a program and date: the saved one (with entries added for slots
 * that are new in the program), or a new one. Always a copy.
 */
export function openSession(data: Data, date: string, programId: string, n = 1): Session {
  const saved = sessionsOn(data, date, programId)[n - 1];
  if (!saved) return newSession(data, date, programId);
  const s = clone(saved);
  s.entries.push(...newEntries(data, s));
  return s;
}

/** Empty entries for what has been added to the program since. */
export function newEntries(
  data: Data,
  s: { id: string; program: string; entries: Pick<Entry, 'slot'>[] },
): Entry[] {
  return (data.programs[s.program]?.slots ?? [])
    .filter((sl) => !s.entries.some((e) => e.slot === sl.id))
    .map((sl) => newEntry(data, s.program, sl, s.id));
}

/** Switch an entry to another exercise, keeping the sets typed so far. Changes `entry` in place. */
export function pickExercise<E extends Pick<Entry, 'exercise' | 'name'>>(
  data: Data,
  entry: E,
  exId: string,
): E {
  const ex = data.exercises[exId];
  entry.exercise = exId;
  entry.name = ex ? ex.name : exId;
  return entry;
}
