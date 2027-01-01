// Asking for the workouts, prepared. Train asks when it's shown. When it isn't, this asks after a
// change, so that what was just changed is there the next time, also without a connection.

import { type Get, theLatest, WORKOUTS } from '@features/latest';
import type { AppContext } from '@shared/context';
import type { Workouts } from '@trana/api';
import { inProgress } from '@trana/core/data';
import { today } from '@trana/core/format';

export const getWorkouts: Get<Workouts> = (api, headers) =>
  api.GET('/v1/workouts', { params: { query: { date: today() } }, headers });

let shown = false;
/** Train is on screen, or not any more. */
export const setShown = (is: boolean): void => {
  shown = is;
};

/** `soon`: how long after the last change; `source`: another, for tests. */
export function mount(ctx: AppContext, source = theLatest, soon = 3000): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  ctx.whenChanged(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!shown && !inProgress(ctx.data(), today())) void source.ask(WORKOUTS, getWorkouts);
    }, soon);
  });
}
