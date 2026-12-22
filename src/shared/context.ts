// The contract between the shell (src/app.ts) and the slices. See docs/architecture.md.

import type { JSX } from '@solidjs/web';
import type { Data } from './types';

/** The views the shell can show. 'program' means whichever of programs/exercises was used last. */
export type View = 'train' | 'history' | 'program' | 'programs' | 'exercises' | 'app';

/** Params a view can be opened with. Train takes the session to open (from History). */
export interface ViewParams { program?: string; date?: string }

/** What the shell gives every slice. */
export interface AppContext {
  /**
   * The current data, as a read-only Solid store: reading it inside a component or memo
   * updates the screen when that part changes. Change it only through `update`.
   */
  data(): Data;
  /** Change the data and save it to the device; false if it couldn't be saved. */
  update(change: (d: Data) => void): boolean;
  /** Replace all data (after an import, or when another tab saved) and let the slices start over. */
  replaceData(next: Data, opts?: { external?: boolean }): boolean;
  navigate(view: View, params?: ViewParams): void;
  /** Show a notice at the top of the screen (text or JSX); `ms` hides it after that long. */
  toast(message: JSX.Element, ms?: number): void;
  /** Save anything the current view is holding (before a reload or an export). */
  flush(): void;
}

/** What a tab slice's mount() returns. */
export interface SliceView {
  show(params?: ViewParams): void;
  hide?(): void;
  /** The data was replaced. `external`: another tab saved; keep anything being typed. */
  reset?(opts?: { external?: boolean }): void;
}
