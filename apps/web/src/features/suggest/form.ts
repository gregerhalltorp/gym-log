// The form for asking: what's on screen, and the request it becomes. Pure.

import {
  type Activity,
  type Phase,
  PROFILES,
  type ProgramRequest,
  type Split,
} from '@trana/core/programs';
import type { Equipment, Level, Muscle } from '@trana/core/types';

/** One question on screen, though it's two to the server: a goal, or an activity to support. */
export type What = 'general' | 'muscle' | 'strength' | Activity;

export interface Form {
  days: number;
  minutes: number;
  what: What;
  /** Only for an activity. */
  phase: Phase;
  level: Level;
  kit: 'gym' | 'some' | 'none';
  /** Only for 'some'. */
  equipment: Equipment[];
  focus: Muscle[];
  split: Split;
  wishes: string;
}

export const START: Form = {
  days: 3,
  minutes: 60,
  what: 'general',
  phase: 'build',
  level: 2,
  kit: 'gym',
  equipment: [],
  focus: [],
  split: 'any',
  wishes: '',
};

type Choices<T> = readonly (readonly [value: T, label: string])[];
/** What a choice is called on screen. */
export const labelOf = <T>(choices: Choices<T>, value: T): string =>
  choices.find(([v]) => v === value)?.[1] ?? '';
export const DAYS: Choices<number> = [1, 2, 3, 4, 5, 6].map((n) => [n, String(n)] as const);
export const MINUTES: Choices<number> = [30, 45, 60, 75, 90].map((n) => [n, String(n)] as const);
export const WHAT: Choices<What> = [
  ['general', 'All-round'],
  ['muscle', 'Muscle'],
  ['strength', 'Strength'],
  ['running', 'Running'],
  ['cross-country-skiing', 'Cross-country skiing'],
];
export const PHASE: Choices<Phase> = [
  ['build', 'Building up'],
  ['keep', 'Competing'],
];
export const LEVELS: Choices<Level> = [
  [1, 'New to this'],
  [2, 'Some'],
  [3, 'A lot'],
];
export const KIT: Choices<Form['kit']> = [
  ['gym', 'Full gym'],
  ['some', 'Only some things'],
  ['none', 'Nothing'],
];
export const SPLITS: Choices<Split> = [
  ['any', 'You decide'],
  ['full-body', 'Full body'],
  ['upper-lower', 'Upper and lower'],
  ['push-pull-legs', 'Push, pull, legs'],
];
/** The server doesn't take more. */
export const MOST_WORDS = 1000;

export const isActivity = (w: What): w is Activity => w in PROFILES;

/** What's wrong with the form, or '' if it can be sent. */
export const formProblem = (f: Form): string =>
  f.kit === 'some' && !f.equipment.length ? 'Choose what equipment you have, or “Nothing”.' : '';

export function toRequest(f: Form): ProgramRequest {
  return {
    days: f.days,
    minutes: f.minutes,
    goal: isActivity(f.what) ? 'general' : f.what,
    ...(isActivity(f.what) ? { purpose: { activity: f.what, phase: f.phase } } : {}),
    split: f.split,
    level: f.level,
    equipment: f.kit === 'gym' ? 'gym' : f.kit === 'none' ? [] : [...f.equipment],
    focus: [...f.focus],
    wishes: f.wishes.trim().slice(0, MOST_WORDS),
  };
}

/** "4 days of about 60 minutes, all-round." */
export function inShort(r: ProgramRequest): string {
  const what = r.purpose
    ? `for ${PROFILES[r.purpose.activity].name}`
    : labelOf<What>(WHAT, r.goal).toLowerCase();
  return `${r.days} ${r.days === 1 ? 'day' : 'days'} of about ${r.minutes} minutes, ${what}.`;
}
