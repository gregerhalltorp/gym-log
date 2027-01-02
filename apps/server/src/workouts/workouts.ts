// Everything an app needs to log a workout, for all programs in use, so that it works without a
// connection afterwards. See docs/logic-on-the-server.md.

import { alternatives } from '@trana/core/alternatives';
import { entryHasData, inProgress, programList, sessionsNewestFirst } from '@trana/core/data';
import { verdict } from '@trana/core/limits';
import type { Data, Exercise, Limit, Session, Slot } from '@trana/core/types';
import { weightStep } from '@trana/core/weight-step';
import type { z } from 'zod';
import type { Workouts } from '../api/schemas';

type Answer = z.infer<typeof Workouts>;
type Last = Answer['exercises'][string]['last'];

/** `today`: the day where the person is. */
export function workouts(data: Data, today: string): Answer {
  const sessions = sessionsNewestFirst(data);
  const going = inProgress(data, today)?.id;
  const programs = programList(data).map((p) => ({
    id: p.id,
    name: p.name,
    lastDate: sessions.find((s) => s.program === p.id && s.id !== going)?.date ?? null,
    slots: p.slots.map((slot) => prepare(data, sessions, p.id, slot)),
  }));
  const last = lastTimes(sessions);
  const needed = new Set([
    ...programs.flatMap((p) =>
      p.slots.flatMap((s) => [s.exercise, ...s.options.map((o) => o.exercise)]),
    ),
    ...sessions.flatMap((s) => s.entries.map((e) => e.exercise)),
  ]);
  return {
    programs,
    // Least recently done first, and before them those never done.
    next: programs
      .toSorted((a, b) => (a.lastDate ?? '').localeCompare(b.lastDate ?? ''))
      .map((p) => p.id),
    exercises: Object.fromEntries(
      [...needed].flatMap((id) => {
        const x = data.exercises[id];
        return x ? [[id, about(x, data.limits, last.get(id) ?? [])]] : [];
      }),
    ),
  };
}

function prepare(data: Data, sessions: readonly Session[], program: string, slot: Slot) {
  const options = alternatives(data, slot.exercise).map((a) => ({
    exercise: a.id,
    than: a.direction,
  }));
  // What was done in this slot last time, if it's still something to choose.
  const before = sessions
    .filter((s) => s.program === program)
    .flatMap((s) => s.entries.find((e) => e.slot === slot.id && entryHasData(e)) ?? [])[0];
  const start = options.find((o) => o.exercise === before?.exercise)?.exercise ?? slot.exercise;
  return { ...slot, start, options };
}

/** The two latest times each exercise was done, whatever the program. */
function lastTimes(sessions: readonly Session[]): Map<string, Last> {
  const last = new Map<string, Last>();
  for (const s of sessions) {
    const seen = new Set<string>();
    for (const e of s.entries) {
      if (seen.has(e.exercise) || !entryHasData(e)) continue;
      seen.add(e.exercise);
      const times = last.get(e.exercise) ?? [];
      if (times.length < 2) times.push({ session: s.id, date: s.date, note: e.note, sets: e.sets });
      last.set(e.exercise, times);
    }
  }
  return last;
}

function about(
  x: Exercise,
  limits: readonly Limit[] | undefined,
  last: Last,
): Answer['exercises'][string] {
  const { level, why, ...more } = verdict(x, limits);
  return {
    name: x.name,
    measure: x.measure,
    load: x.load,
    weighted: x.weighted,
    step: weightStep(x),
    warning: level !== 'ok' && why ? { level, why, ...more } : null,
    last,
  };
}
