// What the server would prepare for Train, from made-up data. A simple version: the real rules
// and their tests are in apps/server/src/workouts.

import type { Workouts } from '@trana/api';
import { alternatives } from '@trana/core/alternatives';
import { entryHasData, inProgress, programList, sessionsNewestFirst } from '@trana/core/data';
import { today } from '@trana/core/format';
import { verdict } from '@trana/core/limits';
import type { Data } from '@trana/core/types';
import { weightStep } from '@trana/core/weight-step';

export function fakeWorkouts(data: Data): Workouts {
  const sessions = sessionsNewestFirst(data);
  const done = sessions.filter((s) => s.id !== inProgress(data, today())?.id);
  const programs = programList(data).map(({ id, name, slots }) => ({
    id,
    name,
    lastDate: done.find((s) => s.program === id)?.date ?? null,
    slots: slots.map((s) => ({
      ...s,
      start: s.exercise,
      options: alternatives(data, s.exercise).map((a) => ({ exercise: a.id, than: a.direction })),
    })),
  }));
  const exercises: Workouts['exercises'] = {};
  for (const x of Object.values(data.exercises)) {
    const { level, why, ...more } = verdict(x, data.limits);
    exercises[x.id] = {
      name: x.name,
      measure: x.measure,
      load: x.load,
      weighted: x.weighted,
      step: weightStep(x),
      warning: level !== 'ok' && why ? { level, why, ...more } : null,
      last: sessions
        .flatMap((s) => {
          const e = s.entries.find((e) => e.exercise === x.id && entryHasData(e));
          return e ? [{ session: s.id, date: s.date, note: e.note, sets: e.sets }] : [];
        })
        .slice(0, 2),
    };
  }
  const next = programs.toSorted((a, b) => (a.lastDate ?? '').localeCompare(b.lastDate ?? ''));
  return JSON.parse(JSON.stringify({ programs, next: next.map((p) => p.id), exercises }));
}
