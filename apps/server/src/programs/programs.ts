// Your programs: what there is, and what can be done with them. Each change gives the programs
// that have to be saved. Pure functions only.

import { programList, uniqueId } from '@trana/core/data';
import type { Exercise, Program, Session } from '@trana/core/types';
import type { z } from 'zod';
import type { EditedProgram, NewPrograms, Programs, StoredRecord } from '../api/schemas';

export interface Own {
  version: number;
  program: Program;
}
export type OwnPrograms = ReadonlyMap<string, Own>;

/** What a program is called until it gets a name. */
const NO_NAME = 'New program';

export const ownPrograms = (records: readonly StoredRecord[]): OwnPrograms =>
  new Map(
    records.flatMap((r) =>
      r.kind === 'program' && r.data ? [[r.id, { version: r.version, program: r.data }]] : [],
    ),
  );
/** Also those that are gone: an id isn't used again. */
export const takenIds = (records: readonly StoredRecord[]): Set<string> =>
  new Set(records.filter((r) => r.kind === 'program').map((r) => r.id));

export function listed(
  own: OwnPrograms,
  sessions: Record<string, Session>,
): z.infer<typeof Programs> {
  const logged = new Set(Object.values(sessions).map((s) => s.program));
  const programs = Object.fromEntries([...own].map(([id, o]) => [id, o.program]));
  return {
    programs: programList({ programs }, { includeArchived: true }).map((p) => ({
      ...p,
      version: own.get(p.id)?.version ?? 1,
      logged: logged.has(p.id),
      previous: p.previous ? { wish: p.previous.wish, at: p.previous.at } : null,
    })),
  };
}

type Slots = z.infer<typeof EditedProgram>['slots'];
type Exercises = Record<string, Exercise>;

/** An exercise that doesn't exist, unless it's been deleted from under a program that has it. */
export function unknownExercise(
  slots: Slots,
  exercises: Exercises,
  before?: Program,
): string | undefined {
  const had = new Set(before?.slots.map((s) => s.exercise));
  return slots.find((s) => !exercises[s.exercise] && !had.has(s.exercise))?.exercise;
}

/** New slots get a number nobody has had: what was done in a slot is remembered by its id. */
function withIds(slots: Slots, before: Program['slots'] = []): Program['slots'] {
  const number = (id: string | null) => Number(/^s(\d+)$/.exec(id ?? '')?.[1] ?? 0);
  let last = Math.max(0, ...[...before, ...slots].map((s) => number(s.id)));
  return slots.map((s) => ({ ...s, id: s.id ?? `s${++last}` }));
}
const nameFrom = (name: string) => name.trim() || NO_NAME;

/** The new ones, last in the order they came unless they say where, and those put away for them. */
export function create(
  own: OwnPrograms,
  ids: ReadonlySet<string>,
  { programs, archiveOthers }: z.infer<typeof NewPrograms>,
): { fresh: Program[]; archived: Program[] } {
  const all = [...own.values()].map((o) => o.program);
  const taken = new Set(ids);
  let last = Math.max(-1, ...all.map((p) => p.order ?? 0));
  const fresh = programs.map((p) => {
    const name = nameFrom(p.name);
    const id = uniqueId(name, taken);
    taken.add(id);
    return { id, name, order: p.order ?? ++last, archived: false, slots: withIds(p.slots) };
  });
  return {
    fresh,
    archived: archiveOthers
      ? all.filter((p) => !p.archived).map((p) => ({ ...p, archived: true }))
      : [],
  };
}

/** `now`: when it was asked for, if it was. An ordinary edit doesn't lose the way back. */
export function edit(
  p: Program,
  { name, slots, wish }: z.infer<typeof EditedProgram>,
  now: number,
): Program {
  return {
    ...p,
    name: nameFrom(name),
    slots: withIds(slots, p.slots),
    ...(wish === undefined ? {} : { previous: { name: p.name, slots: p.slots, wish, at: now } }),
  };
}

/** Done with the last change that was asked for: back to how it was, or keep it. */
export function settle({ previous, ...p }: Program, back: boolean): Program {
  return back && previous ? { ...p, name: previous.name, slots: previous.slots } : p;
}
