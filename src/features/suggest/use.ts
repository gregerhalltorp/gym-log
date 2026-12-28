// From a suggestion to programs of your own. Pure.

import { toPrograms, type Generated } from '@features/generate';
import type { Data } from '@shared/types';

/** Adds the programs. The old ones are put away (archived) unless they're kept; history isn't touched. */
export function useSuggestion(d: Data, answer: Generated, keepOld: boolean): void {
  // An exercise may have been deleted since the suggestion was made.
  const programs = toPrograms(d, { ...answer, programs: answer.programs.map(p => ({ ...p, slots: p.slots.filter(s => d.exercises[s.exercise]) })) });
  if (!keepOld) for (const p of Object.values(d.programs)) p.archived = true;
  for (const p of programs) d.programs[p.id] = p;
}
