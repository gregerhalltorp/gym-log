// Train's rules: making a workout from what the server has prepared, and the little that has to
// be worked out here because it also has to work without a connection. Pure functions only.
// See docs/logic-on-the-server.md.

import type { Workouts } from '@trana/api';
import { clone, inProgress, programList, sessionsOn } from '@trana/core/data';
import type { Data, Entry, Session } from '@trana/core/types';
import { weightStep } from '@trana/core/weight-step';

type Sessions = Pick<Data, 'sessions'>;
export type PreparedProgram = Workouts['programs'][number];
export type PreparedSlot = PreparedProgram['slots'][number];
export type PreparedExercise = Workouts['exercises'][string];
export type LastTime = PreparedExercise['last'][number];

export const NOTHING: Workouts = { programs: [], next: [], exercises: {} };

/**
 * For when the server has never answered on this phone, as in a basement just after the app was
 * updated: the programs from the phone's own copy, without last time and what to swap to.
 * Goes away together with that copy (5f).
 */
export function fromCopy(data: Data): Workouts {
  const programs = programList(data).map(({ id, name, slots }) => ({
    id,
    name,
    lastDate: null,
    slots: slots.map((s) => ({ ...s, start: s.exercise, options: [] })),
  }));
  const exercises: Workouts['exercises'] = {};
  for (const [id, x] of Object.entries(data.exercises)) {
    const { name, measure, load, weighted } = x;
    exercises[id] = { name, measure, load, weighted, step: weightStep(x), warning: null, last: [] };
  }
  return { programs, next: programs.map((p) => p.id), exercises };
}

export const programOf = (w: Workouts, id: string | null): PreparedProgram | undefined =>
  w.programs.find((p) => p.id === id);

/**
 * When each program was last done: what the server said, or later if it has been done on this
 * phone since. A workout in progress doesn't count as done yet.
 */
export function lastDates(w: Workouts, data: Sessions, today: string): Map<string, string> {
  const last = new Map(w.programs.map((p) => [p.id, p.lastDate ?? '']));
  const going = inProgress(data, today)?.id;
  for (const s of Object.values(data.sessions)) {
    const there = last.get(s.program);
    if (s.id !== going && there !== undefined && s.date > there) last.set(s.program, s.date);
  }
  return last;
}

/** The program up next. One that's been done since the server answered goes last. */
export function upNext(w: Workouts, data: Sessions, today: string): string | null {
  const last = lastDates(w, data, today);
  const since = (id: string) => {
    const d = last.get(id) ?? '';
    return d > (programOf(w, id)?.lastDate ?? '') ? d : '';
  };
  return w.next.toSorted((a, b) => since(a).localeCompare(since(b)))[0] ?? null;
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

/** The latest time for an exercise that isn't the workout on screen. */
export const lastFor = (w: Workouts, exercise: string, session: string): LastTime | null =>
  w.exercises[exercise]?.last.find((l) => l.session !== session) ?? null;

function newEntry(w: Workouts, slot: PreparedSlot): Entry {
  return {
    slot: slot.id,
    exercise: slot.start,
    name: w.exercises[slot.start]?.name ?? slot.start,
    sets: Array.from({ length: Math.max(1, slot.sets) }, () => ({ w: null, r: null })),
    note: '',
    skipped: false,
  };
}

/** The highest session number of a program on a date; 0 if there are none. */
export function latestNumber(data: Sessions, date: string, programId: string): number {
  return sessionsOn(data, date, programId).length;
}

/** The number of a session that day, whether it's saved or about to be. */
export function numberOf(data: Sessions, s: Pick<Session, 'id' | 'date' | 'program'>): number {
  const saved = sessionsOn(data, s.date, s.program);
  const i = saved.findIndex((x) => x.id === s.id);
  return i < 0 ? saved.length + 1 : i + 1;
}

/** A new, empty session for a program on a date. */
export function newSession(w: Workouts, date: string, program: string): Session {
  const p = programOf(w, program);
  return {
    id: crypto.randomUUID(),
    date,
    started: Date.now(),
    program,
    programName: p?.name ?? program,
    entries: p?.slots.map((slot) => newEntry(w, slot)) ?? [],
  };
}

/**
 * The session to show for a program and date: the saved one (with entries added for slots
 * that are new in the program), or a new one. Always a copy.
 */
export function openSession(
  w: Workouts,
  data: Sessions,
  date: string,
  program: string,
  n = 1,
): Session {
  const saved = sessionsOn(data, date, program)[n - 1];
  if (!saved) return newSession(w, date, program);
  const s = clone(saved);
  s.entries.push(...newEntries(w, s));
  return s;
}

/** Empty entries for what has been added to the program since. */
export const newEntries = (
  w: Workouts,
  s: { program: string; entries: Pick<Entry, 'slot'>[] },
): Entry[] =>
  (programOf(w, s.program)?.slots ?? [])
    .filter((slot) => !s.entries.some((e) => e.slot === slot.id))
    .map((slot) => newEntry(w, slot));

/** Switch an entry to another exercise, keeping the sets typed so far. Changes `entry` in place. */
export function pickExercise(
  w: Workouts,
  entry: Pick<Entry, 'exercise' | 'name'>,
  exercise: string,
): void {
  entry.exercise = exercise;
  entry.name = w.exercises[exercise]?.name ?? exercise;
}
