// Which part of the body an exercise is for: what splits, balance and gaps are counted in.

import { frozen } from '../data';
import { mainMuscles } from '../muscle-load';
import type { Exercise, Muscle, Pattern } from '../types';

export type Area = 'push' | 'pull' | 'legs' | 'core';

const BY_PATTERN: Partial<Record<Pattern, Area>> = frozen({
  squat: 'legs',
  lunge: 'legs',
  hinge: 'legs',
  jump: 'legs',
  'horizontal-push': 'push',
  'vertical-push': 'push',
  'horizontal-pull': 'pull',
  'vertical-pull': 'pull',
  'trunk-flexion': 'core',
  'anti-extension': 'core',
  'anti-rotation': 'core',
  'anti-lateral-flexion': 'core',
  rotation: 'core',
  carry: 'core', // fits in any workout, like the trunk exercises
});
const BY_MUSCLE: Record<Muscle, Area> = frozen({
  chest: 'push',
  'front-delts': 'push',
  'side-delts': 'push',
  triceps: 'push',
  lats: 'pull',
  'upper-back': 'pull',
  'rear-delts': 'pull',
  traps: 'pull',
  biceps: 'pull',
  forearms: 'pull',
  grip: 'pull',
  quads: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  adductors: 'legs',
  calves: 'legs',
  'hip-flexors': 'legs',
  abs: 'core',
  obliques: 'core',
  'lower-back': 'core',
});

/** By movement pattern; isolation exercises by the muscle they work most. */
export function area(x: Exercise): Area {
  const fixed = x.pattern && BY_PATTERN[x.pattern];
  const main = mainMuscles(x)[0];
  return fixed || (main ? BY_MUSCLE[main] : 'core');
}
