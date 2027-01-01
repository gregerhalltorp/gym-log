// After asking: is the answer one we can use? Errors go back to the LLM for another try;
// warnings say what could be better. The texts are read by the LLM and by people.

import { nice, unitLabel } from '@trana/core/format';
import { mainMuscles } from '@trana/core/muscle-load';
import {
  type Area,
  area,
  type Generated,
  type GeneratedProgram,
  type GeneratedSlot,
  isLegWork,
  landings,
  PROFILES,
  type ProgramRequest,
  type Split,
} from '@trana/core/programs';
import type { Data, Exercise, Measure, Muscle } from '@trana/core/types';
import { muscleLoads, plannedWork } from '../workload/load';
import { programMinutes, warmupMinutes } from '../workload/time';
import type { Offer } from './offer';

export interface Report {
  errors: string[];
  warnings: string[];
}

/** Lowest and highest that make sense, per set. */
const AMOUNT: Record<Measure, readonly [number, number]> = {
  reps: [1, 30],
  time: [5, 180],
  distance: [5, 200],
};
const SETS = [1, 6] as const;
const REST = [0, 300] as const;
export const LIMITS = { amount: AMOUNT, sets: SETS, rest: REST };
export const TOO_LONG = 1.1;
const TOO_SHORT = 0.75;

/** The muscles every week should cover. */
export const MAIN: readonly Muscle[] = [
  'chest',
  'front-delts',
  'triceps',
  'lats',
  'upper-back',
  'biceps',
  'quads',
  'hamstrings',
  'glutes',
  'abs',
];
/** Hard sets a week (see workload/load.ts). Starting values, to be adjusted from real results. */
export const ENOUGH = 4;
const LITTLE = 2;
const PLENTY = 8;
/** With less training time a week than this, less is expected of each muscle. */
export const FULL_WEEK_MINUTES = 150;

type Asked = Pick<ProgramRequest, 'days' | 'minutes' | 'goal' | 'focus' | 'purpose'>;

/** The muscles this week should cover: the main ones, what the purpose needs or calves when building muscle, and the focus. */
export const wanted = ({
  goal,
  focus,
  purpose,
}: Pick<Asked, 'goal' | 'focus' | 'purpose'>): Muscle[] => [
  ...new Set<Muscle>([
    ...MAIN,
    ...(purpose ? PROFILES[purpose.activity].more : goal === 'muscle' ? ['calves' as const] : []),
    ...focus,
  ]),
];

/** The least a muscle should get in the week asked for, in hard sets. */
export function least({ days, minutes, goal, focus, purpose }: Asked, m: Muscle): number {
  let sets = goal === 'muscle' || focus.includes(m) ? PLENTY : ENOUGH;
  if (purpose) {
    // The purpose comes first: extra wishes get a normal amount, not as much as what it's for.
    const { more, less } = PROFILES[purpose.activity];
    sets =
      more.includes(m) && purpose.phase === 'build'
        ? PLENTY
        : less.includes(m) && !focus.includes(m)
          ? LITTLE
          : ENOUGH;
  }
  return sets * Math.min(1, (days * minutes) / FULL_WEEK_MINUTES);
}

/** The share of a program that must be what the split says; the rest is slack for the odd exercise. */
const MOSTLY = 0.75;
/** One side may get this many times the sets of the other. */
const UNEVEN = 1.5;

/** Our own terms, which shouldn't be in the texts for the person. */
export const OUR_WORDS =
  /hard[ -]sets?|minimum|leg[ -]set limit|weekly (set )?targets?|(your|the|muscle|exercise) list\b|you listed/i;

type Bank = Pick<Data, 'exercises'>;
const total = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0);

/** Sets per area; core work fits in any split and is left out. */
function setsByArea(
  data: Bank,
  programs: readonly GeneratedProgram[],
): Record<Exclude<Area, 'core'>, number> {
  const out = { push: 0, pull: 0, legs: 0 };
  for (const s of programs.flatMap((p) => p.slots)) {
    const x = data.exercises[s.exercise];
    const a = x ? area(x) : 'core';
    if (a !== 'core') out[a] += s.sets;
  }
  return out;
}

/** Sets, reps or rest that make no sense for the exercise. */
export function slotErrors(where: string, s: GeneratedSlot, x: Exercise): string[] {
  const [lo, hi] = AMOUNT[x.measure];
  const out: string[] = [];
  const whole = (n: number, [min, max]: readonly [number, number]) =>
    Number.isInteger(n) && n >= min && n <= max;
  if (!whole(s.sets, SETS))
    out.push(`${where}, ${x.name}: ${s.sets} sets; use ${SETS[0]}–${SETS[1]}.`);
  if (!whole(s.from, [lo, hi]) || !whole(s.to, [lo, hi]) || s.from > s.to)
    out.push(
      `${where}, ${x.name}: ${s.from}–${s.to} ${unitLabel(x)}; use ${lo}–${hi}, lowest first.`,
    );
  if (!whole(s.rest, REST))
    out.push(`${where}, ${x.name}: ${s.rest} s rest; use ${REST[0]}–${REST[1]}.`);
  return out;
}

/** Whether the programs follow the split asked for. Areas with nothing on offer aren't asked for. */
function splitErrors(
  split: Split,
  data: Bank,
  offered: Offer,
  programs: readonly GeneratedProgram[],
): string[] {
  if (split === 'any') return [];
  const possible = (['push', 'pull', 'legs'] as const).filter((a) =>
    offered.exercises.some((o) => area(o.exercise) === a),
  );
  const out: string[] = [];
  if (split === 'full-body') {
    for (const p of programs) {
      const sets = setsByArea(data, [p]);
      const without = possible.filter((a) => !sets[a]);
      if (without.length)
        out.push(`${p.name}: a full-body workout, but nothing for ${without.join(' or ')}.`);
    }
    return out;
  }
  const upperLower = split === 'upper-lower';
  const kinds = upperLower ? ['upper', 'lower'] : ['push', 'pull', 'legs'];
  const count: Record<string, number> = {};
  for (const p of programs) {
    const s = setsByArea(data, [p]);
    const all = s.push + s.pull + s.legs;
    const parts: Record<string, number> = upperLower
      ? { upper: s.push + s.pull, lower: s.legs }
      : s;
    const kind = kinds.find((k) => all && (parts[k] ?? 0) / all >= MOSTLY);
    if (kind) count[kind] = (count[kind] ?? 0) + 1;
    else
      out.push(
        `${p.name}: mixes ${upperLower ? 'upper and lower body' : 'push, pull and legs'}; the split asks for one of them per program.`,
      );
  }
  if (out.length) return out;
  // Spread evenly over the kinds that are possible: at most one more of one than of another.
  const wanted = kinds.filter((k) =>
    k === 'upper'
      ? possible.some((a) => a !== 'legs')
      : k === 'lower'
        ? possible.includes('legs')
        : possible.some((a) => a === k),
  );
  const counts = wanted.map((k) => count[k] ?? 0);
  if (counts.length && Math.max(...counts) - Math.min(...counts) > 1)
    out.push(
      `The week has ${wanted.map((k) => `${count[k] ?? 0} ${k}`).join(', ')}; spread them evenly.`,
    );
  return out;
}

/** What a purpose asks for: too much for the legs is an error, the rest could be better. */
function checkPurpose(
  data: Bank,
  { purpose }: ProgramRequest,
  offered: Offer,
  programs: readonly GeneratedProgram[],
): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!purpose) return { errors, warnings };
  const { name, needs, phases } = PROFILES[purpose.activity];
  const { legSets, landings: land, reps } = phases[purpose.phase];
  const withExercise = (p: GeneratedProgram) =>
    p.slots.flatMap((s) => {
      const x = data.exercises[s.exercise];
      return x ? [{ s, x }] : [];
    });
  const all = programs.flatMap(withExercise);

  const sets = total(all.filter(({ x }) => isLegWork(x)).map(({ s }) => s.sets));
  if (sets > legSets[1])
    errors.push(
      `${sets} sets for the legs in the week, calves included; at most ${legSets[1]} next to ${name}.`,
    );
  else if (sets < legSets[0])
    warnings.push(
      `Only ${sets} sets for the legs in the week; ${legSets[0]}–${legSets[1]} is better for ${name}.`,
    );
  for (const p of programs) {
    const slots = withExercise(p);
    const n = total(slots.map(({ s, x }) => landings(x, s.sets, s.to)));
    if (n > land[1]) errors.push(`${p.name}: ${n} landings from jumps; at most ${land[1]}.`);
    const first = slots.find(({ x }) => x.pattern !== 'jump');
    if (first && first.x.measure === 'reps' && first.s.to > reps[1])
      warnings.push(
        `${p.name}: the first lift, ${first.x.name}, has ${first.s.from}–${first.s.to} reps; heavy work with ${reps[0]}–${reps[1]} is better for ${name}.`,
      );
  }
  for (const need of needs) {
    if (need.only && need.only !== purpose.phase) continue;
    if (offered.exercises.some((o) => need.fits(o.exercise)) && !all.some(({ x }) => need.fits(x)))
      warnings.push(`The week lacks ${need.what}, which ${name} calls for.`);
  }
  return { errors, warnings };
}

export function check(
  data: Bank,
  request: ProgramRequest,
  offered: Offer,
  answer: Generated,
): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { programs } = answer;
  const ids = new Map(offered.exercises.map((o) => [o.exercise.id, o]));

  if (programs.length !== request.days)
    errors.push(`${programs.length} programs; asked for ${request.days}.`);
  for (const p of programs) {
    if (!p.slots.length) errors.push(`${p.name}: no exercises.`);
    const seen = new Set<string>();
    for (const s of p.slots) {
      const x = ids.get(s.exercise)?.exercise;
      if (!x) {
        errors.push(`${p.name}: "${s.exercise}" isn't in the list of exercises.`);
        continue;
      }
      if (seen.has(s.exercise)) errors.push(`${p.name}: ${x.name} is there twice.`);
      seen.add(s.exercise);
      errors.push(...slotErrors(p.name, s, x));
    }
  }
  // The rest is only worth working out from programs that hold together.
  if (errors.length) return { errors, warnings };

  errors.push(...splitErrors(request.split, data, offered, programs));
  const forPurpose = checkPurpose(data, request, offered, programs);
  errors.push(...forPurpose.errors);
  warnings.push(...forPurpose.warnings);
  for (const p of programs) {
    const minutes = programMinutes(data.exercises, p.slots) + warmupMinutes(request.minutes);
    if (minutes > request.minutes * TOO_LONG)
      errors.push(
        `${p.name}: about ${minutes} minutes with warm-up; asked for ${request.minutes}.`,
      );
    else if (minutes < request.minutes * TOO_SHORT)
      warnings.push(
        `${p.name}: only about ${minutes} minutes of ${request.minutes}, with warm-up.`,
      );
    const half = Math.floor(p.slots.length / 2);
    p.slots.forEach((s, i) => {
      const o = ids.get(s.exercise);
      if (o?.late && i < half)
        errors.push(
          `${p.name}: ${o.exercise.name} needs care (${o.careful}) and is number ${i + 1}; put it after the first ${half}, or use something else.`,
        );
    });
  }

  if ([answer.summary, ...answer.missing].some((t) => OUR_WORDS.test(t)))
    warnings.push(
      'The text to the person mentions hard sets, minimums or the list, which they know nothing about.',
    );

  const loads = muscleLoads(
    data,
    plannedWork(
      data,
      programs.flatMap((p) => p.slots),
    ),
  );
  const score = (m: Muscle) => loads.muscles.find((l) => l.muscle === m)?.score ?? 0;
  // Only muscles that something on offer is meant for: the rest is a gap, not a mistake.
  const trainable = (m: Muscle) =>
    offered.exercises.some((o) => mainMuscles(o.exercise).includes(m));
  for (const m of wanted(request)) {
    const min = least(request, m);
    if (score(m) < min && trainable(m))
      warnings.push(
        `${nice(m)}${request.focus.includes(m) ? ' (focus)' : ''}: ${score(m).toFixed(1)} hard sets a week; aim for at least ${min.toFixed(1)}.`,
      );
  }
  const { push, pull } = setsByArea(data, programs);
  const possible = (a: Area) => offered.exercises.some((o) => area(o.exercise) === a);
  // A purpose can call for more of one than the other.
  if (
    !request.purpose &&
    total([push, pull]) &&
    possible('push') &&
    possible('pull') &&
    Math.max(push, pull) > UNEVEN * Math.min(push, pull)
  )
    warnings.push(`${push} sets of pushing and ${pull} of pulling; closer to even is better.`);
  return { errors, warnings };
}
