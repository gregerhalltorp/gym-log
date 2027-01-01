// A slice context for component tests: the real data store with a fake save that counts,
// and navigation that's recorded instead of performed.

import { createAppData } from '@shared/app-data';
import type { AppContext, View, ViewParams } from '@shared/context';
import type { Data } from '@trana/core/types';

export interface FakeContext {
  ctx: AppContext;
  /** How many times the data was saved. */
  saves: () => number;
  /** Every navigate() call, in order. */
  went: [View, ViewParams | undefined][];
  /** Every toast() message, in order. */
  toasts: unknown[];
}

export function fakeContext(initial: Data, canSave = true): FakeContext {
  let saves = 0;
  const went: FakeContext['went'] = [];
  const toasts: unknown[] = [];
  const app = createAppData(initial, () => {
    saves++;
    return canSave;
  });
  const listeners: (() => void)[] = [];
  const changed = (ok: boolean): boolean => {
    for (const tell of listeners) tell();
    return ok;
  };
  const ctx: AppContext = {
    data: () => app.data,
    update: (change) => changed(app.update(change)),
    replaceData: (next) => changed(app.replace(next)),
    whenChanged: (tell) => void listeners.push(tell),
    navigate: (v, p) => {
      went.push([v, p]);
    },
    toast: (m) => {
      toasts.push(m);
    },
    flush: () => {},
  };
  return { ctx, saves: () => saves, went, toasts };
}
