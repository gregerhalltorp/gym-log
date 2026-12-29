// From a suggestion to programs of your own, and changes to them. Pure.

import { clone } from '@trana/core/data';
import { type Generated, toPrograms } from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import type { ChangeQuestion, SuggestedChange } from './asking';

/** Adds the programs. The old ones are put away (archived) unless they're kept; history isn't touched. */
export function useSuggestion(d: Data, answer: Generated, keepOld: boolean): void {
  // An exercise may have been deleted since the suggestion was made.
  const programs = toPrograms(d, {
    ...answer,
    programs: answer.programs.map((p) => ({
      ...p,
      slots: p.slots.filter((s) => d.exercises[s.exercise]),
    })),
  });
  if (!keepOld) for (const p of Object.values(d.programs)) p.archived = true;
  for (const p of programs) d.programs[p.id] = p;
}

/** What's sent about a program: not how it was before, or why it was changed. A copy, since the program may change while waiting. */
const plain = ({ id, name, order, slots, archived }: Program): Program =>
  clone({ id, name, order, slots, archived });

export const changeQuestion = (
  d: Data,
  program: string,
  wish: string,
  { equipment, level }: Pick<ChangeQuestion['request'], 'equipment' | 'level'>,
): ChangeQuestion => ({
  request: { program, wish: wish.trim(), equipment, level },
  programs: Object.values(d.programs)
    .filter((p) => !p.archived || p.id === program)
    .map(plain),
});

/** The program as it was when the change was asked for. */
export const before = (s: SuggestedChange): Program =>
  s.request.programs.find((p) => p.id === s.request.request.program)!;

/** Can it still be made? Not if the program or its exercises have been changed or deleted since. */
export function stillFits(d: Data, s: SuggestedChange): boolean {
  const was = before(s);
  const now = d.programs[was.id];
  return (
    !!now &&
    JSON.stringify([now.name, now.slots]) === JSON.stringify([was.name, was.slots]) &&
    s.answer.after.slots.every((x) => d.exercises[x.exercise])
  );
}

/** Make the change, and remember how the program was. */
export function makeChange(d: Data, s: SuggestedChange, now: number): void {
  const p = d.programs[before(s).id]!;
  p.previous = { name: p.name, slots: p.slots, wish: s.request.request.wish, at: now };
  p.name = s.answer.after.name;
  p.slots = s.answer.after.slots;
}
