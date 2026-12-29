// From a checked answer to ordinary programs, with sets, reps and rest written the way the
// app writes them. After this nothing knows that an LLM was involved.

import { uniqueId } from '../data';
import type { Data, Exercise, Program } from '../types';
import { area } from './area';
import type { Generated, GeneratedSlot } from './request';

/** "8–10", "10 per leg", "45 s", "30–40 m". */
export function repsText({ from, to }: Pick<GeneratedSlot, 'from' | 'to'>, x: Exercise): string {
  const unit = x.measure === 'time' ? ' s' : x.measure === 'distance' ? ' m' : '';
  return (
    (from === to ? `${from}` : `${from}–${to}`) +
    unit +
    (x.unilateral ? (area(x) === 'legs' ? ' per leg' : ' per side') : '')
  );
}

/** "90 s", "2 min", "Straight into plank". The rest timer reads the first number, so no "2,5 min". */
export function restText(seconds: number, next: Exercise | undefined): string {
  if (!seconds)
    return next ? `Straight into ${next.name.charAt(0).toLowerCase()}${next.name.slice(1)}` : '';
  return seconds >= 120 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}

/**
 * New programs, placed after the ones in `data`; `data` isn't changed. Exercises that aren't
 * there are left out: one may have been deleted since the suggestion was made.
 */
export function toPrograms(
  data: Pick<Data, 'exercises' | 'programs'>,
  answer: Generated,
): Program[] {
  const taken = new Set(Object.keys(data.programs));
  const first = Math.max(-1, ...Object.values(data.programs).map((p) => p.order ?? 0)) + 1;
  return answer.programs.map((p, n) => {
    const id = uniqueId(p.name, taken);
    taken.add(id);
    const slots = p.slots.flatMap((s) => {
      const exercise = data.exercises[s.exercise];
      return exercise ? [{ ...s, exercise }] : [];
    });
    return {
      id,
      name: p.name,
      order: first + n,
      archived: false,
      slots: slots.map((s, i) => ({
        id: `s${i + 1}`,
        exercise: s.exercise.id,
        sets: s.sets,
        hint: '',
        reps: repsText(s, s.exercise),
        rest: restText(s.rest, slots[i + 1]?.exercise),
      })),
    };
  });
}
