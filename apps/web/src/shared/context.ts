// The contract between the shell (src/main.tsx, src/App.tsx, src/routes.tsx) and the slices.
// See docs/architecture.md.

import type { JSX } from '@solidjs/web';
import type { Data } from '@trana/core/types';
import type { Component } from 'solid-js';

/** The views the shell can show. 'program' means whichever of programs/exercises was used last. */
export type View =
  | 'train'
  | 'history'
  | 'program'
  | 'programs'
  | 'exercises'
  | 'limits'
  | 'suggest'
  | 'change'
  | 'app';

/** Params a view can be opened with. Train takes the session to open (from History), 'change' the program. */
export interface ViewParams {
  program?: string;
  date?: string;
  /** Which session of that program that day; 1 if left out. */
  n?: number;
}

/** What the shell gives every slice. */
export interface AppContext {
  /**
   * The current data, as a read-only Solid store: reading it inside a component or memo
   * updates the screen when that part changes. Change it only through `update`.
   */
  data(): Data;
  /** Change the data and save it to the device; false if it couldn't be saved. */
  update(change: (d: Data) => void): boolean;
  /**
   * Replace all data and let the slices start over. `external`: it came from another tab or
   * another phone, so what's being typed is kept. `save`: false if it's saved already, which
   * is the default for `external`.
   */
  replaceData(next: Data, opts?: { external?: boolean; save?: boolean }): boolean;
  /** Call `tell` after every change of the data. */
  whenChanged(tell: () => void): void;
  /** Go to a view. `replace` swaps the current history entry instead of adding one. */
  navigate(view: View, params?: ViewParams, opts?: { replace?: boolean }): void;
  /** Show a notice at the top of the screen (text or JSX); `ms` hides it after that long. */
  toast(message: JSX.Element, ms?: number): void;
  /** Save anything a screen is holding (before a reload or an export). */
  flush(): void;
}

/**
 * What a screen slice's create(ctx) returns. create() runs once when the app starts and
 * holds the slice's state; View only draws it. The router shows View for its route and
 * removes it when you leave, so state kept in create() survives leaving the screen.
 */
export interface Slice<P extends Record<string, unknown> = Record<string, never>> {
  /** The screen. Route params arrive as props (Train: the session to open). */
  View: Component<P>;
  /** Save anything pending. Called when the screen is left, and by ctx.flush(). */
  leave?(): void;
  /** The data was replaced. `external`: another tab saved; keep anything being typed. */
  reset?(opts?: { external?: boolean }): void;
}
