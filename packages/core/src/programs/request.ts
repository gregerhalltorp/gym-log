// What someone asks for, and the form the answer has to come back in.
// See docs/program-generation.md.

import type { Equipment, Level, Muscle } from '../types';
import type { Purpose } from './profiles';

export type Goal = 'general' | 'muscle' | 'strength';
/** How the week is divided. 'any' leaves it to the LLM. */
export type Split = 'any' | 'full-body' | 'upper-lower' | 'push-pull-legs';

export interface ProgramRequest {
  /** Training days a week, 1–6. One program per day. */
  days: number;
  /** Minutes per workout, warm-up included. */
  minutes: number;
  goal: Goal;
  /** To support another activity. Decides reps, rest and which muscles matter, instead of the goal. */
  purpose?: Purpose;
  split: Split;
  level: Level;
  /** What's available; 'gym' means everything. */
  equipment: 'gym' | Equipment[];
  /** Muscles to give extra work. With a purpose: a normal amount for ones it would give little. */
  focus: Muscle[];
  /** Anything else, in the person's own words. */
  wishes: string;
  /** A suggestion they've seen, and what they want different. */
  again?: { programs: GeneratedProgram[]; comment: string };
}

/** A change to one program. */
export interface ChangeRequest extends Pick<ProgramRequest, 'equipment' | 'level'> {
  /** The one program that may change. The others in use are the rest of the week. */
  program: string;
  /** What to change, in the person's own words. */
  wish: string;
  /** Minutes the workout may take, warm-up included. Leave out if it doesn't matter. */
  minutes?: number;
}

export interface GeneratedSlot {
  /** An exercise id. */
  exercise: string;
  sets: number;
  /** Reps, seconds or metres, depending on the exercise; equal for a fixed number. */
  from: number;
  to: number;
  /** Seconds; 0 means straight into the next exercise. */
  rest: number;
  /** One short sentence. */
  why: string;
}
export interface GeneratedProgram {
  name: string;
  slots: GeneratedSlot[];
}

/** The LLM's answer: numbers rather than text, so it can be checked. */
export interface Generated {
  /** In a suggested order; each one works on any day. */
  programs: GeneratedProgram[];
  /** The thinking behind the week. */
  summary: string;
  /** Wishes that couldn't be met, and why. */
  missing: string[];
}
