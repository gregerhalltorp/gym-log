// Before asking: which exercises fit the person and the request, and what can't be done
// with them. The LLM only ever sees what's offered.

import { exerciseList } from '@trana/core/data';
import { reasonText, verdict } from '@trana/core/limits';
import type { ProgramRequest } from '@trana/core/programs';
import type { Data, Exercise, Pattern } from '@trana/core/types';

export interface Offered {
  exercise: Exercise;
  /** Why to be careful with it; empty when there's no reason to. */
  careful: string;
  /** Should come late in a workout; not needed when it's only moderate strain to try out. */
  late: boolean;
}
/** A kind of movement with next to nothing to choose from. */
export interface Gap {
  movement: string;
  left: 0 | 1;
}
export interface Offer {
  exercises: Offered[];
  gaps: Gap[];
}

const MOVEMENTS: readonly { movement: string; patterns: readonly Pattern[] }[] = [
  { movement: 'squats and lunges', patterns: ['squat', 'lunge'] },
  { movement: 'hinges (deadlifts, hip thrusts)', patterns: ['hinge'] },
  { movement: 'horizontal pushes (bench press, push-ups)', patterns: ['horizontal-push'] },
  { movement: 'vertical pushes (overhead press)', patterns: ['vertical-push'] },
  { movement: 'horizontal pulls (rows)', patterns: ['horizontal-pull'] },
  { movement: 'vertical pulls (pull-ups, pulldowns)', patterns: ['vertical-pull'] },
];

type Asked = Pick<ProgramRequest, 'equipment' | 'level'>;

function fits(x: Exercise, { equipment, level }: Asked): boolean {
  // Without a pattern and muscles there's nothing to plan or check by.
  if (!x.pattern || !x.muscles.length) return false;
  if (equipment !== 'gym' && !x.equipment?.every((e) => equipment.includes(e))) return false;
  // One step above is for the LLM to weigh up (someone with some experience can deadlift);
  // two steps is too much, unless the person has said it works.
  return x.feels === 'works' || (x.level ?? 1) <= level + 1;
}

export function offer(data: Pick<Data, 'exercises' | 'limits'>, request: Asked): Offer {
  const exercises: Offered[] = [];
  for (const exercise of exerciseList(data)) {
    const v = verdict(exercise, data.limits);
    if (v.level !== 'avoid' && fits(exercise, request))
      exercises.push({
        exercise,
        careful: reasonText(v),
        late: v.level === 'careful' && !v.moderate,
      });
  }
  const gaps: Gap[] = [];
  for (const { movement, patterns } of MOVEMENTS) {
    const left = exercises.filter(
      ({ exercise: x }) => x.pattern && patterns.includes(x.pattern),
    ).length;
    if (left === 0 || left === 1) gaps.push({ movement, left });
  }
  return { exercises, gaps };
}
