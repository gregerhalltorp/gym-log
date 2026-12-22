// A slice context for component tests: the real data store with a fake save that counts,
// and navigation that's recorded instead of performed.

import { createAppData } from '@shared/app-data';
import type { AppContext, View, ViewParams } from '@shared/context';
import type { Data } from '@shared/types';

export interface FakeContext {
  ctx: AppContext;
  /** How many times the data was saved. */
  saves: () => number;
  /** Every navigate() call, in order. */
  went: [View, ViewParams | undefined][];
}

export function fakeContext(initial: Data): FakeContext {
  let saves = 0;
  const went: FakeContext['went'] = [];
  const app = createAppData(initial, () => { saves++; return true; });
  const ctx: AppContext = {
    data: () => app.data,
    update: change => app.update(change),
    replaceData: next => app.replace(next),
    navigate: (v, p) => { went.push([v, p]); },
    toast: () => document.createElement('div'),
    flush: () => {},
  };
  return { ctx, saves: () => saves, went };
}
