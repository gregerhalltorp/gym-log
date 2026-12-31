// From a suggestion to programs of your own, and changes to them. Pure.

import { clone, programIn } from '@trana/core/data';
import { type Generated, toPrograms } from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import type { ChangeQuestion, SuggestedChange } from './asking';

/** Adds the programs. The old ones are put away (archived) unless they're kept; history isn't touched. */
export function useSuggestion(d: Data, answer: Generated, keepOld: boolean): void {
  const programs = toPrograms(d, answer);
  if (!keepOld) for (const p of Object.values(d.programs)) p.archived = true;
  for (const p of programs) d.programs[p.id] = p;
}

export const changeQuestion = (
  was: Program,
  wish: string,
  { equipment, level }: Pick<ChangeQuestion['request'], 'equipment' | 'level'>,
): ChangeQuestion => ({
  request: { program: was.id, wish: wish.trim(), equipment, level },
  was: clone(was), // a copy, since the program may change while waiting
});

/** Can it still be made? Not if the program or its exercises have been changed or deleted since. */
export function stillFits(d: Data, s: SuggestedChange): boolean {
  const { was } = s.request;
  const now = d.programs[s.request.request.program];
  return (
    !!was &&
    !!now &&
    JSON.stringify([now.name, now.slots]) === JSON.stringify([was.name, was.slots]) &&
    s.answer.after.slots.every((x) => d.exercises[x.exercise])
  );
}

/** Make the change, and remember how the program was. */
export function makeChange(d: Data, s: SuggestedChange, now: number): void {
  const p = programIn(d, s.request.request.program);
  p.previous = { name: p.name, slots: p.slots, wish: s.request.request.wish, at: now };
  p.name = s.answer.after.name;
  p.slots = s.answer.after.slots;
}
