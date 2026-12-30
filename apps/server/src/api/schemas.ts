// What the server and the apps say to each other. Each schema is three things at once: the
// check of what comes in, the type in our code, and its description in openapi.json, which
// the apps' code is made from. After a change: `bun run api`.
//
// Unknown fields are dropped, so a newer app can talk to an older server. Phones can have an
// old app for a while: docs/api-versions.md says what counts as a breaking change, and what
// to do then.

import { z } from '@hono/zod-openapi';
import { EQUIPMENT, JOINTS, MEASURES, MUSCLES, PATTERNS, POSITIONS } from '@trana/core/data';
import type { Joint } from '@trana/core/types';

/* ---------- Building blocks ---------- */

/** Ids are also object keys and end up in the prompt: letters, digits, "-" and "_" only. */
const Id = z
  .string()
  .regex(/^[\p{L}\p{N}_-]{1,80}$/u, 'has to be an id')
  .refine((s) => s !== '__proto__', 'has to be an id')
  // Said here, since the library writes out the pattern's flags as if they were part of it.
  .openapi({ pattern: '^[\\p{L}\\p{N}_-]{1,80}$' });
const whole = (min: number, max: number) => z.int().min(min).max(max);
/** 1, 2 or 3. */
const oneToThree = () =>
  z.union([z.literal(1), z.literal(2), z.literal(3)]).openapi({ type: 'integer', enum: [1, 2, 3] });

const Muscle = z.enum(MUSCLES).openapi('Muscle');
const Equipment = z.enum(EQUIPMENT).openapi('Equipment');
const Position = z.enum(POSITIONS).openapi('Position');
const JointName = z.enum(JOINTS).openapi('Joint');
const Level = oneToThree().openapi('Level', {
  description: '1 beginner, 2 some experience, 3 advanced',
});
const Strain = oneToThree().openapi('Strain', {
  description:
    'What it asks of a joint: 1 a little, 2 real load, 3 heavy or at the end of the range',
});

/* ---------- What a person has ---------- */

const strains = Object.fromEntries(JOINTS.map((j) => [j, Strain.optional()])) as Record<
  Joint,
  z.ZodOptional<typeof Strain>
>;

export const Exercise = z
  .object({
    id: Id,
    name: z.string().min(1).max(80),
    measure: z.enum(MEASURES),
    weighted: z.boolean(),
    load: z.enum(['total', 'per-hand']),
    pattern: z.enum(PATTERNS).nullable(),
    muscles: z.array(z.object({ muscle: Muscle, activation: whole(0, 5) })).max(MUSCLES.length),
    equipment: z.array(Equipment).max(EQUIPMENT.length).optional(),
    joints: z.object(strains).optional(),
    positions: z.array(Position).max(POSITIONS.length).optional(),
    unilateral: z.boolean().optional(),
    level: Level.optional(),
    feels: z.enum(['works', 'hurts']).optional(),
    notes: z
      .string()
      .transform(() => '')
      .openapi({ type: 'string', description: 'Never read: send it empty' }),
    archived: z.boolean(),
  })
  .openapi('Exercise');

export const Limit = z
  .object({
    on: z.union([z.object({ joint: JointName }), z.object({ position: Position })]),
    level: z.enum(['careful', 'avoid']),
    note: z.string().max(200),
    until: z.string().max(10).optional().openapi({ description: 'YYYY-MM-DD' }),
  })
  .openapi('Limit');

const Slot = z
  .object({
    id: Id,
    exercise: Id,
    sets: whole(1, 50),
    reps: z.string().max(60),
    rest: z.string().max(60),
    hint: z.string().max(300),
  })
  .openapi('Slot');

export const Program = z
  .object({
    id: Id,
    name: z.string().max(80),
    order: whole(-10_000, 10_000),
    slots: z.array(Slot).max(40),
    archived: z.boolean(),
  })
  .openapi('Program');

export const Person = z
  .object({
    catalogue: whole(0, 1000).openapi({ description: 'The catalogue version the app has' }),
    exercises: z
      .array(Exercise)
      .max(400)
      .openapi({ description: 'Their own, and the app’s where they’ve changed something' }),
    removed: z
      .array(Id)
      .max(400)
      .openapi({ description: 'The app’s exercises that they’ve deleted' }),
    limits: z.array(Limit).max(40),
  })
  .openapi('Person');

/* ---------- Asking for programs, and for a change to one ---------- */

const Kit = z.union([z.literal('gym'), z.array(Equipment).max(EQUIPMENT.length)]);
const minutes = whole(15, 180).openapi({ description: 'Per workout, warm-up included' });
const words = z.string().max(1000);

const generatedSlot = {
  exercise: Id,
  sets: whole(1, 50),
  from: whole(0, 1000).openapi({ description: 'Reps, seconds or metres' }),
  to: whole(0, 1000),
  rest: whole(0, 900).openapi({ description: 'Seconds; 0 is straight into the next exercise' }),
  why: z.string().max(400),
};
const GeneratedProgram = z
  .object({ name: z.string().max(80), slots: z.array(z.object(generatedSlot)).max(40) })
  .openapi('GeneratedProgram');

const ProgramRequest = z
  .object({
    days: whole(1, 6),
    minutes,
    goal: z.enum(['general', 'muscle', 'strength']),
    purpose: z
      .object({
        activity: z.enum(['running', 'cross-country-skiing']),
        phase: z.enum(['build', 'keep']),
      })
      .optional(),
    split: z.enum(['any', 'full-body', 'upper-lower', 'push-pull-legs']),
    level: Level,
    equipment: Kit,
    focus: z.array(Muscle).max(MUSCLES.length),
    wishes: words,
    again: z
      .object({ comment: words, programs: z.array(GeneratedProgram).max(6) })
      .optional()
      .openapi({ description: 'A suggestion they’ve seen, and what they want different' }),
  })
  .openapi('ProgramRequest');

const ChangeRequest = z
  .object({
    program: Id,
    wish: z.string().min(1).max(1000),
    minutes: minutes.optional(),
    equipment: Kit,
    level: Level,
  })
  .openapi('ChangeRequest');

const question = {
  id: Id.openapi({
    description: 'Made up by the app, once per question: the same id gives the same answer',
  }),
  privacy: whole(0, 1000).openapi({ description: 'The privacy notice that was accepted' }),
  person: Person,
};
export const MakeBody = z.object({ ...question, request: ProgramRequest }).openapi('MakeBody');
export type MakeBody = z.input<typeof MakeBody>;
export const ChangeBody = z
  .object({
    ...question,
    request: ChangeRequest,
    programs: z
      .array(Program)
      .max(30)
      .openapi({ description: 'The ones in use, with the one to change among them' }),
  })
  .refine((b) => b.programs.some((p) => p.id === b.request.program), {
    path: ['request', 'program'],
    message: 'has to be one of the programs',
  })
  .openapi('ChangeBody');
export type ChangeBody = z.input<typeof ChangeBody>;

/* ---------- Answers ---------- */

export const Me = z.object({ email: z.string() }).openapi('Me');

const Generated = z
  .object({
    programs: z.array(GeneratedProgram),
    summary: z.string(),
    missing: z.array(z.string()),
  })
  .openapi('Generated');
const Change = z
  .object({
    ...generatedSlot,
    do: z.enum(['replace', 'add', 'remove', 'move']),
    slot: z.string(),
    after: z.string(),
  })
  .openapi('Change');
const ChangeAnswer = z
  .object({
    changes: z.array(Change),
    name: z.string(),
    summary: z.string(),
    missing: z.array(z.string()),
  })
  .openapi('ChangeAnswer');

export const Reply = z
  .union([
    z.object({ status: z.literal('working') }),
    z.object({
      status: z.literal('done'),
      kind: z.literal('programs'),
      answer: Generated,
      warnings: z.array(z.string()),
    }),
    z.object({
      status: z.literal('done'),
      kind: z.literal('change'),
      answer: ChangeAnswer,
      after: Program,
      warnings: z.array(z.string()),
    }),
    z.object({
      status: z.literal('failed'),
      reason: z.enum(['unusable', 'unavailable']).openapi({
        description:
          'unusable: two answers that didn’t pass the checks. unavailable: no answer; try again later',
      }),
    }),
  ])
  .openapi('Reply');
export type Reply = z.infer<typeof Reply>;

export const Problem = z
  .object({
    error: z.enum([
      'update-needed',
      'login',
      'not-invited',
      'privacy',
      'bad-request',
      'too-many-today',
      'busy-today',
      'not-found',
      'broken',
    ]),
    detail: z
      .string()
      .optional()
      .openapi({ description: 'For developers; the apps have their own texts' }),
  })
  .openapi('Problem');
export type Problem = z.infer<typeof Problem>;
