// Is a changed program one we can suggest? Only what the change itself brings counts: a
// program that was too long or uneven before isn't sent back for that.

import { nice } from '@shared/format';
import { muscleLoads, plannedWork } from '@shared/muscle-load';
import type { Data, Program } from '@shared/types';
import { area, type Area } from './area';
import { applyChanges, readProgram, type ChangeAnswer } from './change-apply';
import { ENOUGH, MAIN, OUR_WORDS, slotErrors, TOO_LONG, type Report } from './check';
import type { Offer } from './offer';
import type { ProgramRequest } from './request';
import { programMinutes, WARMUP } from './time';

export interface ChangeRequest extends Pick<ProgramRequest, 'equipment' | 'level'> {
  /** The one program that may change. The others in use are the rest of the week. */
  program: string;
  /** What to change, in the person's own words. */
  wish: string;
  /** Minutes the workout may take, warm-up included. Leave out if it doesn't matter. */
  minutes?: number;
}

const AREA: Record<Area, string> = { push: 'pushing', pull: 'pulling', legs: 'leg work', core: 'core work' };

type Programs = Pick<Data, 'exercises' | 'programs'>;

export const wholeMinutes = (data: Pick<Data, 'exercises'>, p: Program): number => programMinutes(data.exercises, readProgram(p).slots) + WARMUP;
/** Every program in use, with `changed` in place of its old self. */
export const week = (data: Pick<Data, 'programs'>, changed?: Program): Program[] =>
  Object.values(data.programs).filter(p => !p.archived || p.id === changed?.id).map(p => (p.id === changed?.id ? changed : p));

export function checkChange(data: Programs, request: ChangeRequest, offered: Offer, answer: ChangeAnswer): Report & { after: Program } {
  const before = data.programs[request.program]!, made = applyChanges(data, before, answer), after = made.program;
  const errors = [...made.errors], warnings: string[] = [], ids = new Map(offered.exercises.map(o => [o.exercise.id, o]));
  const old = new Map(before.slots.map(s => [s.id, s])), name = (id: string) => data.exercises[id]?.name ?? id;

  if (!answer.changes.length && !answer.missing.length) errors.push('No changes, and nothing in "missing" about why.');
  if (!after.slots.length) errors.push('Nothing is left of the program.');
  for (const c of answer.changes) {
    if (c.do !== 'add' && c.do !== 'replace') continue;
    // The exercise that's already there may stay, also when it wouldn't be offered today.
    const stays = c.do === 'replace' && old.get(c.slot)?.exercise === c.exercise && data.exercises[c.exercise];
    if (stays || ids.has(c.exercise)) errors.push(...slotErrors(after.name, c, data));
    else errors.push(`"${c.exercise}" isn't in the list of exercises.`);
  }
  const twice = (p: Program) => new Set(p.slots.map(s => s.exercise).filter((e, i, all) => all.indexOf(e) !== i));
  for (const e of twice(after)) if (!twice(before).has(e)) errors.push(`${name(e)} is in the program twice.`);

  const half = Math.floor(after.slots.length / 2), touched = new Set(answer.changes.filter(c => c.do === 'move').map(c => c.slot));
  after.slots.forEach((s, i) => {
    const o = ids.get(s.exercise), isNew = old.get(s.id)?.exercise !== s.exercise || touched.has(s.id);
    if (o?.late && isNew && i < half) errors.push(`${name(s.exercise)} needs care (${o.careful}) and is number ${i + 1}; put it after the first ${half}, or use something else.`);
  });

  const was = wholeMinutes(data, before), is = wholeMinutes(data, after);
  if (request.minutes && is > request.minutes * TOO_LONG && is >= was) errors.push(`The program takes about ${is} minutes with warm-up; asked for ${request.minutes}.`);
  else if (request.minutes && is > request.minutes * TOO_LONG) errors.push(`The program still takes about ${is} minutes with warm-up (${was} before); asked for ${request.minutes}.`);

  const areas = (p: Program) => new Set(p.slots.flatMap(s => (data.exercises[s.exercise] ? [area(data.exercises[s.exercise]!)] : []))), left = areas(after);
  for (const a of areas(before)) if (!left.has(a)) warnings.push(`The program no longer has any ${AREA[a]}.`);

  const score = (programs: Program[]) => { const { muscles } = muscleLoads(data, plannedWork(data, programs.flatMap(p => p.slots))); return (m: string) => muscles.find(l => l.muscle === m)?.score ?? 0; };
  const then = score(week(data)), now = score(week(data, after));
  for (const m of MAIN) if (then(m) >= ENOUGH && now(m) < ENOUGH) warnings.push(`${nice(m)} gets less work in the week: ${now(m).toFixed(1)} hard sets, ${then(m).toFixed(1)} before.`);
  if ([answer.summary, ...answer.missing, ...answer.changes.map(c => c.why)].some(t => OUR_WORDS.test(t))) warnings.push('The text to the person mentions hard sets, minimums or the list, which they know nothing about.');
  return { errors, warnings, after };
}

