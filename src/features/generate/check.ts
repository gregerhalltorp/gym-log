// After asking: is the answer one we can use? Errors go back to the LLM for another try;
// warnings say what could be better. The texts are read by the LLM and by people.

import { nice, unitLabel } from '@shared/format';
import { mainMuscles, muscleLoads, plannedWork } from '@shared/muscle-load';
import type { Data, Measure, Muscle } from '@shared/types';
import { area, type Area } from './area';
import type { Offer } from './offer';
import type { Generated, GeneratedProgram, GeneratedSlot, ProgramRequest, Split } from './request';
import { programMinutes, warmupMinutes } from './time';

export interface Report { errors: string[]; warnings: string[] }

/** Lowest and highest that make sense, per set. */
const AMOUNT: Record<Measure, readonly [number, number]> = { reps: [1, 30], time: [5, 180], distance: [5, 200] };
const SETS = [1, 6] as const, REST = [0, 300] as const;
export const LIMITS = { amount: AMOUNT, sets: SETS, rest: REST };
const TOO_LONG = 1.15, TOO_SHORT = 0.75;

/** The muscles every week should cover. */
const MAIN: readonly Muscle[] = ['chest', 'front-delts', 'triceps', 'lats', 'upper-back', 'biceps', 'quads', 'hamstrings', 'glutes', 'abs'];
/** Hard sets a week (see shared/muscle-load.ts). Starting values, to be adjusted from real results. */
const ENOUGH = 4, PLENTY = 8;
/** With less training time a week than this, less is expected of each muscle. */
export const FULL_WEEK_MINUTES = 150;

/** The muscles this week should cover: the main ones, calves when it's about building muscle, and the focus. */
export const wanted = ({ goal, focus }: Pick<ProgramRequest, 'goal' | 'focus'>): Muscle[] =>
  [...new Set<Muscle>([...MAIN, ...(goal === 'muscle' ? ['calves' as const] : []), ...focus])];

/** The least a muscle should get in the week asked for, in hard sets. */
export function least({ days, minutes, goal, focus }: Pick<ProgramRequest, 'days' | 'minutes' | 'goal' | 'focus'>, m: Muscle): number {
  return (goal === 'muscle' || focus.includes(m) ? PLENTY : ENOUGH) * Math.min(1, (days * minutes) / FULL_WEEK_MINUTES);
}

/** The share of a program that must be what the split says; the rest is slack for the odd exercise. */
const MOSTLY = 0.75;
/** One side may get this many times the sets of the other. */
const UNEVEN = 1.5;

/** Our own terms, which shouldn't be in the texts for the person. */
const OUR_WORDS = /hard[ -]sets?|minimum|weekly (set )?targets?|(your|the|muscle|exercise) list\b|you listed/i;

type Bank = Pick<Data, 'exercises'>;
const total = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0);

/** Sets per area; core work fits in any split and is left out. */
function setsByArea(data: Bank, programs: readonly GeneratedProgram[]): Record<Exclude<Area, 'core'>, number> {
  const out = { push: 0, pull: 0, legs: 0 };
  for (const s of programs.flatMap(p => p.slots)) {
    const x = data.exercises[s.exercise], a = x ? area(x) : 'core';
    if (a !== 'core') out[a] += s.sets;
  }
  return out;
}

function slotErrors(where: string, s: GeneratedSlot, data: Bank): string[] {
  const x = data.exercises[s.exercise]!, [lo, hi] = AMOUNT[x.measure], out: string[] = [];
  const whole = (n: number, [min, max]: readonly [number, number]) => Number.isInteger(n) && n >= min && n <= max;
  if (!whole(s.sets, SETS)) out.push(`${where}, ${x.name}: ${s.sets} sets; use ${SETS[0]}–${SETS[1]}.`);
  if (!whole(s.from, [lo, hi]) || !whole(s.to, [lo, hi]) || s.from > s.to) out.push(`${where}, ${x.name}: ${s.from}–${s.to} ${unitLabel(x)}; use ${lo}–${hi}, lowest first.`);
  if (!whole(s.rest, REST)) out.push(`${where}, ${x.name}: ${s.rest} s rest; use ${REST[0]}–${REST[1]}.`);
  return out;
}

/** Whether the programs follow the split asked for. Areas with nothing on offer aren't asked for. */
function splitErrors(split: Split, data: Bank, offered: Offer, programs: readonly GeneratedProgram[]): string[] {
  if (split === 'any') return [];
  const possible = (['push', 'pull', 'legs'] as const).filter(a => offered.exercises.some(o => area(o.exercise) === a));
  const out: string[] = [];
  if (split === 'full-body') {
    for (const p of programs) {
      const sets = setsByArea(data, [p]), without = possible.filter(a => !sets[a]);
      if (without.length) out.push(`${p.name}: a full-body workout, but nothing for ${without.join(' or ')}.`);
    }
    return out;
  }
  const upperLower = split === 'upper-lower', kinds = upperLower ? ['upper', 'lower'] : ['push', 'pull', 'legs'];
  const count: Record<string, number> = {};
  for (const p of programs) {
    const s = setsByArea(data, [p]), all = s.push + s.pull + s.legs;
    const parts: Record<string, number> = upperLower ? { upper: s.push + s.pull, lower: s.legs } : s;
    const kind = kinds.find(k => all && parts[k]! / all >= MOSTLY);
    if (kind) count[kind] = (count[kind] ?? 0) + 1;
    else out.push(`${p.name}: mixes ${upperLower ? 'upper and lower body' : 'push, pull and legs'}; the split asks for one of them per program.`);
  }
  if (out.length) return out;
  // Spread evenly over the kinds that are possible: at most one more of one than of another.
  const wanted = kinds.filter(k => (k === 'upper' ? possible.some(a => a !== 'legs') : k === 'lower' ? possible.includes('legs') : possible.some(a => a === k)));
  const counts = wanted.map(k => count[k] ?? 0);
  if (counts.length && Math.max(...counts) - Math.min(...counts) > 1) out.push(`The week has ${wanted.map(k => `${count[k] ?? 0} ${k}`).join(', ')}; spread them evenly.`);
  return out;
}

export function check(data: Bank, request: ProgramRequest, offered: Offer, answer: Generated): Report {
  const errors: string[] = [], warnings: string[] = [], { programs } = answer;
  const ids = new Map(offered.exercises.map(o => [o.exercise.id, o]));

  if (programs.length !== request.days) errors.push(`${programs.length} programs; asked for ${request.days}.`);
  for (const p of programs) {
    if (!p.slots.length) errors.push(`${p.name}: no exercises.`);
    const seen = new Set<string>();
    for (const s of p.slots) {
      if (!ids.has(s.exercise)) { errors.push(`${p.name}: "${s.exercise}" isn't in the list of exercises.`); continue; }
      if (seen.has(s.exercise)) errors.push(`${p.name}: ${data.exercises[s.exercise]!.name} is there twice.`);
      seen.add(s.exercise);
      errors.push(...slotErrors(p.name, s, data));
    }
  }
  // The rest is only worth working out from programs that hold together.
  if (errors.length) return { errors, warnings };

  errors.push(...splitErrors(request.split, data, offered, programs));
  for (const p of programs) {
    const minutes = programMinutes(data.exercises, p.slots) + warmupMinutes(request.minutes);
    if (minutes > request.minutes * TOO_LONG) errors.push(`${p.name}: about ${minutes} minutes with warm-up; asked for ${request.minutes}.`);
    else if (minutes < request.minutes * TOO_SHORT) warnings.push(`${p.name}: only about ${minutes} minutes of ${request.minutes}, with warm-up.`);
    const half = Math.floor(p.slots.length / 2);
    p.slots.forEach((s, i) => {
      const { careful, late } = ids.get(s.exercise)!;
      if (late && i < half) errors.push(`${p.name}: ${data.exercises[s.exercise]!.name} needs care (${careful}) and is number ${i + 1}; put it after the first ${half}, or use something else.`);
    });
  }

  if ([answer.summary, ...answer.missing].some(t => OUR_WORDS.test(t))) warnings.push('The text to the person mentions hard sets, minimums or the list, which they know nothing about.');

  const loads = muscleLoads(data, plannedWork(data, programs.flatMap(p => p.slots)));
  const score = (m: Muscle) => loads.muscles.find(l => l.muscle === m)?.score ?? 0;
  // Only muscles that something on offer is meant for: the rest is a gap, not a mistake.
  const trainable = (m: Muscle) => offered.exercises.some(o => mainMuscles(o.exercise).includes(m));
  for (const m of wanted(request)) {
    const min = least(request, m);
    if (score(m) < min && trainable(m)) warnings.push(`${nice(m)}${request.focus.includes(m) ? ' (focus)' : ''}: ${score(m).toFixed(1)} hard sets a week; aim for at least ${min.toFixed(1)}.`);
  }
  const { push, pull } = setsByArea(data, programs), possible = (a: Area) => offered.exercises.some(o => area(o.exercise) === a);
  if (total([push, pull]) && possible('push') && possible('pull') && Math.max(push, pull) > UNEVEN * Math.min(push, pull)) warnings.push(`${push} sets of pushing and ${pull} of pulling; closer to even is better.`);
  return { errors, warnings };
}
