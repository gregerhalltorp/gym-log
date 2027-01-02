// From a suggestion to programs of your own, and changes to them. Pure.

import { clone } from '@trana/core/data';
import { type Generated, toPrograms } from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import type { ChangeQuestion, SuggestedChange } from './asking';

/** The suggested programs, as the server takes them. */
export const suggested = (d: Data, answer: Generated) =>
  toPrograms(d, answer).map(({ name, slots }) => ({
    name,
    slots: slots.map((s) => ({ ...s, id: null })),
  }));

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

/** The changed program, as the server takes it. New slots have got their ids already. */
export const changed = (s: SuggestedChange, version: number) => ({
  name: s.answer.after.name,
  slots: s.answer.after.slots,
  version,
  wish: s.request.request.wish,
});
