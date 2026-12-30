// What goes with a question to the server. How it's sent is described by the server
// (apps/server/src/api) and in packages/api.

import type { Exercise, Limit } from '../types';

/** The version of the privacy notice someone has to have accepted. Raise it when the notice changes. */
export const PRIVACY = 1;
/** The first version that says that things are kept with the account. Nothing is, before it. */
export const PRIVACY_KEEPING = 2;

/** What the server needs to know about a person, and no more: no sessions and no notes. */
export interface Person {
  /** The catalogue version their app has, so nothing it doesn't know is suggested. */
  catalogue: number;
  /** Their own exercises, and the app's where they've changed or marked something. */
  exercises: Exercise[];
  /** The app's exercises that they've deleted. */
  removed: string[];
  limits: Limit[];
}
