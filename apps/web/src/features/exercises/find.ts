// Finding an exercise in the bank: free text plus filters. Pure functions only.

import { exerciseList } from '@trana/core/data';
import { mainMuscles } from '@trana/core/muscle-load';
import type { Equipment, Exercise, Pattern } from '@trana/core/types';

/** Where you are: anywhere, somewhere with a few loose weights and bands, or with nothing. */
export type Place = 'any' | 'small' | 'nothing';
export interface Query {
  text: string;
  pattern: Pattern | '';
  place: Place;
}

export const emptyQuery = (pattern: Pattern | '' = ''): Query => ({
  text: '',
  pattern,
  place: 'any',
});

export const PLACES: readonly { id: Place; label: string }[] = [
  { id: 'any', label: 'Full gym' },
  { id: 'small', label: 'Small gym' },
  { id: 'nothing', label: 'No equipment' },
];
const SMALL_GYM: ReadonlySet<Equipment> = new Set<Equipment>([
  'dumbbells',
  'bench',
  'kettlebell',
  'bands',
  'suspension',
  'ball',
]);

/** Whether an exercise can be done there. Without equipment filled in, only "any" is certain. */
export function possibleAt(x: Pick<Exercise, 'equipment'>, place: Place): boolean {
  if (place === 'any') return true;
  if (!x.equipment) return false;
  return place === 'nothing' ? !x.equipment.length : x.equipment.every((e) => SMALL_GYM.has(e));
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[-’']/g, (m) => (m === '-' ? ' ' : ''))
    .split(/\s+/)
    .filter(Boolean);

/** Matching exercises by name; every word typed must be in the name or in a main muscle. */
export function find(
  exercises: Record<string, Exercise>,
  q: Query,
  { includeArchived = false } = {},
): Exercise[] {
  const typed = words(q.text);
  return exerciseList({ exercises }, { includeArchived }).filter((x) => {
    if (q.pattern && x.pattern !== q.pattern) return false;
    if (!possibleAt(x, q.place)) return false;
    const text = words([x.name, ...mainMuscles(x)].join(' ')).join(' ');
    return typed.every((w) => text.includes(w));
  });
}
