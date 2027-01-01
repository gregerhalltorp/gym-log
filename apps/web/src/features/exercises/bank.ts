// The exercise bank editor's rules: the bank as edited on screen (a draft until Save), the
// changes the screen can make, and what it shows. Pure functions; the ones that change the
// draft change it in place.

import { alternatives, type Direction } from '@trana/core/alternatives';
import { clone, EQUIPMENT, MUSCLES, PATTERNS, POSITIONS, uniqueId } from '@trana/core/data';
import { nice } from '@trana/core/format';
import { positionLabel } from '@trana/core/limits';
import type {
  Data,
  Equipment,
  Exercise,
  Joint,
  Load,
  Measure,
  Muscle,
  Position,
  Strain,
} from '@trana/core/types';

/** An exercise not saved yet: it gets its id from its name on Save. */
export type ExerciseDraft = Exercise & { _new?: true };
export type BankForm = Record<string, ExerciseDraft>;

export interface Choice<T extends string = string> {
  id: T;
  label: string;
}

export const PATTERN_CHOICES: Choice[] = PATTERNS.map((p) => ({ id: p, label: nice(p) }));
export const MUSCLE_CHOICES: Choice<Muscle>[] = MUSCLES.map((m) => ({ id: m, label: nice(m) }));
export const MEASURE_CHOICES: Choice<Measure>[] = [
  { id: 'reps', label: 'Reps' },
  { id: 'time', label: 'Seconds' },
  { id: 'distance', label: 'Metres' },
];
export const LOAD_CHOICES: Choice<Load>[] = [
  { id: 'total', label: 'Total' },
  { id: 'per-hand', label: 'Per hand' },
];
export const ACTIVATIONS = [1, 2, 3, 4, 5] as const;

export const LEVEL_CHOICES: Choice[] = [
  { id: '1', label: 'Beginner' },
  { id: '2', label: 'Some experience' },
  { id: '3', label: 'Advanced' },
];
export const STRAIN_CHOICES: Choice[] = [
  { id: '1', label: '1 a little' },
  { id: '2', label: '2 real load' },
  { id: '3', label: '3 heavy' },
];
export const FEELS_CHOICES: Choice[] = [
  { id: 'works', label: 'Works for me' },
  { id: 'hurts', label: 'Hurts' },
];
export const EQUIPMENT_CHOICES: Choice<Equipment>[] = EQUIPMENT.map((e) => ({
  id: e,
  label: nice(e),
}));
export const POSITION_CHOICES: Choice<Position>[] = POSITIONS.map((p) => ({
  id: p,
  label: positionLabel(p),
}));

/** `list` with `item` added, or taken out if it was there. */
export function toggled<T>(list: readonly T[] | undefined, item: T): T[] {
  return list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];
}

/** Set a joint's strain; null takes the joint off. */
export function setStrain(x: Exercise, joint: Joint, strain: Strain | null): void {
  const { [joint]: _, ...rest } = x.joints ?? {};
  x.joints = strain ? { ...rest, [joint]: strain } : rest;
}

/** Add a blank exercise with a temporary id; returns that id. */
export function addExercise(form: BankForm, now = Date.now()): string {
  const id = `new-${now.toString(36)}`;
  form[id] = {
    id,
    name: 'New exercise',
    measure: 'reps',
    weighted: true,
    load: 'total',
    pattern: null,
    muscles: [],
    notes: '',
    archived: false,
    _new: true,
  };
  return id;
}

/** Muscles not on the exercise yet. */
export const freeMuscles = (x: Exercise): Muscle[] =>
  MUSCLES.filter((m) => !x.muscles.some((q) => q.muscle === m));

/** Add the first free muscle at activation 3. */
export function addMuscle(x: Exercise): void {
  const free = freeMuscles(x)[0];
  if (free) x.muscles.push({ muscle: free, activation: 3 });
}

export function removeMuscle(x: Exercise, i: number): void {
  if (i >= 0 && i < x.muscles.length) x.muscles.splice(i, 1);
}

/** Used in a program or a logged session: then it can only be archived, not deleted. */
export function inUse(data: Pick<Data, 'sessions' | 'programs'>, id: string): boolean {
  return (
    Object.values(data.sessions).some((s) => s.entries.some((e) => e.exercise === id)) ||
    Object.values(data.programs).some((p) => p.slots.some((s) => s.exercise === id))
  );
}

/** Alternatives to show for an exercise in the draft, with names. */
export function alternativeNames(
  form: BankForm,
  id: string,
  limits: Data['limits'] = [],
): { name: string; direction: Direction }[] {
  return alternatives({ exercises: form, limits }, id).map((a) => ({
    name: form[a.id]?.name ?? a.id,
    direction: a.direction,
  }));
}

/**
 * The bank to save: new exercises get an id from their final name. Returns the bank and
 * the new id of each renamed exercise, so the screen can keep showing the same one.
 */
export function finish(form: BankForm): {
  exercises: Record<string, Exercise>;
  renamed: Record<string, string>;
} {
  const exercises: Record<string, Exercise> = {};
  const renamed: Record<string, string> = {};
  for (const x of Object.values(form)) if (!x._new) exercises[x.id] = clone(x);
  for (const x of Object.values(form)) {
    if (!x._new) continue;
    const { _new, ...rest } = clone(x);
    const id = uniqueId(x.name || 'exercise', exercises);
    exercises[id] = { ...rest, id };
    renamed[x.id] = id;
  }
  return { exercises, renamed };
}
