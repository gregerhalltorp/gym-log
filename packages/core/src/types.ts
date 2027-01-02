// The app's data, version 2. See docs/data-model.md for what each part means.

export type Muscle =
  | 'chest'
  | 'front-delts'
  | 'side-delts'
  | 'rear-delts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'grip'
  | 'lats'
  | 'upper-back'
  | 'traps'
  | 'lower-back'
  | 'abs'
  | 'obliques'
  | 'hip-flexors'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export type Pattern =
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'horizontal-push'
  | 'vertical-push'
  | 'horizontal-pull'
  | 'vertical-pull'
  | 'carry'
  | 'trunk-flexion'
  | 'anti-extension'
  | 'anti-rotation'
  | 'anti-lateral-flexion'
  | 'rotation'
  | 'jump'
  | 'isolation';

export type Equipment =
  | 'barbell'
  | 'rack'
  | 'bench'
  | 'dumbbells'
  | 'kettlebell'
  | 'cable'
  | 'machine'
  | 'trap-bar'
  | 'pull-up-bar'
  | 'dip-bars'
  | 'landmine'
  | 'bands'
  | 'suspension'
  | 'ball'
  | 'ab-wheel';

export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'lower-back' | 'hip' | 'knee' | 'ankle';
/** How much an exercise asks of a joint: 1 a little, 2 real load, 3 heavy or at the end of the range. */
export type Strain = 1 | 2 | 3;

/** Positions and movements that can bother someone whatever the load. Meanings: docs/exercise-scoring.md. */
export type Position =
  | 'hanging'
  | 'arms-overhead'
  | 'arms-back'
  | 'wrists-bent-back'
  | 'bent-forward'
  | 'back-rounding'
  | 'twisting'
  | 'deep-knee-bend'
  | 'kneeling'
  | 'jumping'
  | 'held-still';

export type LimitLevel = 'careful' | 'avoid';

/** Something a person watches out for. See docs/limits.md. */
export interface Limit {
  on: { position: Position } | { joint: Joint };
  /** careful: allowed, but marked. avoid: not suggested. */
  level: LimitLevel;
  /** Free text: "fine once warm". */
  note: string;
  /** YYYY-MM-DD: after this day the app asks whether it still applies. */
  until?: string;
}

/** 1 beginner, 2 some experience, 3 advanced. */
export type Level = 1 | 2 | 3;

/** How sets are counted: reps, seconds or metres. */
export type Measure = 'reps' | 'time' | 'distance';

/** Whether a logged weight is the total or per hand (dumbbells, carries). */
export type Load = 'total' | 'per-hand';

export interface MuscleWork {
  muscle: Muscle;
  /** 1 (barely works it) to 5 (works it very hard). */
  activation: number;
}

export interface Exercise {
  /** Stable slug; never changes, even when renamed. */
  id: string;
  name: string;
  measure: Measure;
  weighted: boolean;
  load: Load;
  /** null until set: an exercise without a pattern has no alternatives. */
  pattern: Pattern | null;
  muscles: MuscleWork[];
  /* The fields below are missing when nobody has filled them in, which isn't the same as "none". */
  /** Everything that's needed; empty when nothing is. */
  equipment?: Equipment[];
  joints?: Partial<Record<Joint, Strain>>;
  positions?: Position[];
  /** One arm or leg at a time. */
  unilateral?: boolean;
  level?: Level;
  /** How it feels to the person using the app. Counts for more than joints and positions. */
  feels?: 'works' | 'hurts';
  /** How many kg one tap on plus or minus changes the weight, if they've chosen it. */
  step?: number;
  notes: string;
  /** Hidden from pickers, kept for history. */
  archived: boolean;
}

/** A place in a program: what to do there and how much. */
export interface Slot {
  /** Stable within its program: s1, s2… */
  id: string;
  /** The planned exercise; alternatives come from the exercise bank. */
  exercise: string;
  sets: number;
  /** Free text: "8", "10 per leg", "45 s", "30–40 m". */
  reps: string;
  /** Free text; the rest timer reads the first number ("2–3 min", "60–90 s"). */
  rest: string;
  hint: string;
}

/** One workout: what used to be a "day". */
export interface Program {
  id: string;
  name: string;
  /** Sort order on screen. */
  order: number;
  slots: Slot[];
  archived: boolean;
  /** How it was before the last change that was asked for, so it can be tried out and undone. */
  previous?: { name: string; slots: Slot[]; wish: string; at: number };
}

/** One logged set. `r` is reps, seconds or metres, depending on the exercise. */
export interface LoggedSet {
  w: number | null;
  r: number | null;
}

/** What was actually done in one slot (or an extra exercise) in a session. */
export interface Entry {
  /** null for an exercise not in the program. */
  slot: string | null;
  exercise: string;
  /** The exercise's name on the day, kept for history. */
  name: string;
  sets: LoggedSet[];
  note: string;
  skipped: boolean;
}

/** One program done on one date. */
export interface Session {
  /** Random, so workouts logged on two phones without a connection are never mixed up. */
  id: string;
  /** YYYY-MM-DD, local date. */
  date: string;
  /** When it was begun (ms since 1970). Gives the order when there are several on one date. */
  started: number;
  program: string;
  /** The program's name on the day, kept for history. */
  programName: string;
  entries: Entry[];
  /** When "Finish" was tapped (ms since 1970); absent while in progress. */
  finished?: number;
  /** Last saved (ms since 1970). */
  updated?: number;
}

export interface Settings {
  /** Last backup export (ms since 1970). */
  lastBackup?: number;
  /** The privacy notice that was accepted, and when. Not taken along in a backup: asked again on another device. */
  privacy?: { version: number; at: number };
  /** Which note of what's saved with the account belongs to this data (features/saving in the app). */
  mark?: string;
  /** Positions the app has asked about and that aren't a problem. */
  notLimits?: Position[];
}

export interface Data {
  schema: 2;
  /** The catalogue version the exercises are up to date with; see catalogue.ts. */
  catalogue?: number;
  exercises: Record<string, Exercise>;
  programs: Record<string, Program>;
  sessions: Record<string, Session>;
  /** What to be careful with or avoid; at most one per position or joint. */
  limits?: Limit[];
  settings: Settings;
}
