// Which muscles an exercise is mainly for.

import type { Exercise, Muscle } from './types';

/** Muscles an exercise works at 4 or 5; if none, the ones it works hardest. */
export function mainMuscles({ muscles }: Pick<Exercise, 'muscles'>): Muscle[] {
  const worked = muscles.filter((m) => m.activation > 0);
  const top = Math.max(...worked.map((m) => m.activation));
  return worked.filter((m) => m.activation >= Math.min(4, top)).map((m) => m.muscle);
}
