// What the app and the server say to each other. Both import this file, so they can't
// disagree about it. See docs/cloud.md.
//
//   POST /v1/programs      MakeBody    → Reply    new programs
//   POST /v1/changes       ChangeBody  → Reply    changes to one program
//   GET  /v1/me                        → Me       is this account let in?
//   GET  /v1/results/<id>              → Reply    the result again, or whether it's still working
//
// Every request has "Authorization: Bearer <token>". Errors are a Problem, with status 4xx or 5xx.

import type { Exercise, Limit, Program } from '../types';
import type { ChangeAnswer } from './change-apply';
import type { ChangeRequest, Generated, ProgramRequest } from './request';

/** The version of the privacy notice someone has to have accepted. Raise it when the notice changes. */
export const PRIVACY = 1;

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

interface Body {
  /** Made up by the app, once per question: asking again with the same id gives the same result. */
  id: string;
  /** The privacy notice that was accepted. */
  privacy: number;
  person: Person;
}
export interface MakeBody extends Body {
  request: ProgramRequest;
}
/** `programs`: the ones in use, with the one to change among them. */
export interface ChangeBody extends Body {
  request: ChangeRequest;
  programs: Program[];
}

/** 403 'not-invited' instead, for someone who isn't. */
export interface Me {
  email: string;
}

export type Reply =
  | { status: 'working' }
  | { status: 'done'; kind: 'programs'; answer: Generated; warnings: string[] }
  | { status: 'done'; kind: 'change'; answer: ChangeAnswer; after: Program; warnings: string[] }
  /** unusable: two answers that didn't pass the checks. unavailable: no answer; worth trying again later. */
  | { status: 'failed'; reason: 'unusable' | 'unavailable' };

export interface Problem {
  error:
    | 'login'
    | 'not-invited'
    | 'privacy'
    | 'bad-request'
    | 'too-many-today'
    | 'busy-today'
    | 'not-found'
    | 'broken';
  /** For developers; the app has its own texts. */
  detail?: string;
}
