// What the server and the apps say to each other. Each schema is three things at once: the
// check of what comes in, the type in our code, and its description in openapi.json, which
// the apps' code is made from. After a change: `bun run api`.
//
// Unknown fields are dropped, so a newer app can talk to an older server. Phones can have an
// old app for a while: docs/api-versions.md says what counts as a breaking change, and what
// to do then.

import { z } from '@hono/zod-openapi';
import { EQUIPMENT, JOINTS, MEASURES, MUSCLES, PATTERNS, POSITIONS } from '@trana/core/data';
import { limitKey } from '@trana/core/limits';
import type { Joint } from '@trana/core/types';

/* ---------- Building blocks ---------- */

/** Ids are also object keys and end up in the prompt: letters, digits, "-" and "_" only. */
export const Id = z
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

const exercise = {
  id: Id,
  name: z.string().min(1).max(200),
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
  step: z
    .number()
    .positive()
    .max(50)
    .optional()
    .openapi({ description: 'How many kg one tap on plus or minus changes the weight' }),
  notes: z.string().max(5000).openapi({ description: 'Never passed on to Claude' }),
  archived: z.boolean(),
};
export const Exercise = z.object(exercise).openapi('Exercise');

export const Limit = z
  .object({
    on: z.union([z.object({ joint: JointName }), z.object({ position: Position })]),
    level: z.enum(['careful', 'avoid']),
    note: z.string().max(200),
    until: z.string().max(10).optional().openapi({ description: 'YYYY-MM-DD' }),
  })
  .openapi('Limit');

/** Not .nullable(): then the description says that a Session can be null, everywhere it's used. */
const orNull = <T extends z.ZodType>(schema: T) => z.union([schema, z.null()]);

/** Programs people have written themselves: room for long texts. */
const Slot = z
  .object({
    id: Id,
    exercise: Id,
    sets: whole(1, 50),
    reps: z.string().max(300),
    rest: z.string().max(300),
    hint: z.string().max(5000),
  })
  .openapi('Slot');
const program = {
  id: Id,
  name: z.string().max(200),
  order: whole(-10_000, 10_000),
  slots: z.array(Slot).max(100),
  archived: z.boolean(),
};
export const Program = z.object(program).openapi('Program');
const time = z.int().min(0).openapi({ format: 'int64', description: 'Milliseconds since 1970' });
const KeptProgram = z
  .object({
    ...program,
    previous: z
      .object({
        name: z.string().max(200),
        slots: z.array(Slot).max(100),
        wish: z.string().max(1000),
        at: time,
      })
      .optional()
      .openapi({ description: 'How it was before the last change that was asked for' }),
  })
  .openapi('KeptProgram');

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

/** The rest is read from the account: exercises, limits, programs, and the yes to the notice. */
const question = {
  id: Id.openapi({
    description: 'Made up by the app, once per question: the same id gives the same answer',
  }),
  catalogue: whole(0, 1000).optional().openapi({
    description: 'The catalogue version the app has, so nothing it doesn’t know is suggested',
  }),
};
export const MakeBody = z.object({ ...question, request: ProgramRequest }).openapi('MakeBody');
export type MakeBody = z.input<typeof MakeBody>;
export const ChangeBody = z.object({ ...question, request: ChangeRequest }).openapi('ChangeBody');
export type ChangeBody = z.input<typeof ChangeBody>;

/* ---------- Answers ---------- */

export const Me = z.object({ email: z.string() }).openapi('Me');
export const Deleted = z.object({ deleted: z.boolean() }).openapi('Deleted');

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

/** For the muscle map. */
export const Worked = z
  .object({
    scale: z
      .array(z.number())
      .openapi({ description: 'Hard sets where each step begins: step 1 first' }),
    muscles: z
      .array(
        z.object({
          muscle: z.enum(MUSCLES),
          sets: z.number().openapi({ description: 'Hard sets' }),
          step: whole(0, 5).openapi({ description: '0 for not worked, 5 for the most' }),
          main: z.boolean().openapi({ description: 'Worth naming' }),
          from: z
            .array(z.object({ name: z.string(), sets: z.number() }))
            .openapi({ description: 'The exercises behind it, biggest first' }),
        }),
      )
      .openapi({ description: 'Those that are worked, most first' }),
    unknown: z
      .array(z.string())
      .openapi({ description: 'Exercises with no muscles set: not counted' }),
  })
  .openapi('Worked');
const Minutes = z.int().openapi({ description: 'About how long it takes, with warm-up' });

export const Reply = z
  .union([
    z.object({ status: z.literal('working') }),
    z.object({
      status: z.literal('done'),
      kind: z.literal('programs'),
      answer: Generated,
      minutes: z.array(Minutes).openapi({ description: 'For each program' }),
      worked: Worked.openapi({ description: 'By the whole week' }),
      warnings: z.array(z.string()),
    }),
    z.object({
      status: z.literal('done'),
      kind: z.literal('change'),
      answer: ChangeAnswer,
      after: Program,
      minutes: z.object({ before: Minutes, after: Minutes }),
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

/* ---------- Made from what's saved ---------- */

export const Summary = z
  .object({
    exercises: z.int().openapi({ description: 'With something logged' }),
    sets: z.int(),
    skipped: z.int().openapi({ description: 'Exercises' }),
    kg: z.number().openapi({
      description: 'Weight × reps, twice for weights in each hand; nothing for time and distance',
    }),
    worked: Worked,
  })
  .openapi('Summary');
const PlannedSlot = Slot.pick({ exercise: true, sets: true, reps: true, rest: true });
export const OverviewBody = z
  .object({
    slots: z.array(PlannedSlot).max(100),
    before: z
      .array(PlannedSlot)
      .max(100)
      .optional()
      .openapi({ description: 'How it was, to compare with' }),
  })
  .openapi('OverviewBody');
export const Overview = z
  .object({
    minutes: Minutes,
    worked: Worked,
    before: z
      .object({
        minutes: Minutes,
        muscles: z.array(z.object({ muscle: Muscle, sets: z.number() })),
      })
      .nullable(),
  })
  .openapi('Overview');

/* ---------- Your programs ---------- */

const wish = z.string().max(1000);
const OwnProgram = z
  .object({
    ...program,
    version: whole(1, Number.MAX_SAFE_INTEGER).openapi({
      format: 'int64',
      description: 'Sent along when it’s saved, so nobody else’s change is lost',
    }),
    logged: z.boolean().openapi({
      description: 'There are workouts of it: it can be archived but not deleted',
    }),
    previous: z
      .object({ wish, at: time })
      .nullable()
      .openapi({ description: 'The last change that was asked for; it can be gone back from' }),
  })
  .openapi('OwnProgram');
export const Programs = z
  .object({ programs: z.array(OwnProgram).openapi({ description: 'In order, archived ones too' }) })
  .openapi('Programs');

const edited = {
  name: z.string().max(200).openapi({ description: 'Without one it’s called New program' }),
  slots: z
    .array(
      z.object({ ...Slot.shape, id: Id.nullable().openapi({ description: 'null for a new one' }) }),
    )
    .max(100),
};
export const NewPrograms = z
  .object({
    programs: z
      .array(z.object({ ...edited, order: program.order.optional() }))
      .min(1)
      .max(10)
      .openapi({ description: '`order`: where it was, when deleting is undone; otherwise last' }),
    archiveOthers: z.boolean().default(false),
  })
  .openapi('NewPrograms');
export const EditedProgram = z
  .object({
    ...edited,
    version: OwnProgram.shape.version.openapi({ description: 'The one that was changed' }),
    wish: wish
      .optional()
      .openapi({ description: 'It was asked for, with this: remember how the program was' }),
  })
  .openapi('EditedProgram');
export const ProgramIds = z.object({ programs: z.array(Id) }).openapi('ProgramIds');

const DoneSet = z.object({ w: z.number().nullable(), r: z.number().nullable() });
const howCounted = {
  measure: z.enum(MEASURES).openapi({ description: 'What `r` is' }),
  load: z.enum(['total', 'per-hand']).openapi({ description: 'What `w` is' }),
};
export const History = z
  .object({
    programs: z
      .array(z.object({ id: Id, name: z.string() }))
      .openapi({ description: 'Everything to choose from, archived programs too' }),
    sessions: z.array(
      z
        .object({
          id: z.uuid(),
          date: z.iso.date(),
          program: Id,
          programName: z.string(),
          n: z.int().openapi({ description: '2 if it’s the second of that program that day' }),
          started: z.int().openapi({
            description:
              'Moments in time, in ms. In a whole minute: made up, as it wasn’t kept then',
          }),
          finished: z.int().nullable(),
          entries: z.array(
            z.object({
              exercise: Id,
              name: z.string(),
              note: z.string(),
              skipped: z.boolean(),
              ...howCounted,
              sets: z.array(DoneSet).openapi({ description: 'Only those that were done' }),
            }),
          ),
        })
        .openapi('PastSession'),
    ),
    more: z.boolean().openapi({ description: 'There are older ones: ask again with `before`' }),
  })
  .openapi('History');
export const Progress = z
  .object({
    ...howCounted,
    weighted: z.boolean().openapi({ description: '`value` is the weight; otherwise the amount' }),
    points: z.array(
      z.object({
        session: z.uuid(),
        date: z.iso.date(),
        value: z.number().openapi({ description: 'The best set' }),
        sets: z
          .array(z.array(DoneSet))
          .openapi({ description: 'One list for each time it was in the workout' }),
      }),
    ),
  })
  .openapi('Progress');

const Warning = z
  .object({
    level: z.enum(['careful', 'avoid']),
    why: z.enum(['hurts', 'limits', 'unknown']).openapi({
      description:
        'They’ve marked it as hurting; it’s about their limits; or the exercise doesn’t say enough to know',
    }),
    limits: z.array(Limit.pick({ on: true, note: true })).optional(),
    moderate: z
      .boolean()
      .optional()
      .openapi({ description: 'Only some strain on a joint to avoid: something to try out' }),
  })
  .openapi('Warning');
export const Workouts = z
  .object({
    programs: z
      .array(
        z
          .object({
            id: Id,
            name: z.string(),
            lastDate: orNull(z.iso.date()).openapi({
              description: 'When it was last done; a workout that’s going on doesn’t count',
            }),
            slots: z.array(
              Slot.extend({
                start: Id.openapi({ description: 'Which exercise to begin with: last time’s' }),
                options: z
                  .array(
                    z.object({
                      exercise: Id,
                      than: z.enum(['similar', 'softer', 'harder']).openapi({
                        description: 'Compared with the planned one',
                      }),
                    }),
                  )
                  .openapi({ description: 'What it can be swapped to, closest first' }),
              }).openapi('PreparedSlot'),
            ),
          })
          .openapi('PreparedProgram'),
      )
      .openapi({ description: 'Those in use, in the person’s own order' }),
    next: z.array(Id).openapi({ description: 'The programs in the order they’re up next' }),
    exercises: z
      .record(
        Id,
        z
          .object({
            name: z.string(),
            ...howCounted,
            weighted: z.boolean(),
            step: z
              .number()
              .openapi({ description: 'How many kg one tap on plus or minus changes the weight' }),
            warning: orNull(Warning),
            last: z
              .array(
                z.object({
                  session: z.uuid(),
                  date: z.iso.date(),
                  note: z.string(),
                  sets: z.array(DoneSet),
                }),
              )
              .max(2)
              .openapi({
                description:
                  'The two latest times, newest first: the second is for when the first is the workout on screen',
              }),
          })
          .openapi('PreparedExercise'),
      )
      .openapi({ description: 'Everything in the programs, and everything that’s been logged' }),
  })
  .openapi('Workouts');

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
      'changed',
      'broken',
    ]),
    detail: z
      .string()
      .optional()
      .openapi({ description: 'For developers; the apps have their own texts' }),
  })
  .openapi('Problem');
export type Problem = z.infer<typeof Problem>;

/* ---------- What's kept with the account (docs/account.md) ---------- */

const text = (max: number) => z.string().max(max);
const measured = z.number().min(0).max(1_000_000).nullable();
const Entry = z
  .object({
    slot: Id.nullable().openapi({ description: 'null for an exercise that isn’t in the program' }),
    exercise: Id,
    name: text(200).openapi({ description: 'What it was called on the day' }),
    sets: z
      .array(
        z
          .object({
            w: measured.openapi({ description: 'Weight in kg' }),
            r: measured.openapi({ description: 'Reps, seconds or metres' }),
          })
          .openapi('LoggedSet'),
      )
      .max(100),
    note: text(5000),
    skipped: z.boolean(),
  })
  .openapi('Entry');
const Session = z
  .object({
    id: z.uuid(),
    date: z.iso.date().openapi({ description: 'The day where the person was' }),
    started: time,
    finished: time.optional(),
    updated: time.openapi({ description: 'When it was last changed on the phone' }),
    program: Id,
    programName: text(200),
    entries: z.array(Entry).max(100),
  })
  .openapi('Session');
const Settings = z
  .object({
    privacy: z.object({ version: whole(0, 1000), at: time }).optional(),
    notLimits: z.array(Position).max(POSITIONS.length).optional(),
  })
  .openapi('Settings');

/** The id and the contents of each kind. A workout's id is random, so two are never mixed up. */
const kept = {
  session: { id: z.uuid(), data: orNull(Session) },
  program: { id: Id, data: orNull(KeptProgram) },
  exercise: { id: Id, data: orNull(Exercise) },
  limit: {
    id: z.string().regex(/^(joint|position):[a-z-]{1,40}$/),
    data: orNull(Limit),
  },
  settings: { id: z.literal('settings'), data: Settings },
};
const version = z.int().min(0);
const base = version.openapi({ description: 'The version it was changed from; 0 if it’s new' });

/** Is what's inside about the same thing as the id says? */
const sameId = (c: { kind: string; id: string; data: unknown }): boolean => {
  if (c.data === null || c.kind === 'settings') return true;
  if (c.kind === 'limit') return limitKey((c.data as z.infer<typeof Limit>).on) === c.id;
  return (c.data as { id: string }).id === c.id;
};
const RecordChange = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('session'), ...kept.session, base }),
    z.object({ kind: z.literal('program'), ...kept.program, base }),
    z.object({ kind: z.literal('exercise'), ...kept.exercise, base }),
    z.object({ kind: z.literal('limit'), ...kept.limit, base }),
    z.object({ kind: z.literal('settings'), ...kept.settings, base }),
  ])
  .refine(sameId, { path: ['id'], message: 'has to be the same as inside' })
  .openapi('RecordChange', { description: 'data: null deletes it' });
export type RecordChange = z.infer<typeof RecordChange>;

export const StoredRecord = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('session'), ...kept.session, version }),
    z.object({ kind: z.literal('program'), ...kept.program, version }),
    z.object({ kind: z.literal('exercise'), ...kept.exercise, version }),
    z.object({ kind: z.literal('limit'), ...kept.limit, version }),
    z.object({ kind: z.literal('settings'), ...kept.settings, version }),
  ])
  .openapi('Record', { description: 'data: null means that it’s been deleted' });
export type StoredRecord = z.infer<typeof StoredRecord>;

/** How many records can be sent, and fetched, at a time. */
export const MOST_CHANGES = 100;
export const PAGE = 200;

export const SaveBody = z
  .object({
    privacy: whole(0, 1000).openapi({ description: 'The privacy notice that was accepted' }),
    changes: z.array(RecordChange).min(1).max(MOST_CHANGES),
  })
  .openapi('SaveBody');
export type SaveBody = z.input<typeof SaveBody>;

export const Saved = z
  .object({
    results: z
      .array(
        z
          .object({
            saved: z.boolean(),
            version: version.openapi({ description: 'The record’s version now' }),
            newer: StoredRecord.optional().openapi({
              description: 'When it wasn’t saved: what’s there instead, changed by someone else',
            }),
          })
          .openapi('SavedResult'),
      )
      .openapi({ description: 'One for each change, in the same order' }),
  })
  .openapi('Saved');
export type Saved = z.infer<typeof Saved>;

export const Records = z
  .object({
    records: z.array(StoredRecord),
    version: version.openapi({ description: 'Ask for what’s new since this one next time' }),
    more: z.boolean().openapi({ description: 'There’s more: ask again at once' }),
    fresh: z.boolean().openapi({
      description:
        'The server has started over, so this is from the beginning: drop what was there before',
    }),
  })
  .openapi('Records');
export type Records = z.infer<typeof Records>;
