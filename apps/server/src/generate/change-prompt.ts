// What the LLM is told when it changes a program, and the form it answers in.

import { programIn } from '@trana/core/data';
import { nice } from '@trana/core/format';
import { verdict, verdictText } from '@trana/core/limits';
import type { ChangeAnswer, ChangeRequest } from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import { muscleLoads, plannedWork } from '../workload/load';
import { wholeMinutes } from '../workload/time';
import { week } from './change-check';
import type { Offer } from './offer';
import { AMOUNTS, exerciseLine, form, isRecord, TIME, WORDS } from './prompt';

export const CHANGE_SYSTEM = `You are an experienced strength coach. Someone has a gym program and wants something changed in it. You answer with a list of changes to that one program. Your answer is read by a program, so give it in the form asked for and nothing else.

What has to be right, or the answer is sent back:
- Change as little as needed to give the person what they ask for. Everything you don't mention stays exactly as it is, so don't list things that stay the same.
- Only the program marked as theirs to change. The other programs show what the rest of the week looks like: keep the week balanced, and don't repeat work that's already done there.
- Only exercises from the list, by their id. It's already adapted to the person's equipment, level and injuries. An exercise that's in the program but not in the list can stay, unless the wish is about it or it's marked as not suitable.
- No exercise twice in the program.
- ${AMOUNTS}
- Exercises marked "late" need care because of an injury: put them in the second half of the program, never in the first, or use something else.
- The time, if one is given. ${TIME}

What makes it good:
- The program keeps its character. If it has work for the legs, pushing, pulling and the core, it still has some of each afterwards, unless the person asks to drop one. That the other days have it too is no reason to take it all away.
- To make it shorter, save a little in several places before you remove anything: a set less on the smaller exercises, shorter rests, and two exercises that don't tire each other done as a pair. Then remove one of two that do the same job. The first, big lift goes last of all.

The changes, carried out in order:
- "replace": another exercise in a slot, or the same exercise with other sets, reps or rest. Give the slot, and the exercise, sets, from, to and rest as they should be afterwards.
- "add": a new exercise. Give "after", the slot it comes after, or "" to put it first.
- "remove": take a slot away.
- "move": put a slot after another one ("after"), or first with "".
Fill in "" or 0 for what a change doesn't use. "why" is one short, plain sentence to the person about that change.

Resting 0 seconds means going straight into the next exercise. If you split up such a pair, give the one that's left a rest.
"name" is a new name of at most 25 characters if the old one no longer fits, otherwise "". "summary" is one or two sentences to the person about what you did; don't say how long the program takes, the app shows that. "missing" lists what they asked for that you couldn't do, and why; otherwise leave it empty. ${WORDS}

If the wish has nothing to do with their training, make no changes and say so in "missing".`;

/** People write as much as they like in their programs. Claude gets the beginning of it. */
const start = (text: string, most: number): string =>
  text.length > most ? `${text.slice(0, most)}…` : text;

function programLines(data: Pick<Data, 'exercises' | 'limits'>, p: Program, own: boolean): string {
  return p.slots
    .map((s) => {
      const x = data.exercises[s.exercise];
      const unsuited = x ? verdict(x, data.limits) : null;
      return [
        ...(own ? [s.id] : []),
        s.exercise,
        `${s.sets} × ${start(s.reps, 60)}`,
        `rest: ${start(s.rest, 60) || 'none'}`,
        ...(own && s.hint ? [`note: ${start(s.hint, 300)}`] : []),
        ...(own && unsuited?.level === 'avoid'
          ? [`not suitable, ${verdictText(unsuited).toLowerCase()}`]
          : []),
      ].join(' | ');
    })
    .join('\n');
}

export function changeMessage(
  data: Pick<Data, 'exercises' | 'limits' | 'programs'>,
  request: ChangeRequest,
  { exercises }: Offer,
): string {
  const own = programIn(data, request.program);
  const all = week(data);
  const others = all.filter((p) => p.id !== own.id);
  const { muscles } = muscleLoads(
    data,
    plannedWork(
      data,
      all.flatMap((p) => p.slots),
    ),
  );
  return `<program_to_change name="${start(own.name, 80)}" minutes="about ${wholeMinutes(data, own)} with warm-up">
slot | exercise | sets × amount | rest
${programLines(data, own, true)}
</program_to_change>

<rest_of_the_week>
${others.map((p) => `${start(p.name, 80)}:\n${programLines(data, p, false)}`).join('\n\n') || '(no other programs)'}
</rest_of_the_week>

Work per muscle in the whole week now, in hard sets (sets × score ÷ 5): ${muscles.map((m) => `${nice(m.muscle)} ${m.score.toFixed(1)}`).join(', ') || 'none'}
${request.minutes ? `Time the program may take: ${request.minutes} minutes with warm-up` : 'Time: no limit given; keep it about as long as it is, unless the wish says otherwise'}
Equipment: ${request.equipment === 'gym' ? 'a full gym' : request.equipment.map(nice).join(', ') || 'none'}

<wish>
${request.wish.trim()}
</wish>

<exercises>
id | movement | level 1–3 | counted in | muscles with scores 1–5 | needs | care
${exercises.map(exerciseLine).join('\n')}
</exercises>`;
}

/** The answer's form, as a JSON Schema. */
export function changeSchema(program: Program, offered: Offer): object {
  const { object, list, text, whole, oneOf } = form;
  const slots = program.slots.map((s) => s.id);
  // Exercises already in the program can keep their place with other sets or reps.
  const exercises = [
    ...new Set([
      ...offered.exercises.map((o) => o.exercise.id),
      ...program.slots.map((s) => s.exercise),
    ]),
  ];
  return object({
    changes: list(
      object({
        do: oneOf(['replace', 'add', 'remove', 'move']),
        slot: oneOf(['', ...slots]),
        after: oneOf(['', ...slots]),
        exercise: oneOf(['', ...exercises]),
        sets: whole,
        from: whole,
        to: whole,
        rest: whole,
        why: text,
      }),
    ),
    name: text,
    summary: text,
    missing: list(text),
  });
}

/** The answer if it has the right form, otherwise null. */
export function readChanges(raw: unknown): ChangeAnswer | null {
  const text = (v: unknown) => typeof v === 'string';
  const num = (v: unknown) => typeof v === 'number';
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.changes) ||
    !text(raw.name) ||
    !text(raw.summary) ||
    !Array.isArray(raw.missing) ||
    !raw.missing.every(text)
  )
    return null;
  const good = raw.changes.every(
    (c) =>
      isRecord(c) &&
      ['replace', 'add', 'remove', 'move'].includes(c.do as string) &&
      [c.slot, c.after, c.exercise, c.why].every(text) &&
      [c.sets, c.from, c.to, c.rest].every(num),
  );
  return good ? (raw as unknown as ChangeAnswer) : null;
}
