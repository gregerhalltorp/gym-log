// How much one tap on plus or minus changes the weight.

import { mainMuscles } from './muscle-load';
import type { Exercise, Muscle } from './types';

/** To choose from, in kg. */
export const WEIGHT_STEPS = [0.5, 1, 1.25, 2, 2.5, 5, 10] as const;

const LEGS: readonly Muscle[] = ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'];

/**
 * What the person has chosen for this exercise. Otherwise 5 kg for a bar, which gets a plate on
 * each side, and for heavy machines: those for the legs. 2.5 kg for the rest.
 */
export function weightStep(x: Exercise): number {
  if (x.step) return x.step;
  const needs = (what: string) => x.equipment?.some((e) => e === what);
  if (needs('barbell') || needs('trap-bar')) return 5;
  const main = mainMuscles(x);
  return needs('machine') && main.length && main.every((m) => LEGS.includes(m)) ? 5 : 2.5;
}
