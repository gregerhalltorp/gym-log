// Everything the server depends on. It comes in as a parameter, so the server runs the same in
// a test, on a computer (local.ts) and in the cloud (cloud.ts).

import type { Ask } from './generate';
import type { RecordStore } from './records/rules';
import type { Limits, Store, Usage } from './store';

export interface User {
  id: string;
  email: string;
}
/** Who a token belongs to; null if it isn't valid. */
export type Auth = (token: string) => Promise<User | null>;

/** What's logged. Never what someone asked for or answered: that can be about their health. */
export interface LogLine {
  kind: 'programs' | 'change';
  status: string;
  tries: number;
  warnings: number;
  seconds: number;
  input: number;
  output: number;
  problem?: string;
}

/** An app that has been in touch, to see which versions are in use. Not whose it is. */
export interface AppLine {
  kind: 'app';
  app: string;
  version: string;
  api: number;
}

export interface Setup {
  auth: Auth;
  /** Remove someone's login. Fine if it's gone already. */
  deleteLogin: (user: string) => Promise<void>;
  /** Who may use it, by e-mail address in small letters. */
  invited: readonly string[];
  store: Store;
  /** What people have saved with their accounts. */
  records: RecordStore;
  /** Makes an `ask` that reports what it used. */
  ask: (used: (u: Usage) => void) => Ask;
  limits: Limits;
  /** The addresses the app is served from. */
  origins: readonly string[];
  log: (line: LogLine | AppLine) => void;
  /** Which release of the server this is. Another one may answer the same question differently. */
  release: string;
  /** Can it reach what it needs? For /health. Each throws if not. */
  checks: Record<string, () => Promise<unknown>>;
  now: () => number;
}
