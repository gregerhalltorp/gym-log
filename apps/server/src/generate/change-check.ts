// Is a changed program one we can suggest? Only what the change itself brings counts: a
// program that was too long or uneven before isn't sent back for that.

import { programIn } from '@trana/core/data';
import { nice } from '@trana/core/format';
import {
  type Area,
  applyChanges,
  area,
  type ChangeAnswer,
  type ChangeRequest,
} from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import { muscleLoads, plannedWork } from '../workload/load';
import { wholeMinutes } from '../workload/time';
import { ENOUGH, MAIN, OUR_WORDS, type Report, slotErrors, TOO_LONG } from './check';
import type { Offer } from './offer';

const AREA: Record<Area, string> = {
  push: 'pushing',
  pull: 'pulling',
  legs: 'leg work',
  core: 'core work',
};

type Programs = Pick<Data, 'exercises' | 'programs'>;

/** Every program in use, with `changed` in place of its old self. */
export const week = (data: Pick<Data, 'programs'>, changed?: Program): Program[] =>
  Object.values(data.programs)
    .filter((p) => !p.archived || p.id === changed?.id)
    .map((p) => (p.id === changed?.id ? changed : p));

export function checkChange(
  data: Programs,
  request: ChangeRequest,
  offered: Offer,
  answer: ChangeAnswer,
): Report & { after: Program } {
  const before = programIn(data, request.program);
  const made = applyChanges(data, before, answer);
  const after = made.program;
  const errors = [...made.errors];
  const warnings: string[] = [];
  const ids = new Map(offered.exercises.map((o) => [o.exercise.id, o]));
  const old = new Map(before.slots.map((s) => [s.id, s]));
  const name = (id: string) => data.exercises[id]?.name ?? id;

  if (!answer.changes.length && !answer.missing.length)
    errors.push('No changes, and nothing in "missing" about why.');
  if (!after.slots.length) errors.push('Nothing is left of the program.');
  for (const c of answer.changes) {
    if (c.do !== 'add' && c.do !== 'replace') continue;
    const x = data.exercises[c.exercise];
    // The exercise that's already there may stay, also when it wouldn't be offered today.
    const stays = c.do === 'replace' && old.get(c.slot)?.exercise === c.exercise;
    if (x && (stays || ids.has(c.exercise))) errors.push(...slotErrors(after.name, c, x));
    else errors.push(`"${c.exercise}" isn't in the list of exercises.`);
  }
  const twice = (p: Program) =>
    new Set(p.slots.map((s) => s.exercise).filter((e, i, all) => all.indexOf(e) !== i));
  for (const e of twice(after))
    if (!twice(before).has(e)) errors.push(`${name(e)} is in the program twice.`);

  const half = Math.floor(after.slots.length / 2);
  const touched = new Set(answer.changes.filter((c) => c.do === 'move').map((c) => c.slot));
  after.slots.forEach((s, i) => {
    const o = ids.get(s.exercise);
    const isNew = old.get(s.id)?.exercise !== s.exercise || touched.has(s.id);
    if (o?.late && isNew && i < half)
      errors.push(
        `${name(s.exercise)} needs care (${o.careful}) and is number ${i + 1}; put it after the first ${half}, or use something else.`,
      );
  });

  const was = wholeMinutes(data, before);
  const is = wholeMinutes(data, after);
  if (request.minutes && is > request.minutes * TOO_LONG && is >= was)
    errors.push(
      `The program takes about ${is} minutes with warm-up; asked for ${request.minutes}.`,
    );
  else if (request.minutes && is > request.minutes * TOO_LONG)
    errors.push(
      `The program still takes about ${is} minutes with warm-up (${was} before); asked for ${request.minutes}.`,
    );

  const areas = (p: Program) =>
    new Set(
      p.slots.flatMap((s) => {
        const x = data.exercises[s.exercise];
        return x ? [area(x)] : [];
      }),
    );
  const left = areas(after);
  for (const a of areas(before))
    if (!left.has(a)) warnings.push(`The program no longer has any ${AREA[a]}.`);

  const score = (programs: Program[]) => {
    const { muscles } = muscleLoads(
      data,
      plannedWork(
        data,
        programs.flatMap((p) => p.slots),
      ),
    );
    return (m: string) => muscles.find((l) => l.muscle === m)?.score ?? 0;
  };
  const then = score(week(data));
  const now = score(week(data, after));
  for (const m of MAIN)
    if (then(m) >= ENOUGH && now(m) < ENOUGH)
      warnings.push(
        `${nice(m)} gets less work in the week: ${now(m).toFixed(1)} hard sets, ${then(m).toFixed(1)} before.`,
      );
  if (
    [answer.summary, ...answer.missing, ...answer.changes.map((c) => c.why)].some((t) =>
      OUR_WORDS.test(t),
    )
  )
    warnings.push(
      'The text to the person mentions hard sets, minimums or the list, which they know nothing about.',
    );
  return { errors, warnings, after };
}
