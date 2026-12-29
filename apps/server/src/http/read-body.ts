// Is what came in a request in our form? Everything from outside passes here before it's
// used: right types, known values, and sizes that keep one request from costing a fortune.

import { EQUIPMENT, JOINTS, MEASURES, MUSCLES, PATTERNS, POSITIONS } from '@trana/core/data';
import type {
  ChangeBody,
  GeneratedProgram,
  GeneratedSlot,
  MakeBody,
  Person,
} from '@trana/core/programs';
import type { Exercise, Limit, Program, Slot } from '@trana/core/types';

/** Something wrong with the request; the message says where. */
export class BadBody extends Error {}

/** The request's body as JSON, not yet checked. */
export async function bodyOf(req: { text: () => Promise<string> }): Promise<unknown> {
  const raw = await req.text();
  try {
    return JSON.parse(raw);
  } catch {
    throw new BadBody('not JSON');
  }
}

type Reader<T> = (v: unknown, at: string) => T;
const wrong = (at: string, wanted: string): never => {
  throw new BadBody(`${at}: ${wanted}`);
};

const text =
  (max: number, min = 0): Reader<string> =>
  (v, at) =>
    typeof v === 'string' && v.length >= min && v.length <= max
      ? v
      : wrong(at, `text of ${min}–${max} characters`);
const whole =
  (min: number, max: number): Reader<number> =>
  (v, at) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max
      ? (v as number)
      : wrong(at, `a whole number from ${min} to ${max}`);
const yes: Reader<boolean> = (v, at) => (typeof v === 'boolean' ? v : wrong(at, 'true or false'));
const oneOf =
  <T extends string | number>(values: readonly T[]): Reader<T> =>
  (v, at) =>
    values.includes(v as T) ? (v as T) : wrong(at, `one of ${values.join(', ')}`);
const list =
  <T>(item: Reader<T>, max: number): Reader<T[]> =>
  (v, at) =>
    Array.isArray(v) && v.length <= max
      ? v.map((x, i) => item(x, `${at}[${i}]`))
      : wrong(at, `a list of at most ${max}`);
const maybe =
  <T>(r: Reader<T>): Reader<T | undefined> =>
  (v, at) =>
    v === undefined ? undefined : r(v, at);
/** Exactly these fields: unknown ones are dropped, not passed on. */
const object =
  <T extends object>(fields: { [K in keyof T]-?: Reader<T[K]> }): Reader<T> =>
  (v, at) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return wrong(at, 'an object');
    const out: Record<string, unknown> = {};
    for (const [k, r] of Object.entries(fields) as [string, Reader<unknown>][]) {
      const value = r((v as Record<string, unknown>)[k], `${at}.${k}`);
      if (value !== undefined) out[k] = value;
    }
    return out as T;
  };

/** Ids are also object keys and end up in the prompt: letters, digits, "-" and "_" only. */
const id: Reader<string> = (v, at) =>
  typeof v === 'string' && /^[\p{L}\p{N}_-]{1,80}$/u.test(v) && v !== '__proto__'
    ? v
    : wrong(at, 'an id');
const level = oneOf([1, 2, 3] as const);

const strain: Reader<NonNullable<Exercise['joints']>> = (v, at) => {
  if (typeof v !== 'object' || v === null) return wrong(at, 'an object');
  return Object.fromEntries(
    Object.entries(v).map(([j, n]) => [oneOf(JOINTS)(j, at), level(n, `${at}.${j}`)]),
  );
};
const exercise = object<Exercise>({
  id,
  name: text(80, 1),
  measure: oneOf(MEASURES),
  weighted: yes,
  load: oneOf(['total', 'per-hand'] as const),
  pattern: (v, at) => (v === null ? null : oneOf(PATTERNS)(v, at)),
  muscles: list(object({ muscle: oneOf(MUSCLES), activation: whole(0, 5) }), MUSCLES.length),
  equipment: maybe(list(oneOf(EQUIPMENT), EQUIPMENT.length)),
  joints: maybe(strain),
  positions: maybe(list(oneOf(POSITIONS), POSITIONS.length)),
  unilateral: maybe(yes),
  level: maybe(level),
  feels: maybe(oneOf(['works', 'hurts'] as const)),
  notes: () => '',
  archived: yes,
});
const on: Reader<Limit['on']> = (v, at) =>
  typeof v === 'object' && v !== null && 'joint' in v
    ? object<{ joint: (typeof JOINTS)[number] }>({ joint: oneOf(JOINTS) })(v, at)
    : object<{ position: (typeof POSITIONS)[number] }>({ position: oneOf(POSITIONS) })(v, at);
const limit = object<Limit>({
  on,
  level: oneOf(['careful', 'avoid'] as const),
  note: text(200),
  until: maybe(text(10)),
});
const person = object<Person>({
  catalogue: whole(0, 1000),
  exercises: list(exercise, 400),
  removed: list(id, 400),
  limits: list(limit, 40),
});

const equipment: Reader<MakeBody['request']['equipment']> = (v, at) =>
  v === 'gym' ? v : list(oneOf(EQUIPMENT), EQUIPMENT.length)(v, at);
const WORDS = 1000;
const minutes = whole(15, 180);

const suggested = object<GeneratedProgram>({
  name: text(80),
  slots: list(
    object<GeneratedSlot>({
      exercise: id,
      sets: whole(1, 50),
      from: whole(0, 1000),
      to: whole(0, 1000),
      rest: whole(0, 900),
      why: text(400),
    }),
    40,
  ),
});

export const readMake: Reader<MakeBody> = object<MakeBody>({
  id,
  privacy: whole(0, 1000),
  person,
  request: object<MakeBody['request']>({
    days: whole(1, 6),
    minutes,
    goal: oneOf(['general', 'muscle', 'strength'] as const),
    purpose: maybe(
      object({
        activity: oneOf(['running', 'cross-country-skiing'] as const),
        phase: oneOf(['build', 'keep'] as const),
      }),
    ),
    split: oneOf(['any', 'full-body', 'upper-lower', 'push-pull-legs'] as const),
    level,
    equipment,
    focus: list(oneOf(MUSCLES), MUSCLES.length),
    wishes: text(WORDS),
    again: maybe(
      object<NonNullable<MakeBody['request']['again']>>({
        comment: text(WORDS),
        programs: list(suggested, 6),
      }),
    ),
  }),
});

const slot = object<Slot>({
  id,
  exercise: id,
  sets: whole(1, 50),
  reps: text(60),
  rest: text(60),
  hint: text(300),
});
const program = object<Program>({
  id,
  name: text(80),
  order: whole(-10_000, 10_000),
  slots: list(slot, 40),
  archived: yes,
  previous: () => undefined,
});
const change = object<ChangeBody>({
  id,
  privacy: whole(0, 1000),
  person,
  programs: list(program, 30),
  request: object<ChangeBody['request']>({
    program: id,
    wish: text(WORDS, 1),
    minutes: maybe(minutes),
    equipment,
    level,
  }),
});
export const readChange: Reader<ChangeBody> = (v, at) => {
  const body = change(v, at);
  return body.programs.some((p) => p.id === body.request.program)
    ? body
    : wrong(`${at}.request.program`, 'one of the programs');
};
