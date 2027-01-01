// The graph for an exercise, with the latest from the server.

import { type Latest, useLatest } from '@features/latest';
import { Match, Show, Switch } from 'solid-js';
import { ProgressChart } from './ProgressChart';

export function ExerciseProgress(props: {
  exercise: string;
  /** Show nothing at all until there's something to draw. */
  quiet?: boolean;
  /** Another, for tests. */
  latest?: Latest;
}) {
  const shown = useLatest(
    () => `progress ${props.exercise}`,
    (api, headers) =>
      api.GET('/v1/progress/{exercise}', {
        params: { path: { exercise: props.exercise } },
        headers,
      }),
    { source: props.latest },
  );
  const drawn = () => {
    const p = shown().data;
    return p && (!props.quiet || p.points.length) ? p : null;
  };
  return (
    <Show
      when={drawn()}
      fallback={
        <Show when={!props.quiet}>
          <p class="mute" id="pwait">
            <Switch fallback="The graph couldn’t be fetched. Try again in a while.">
              <Match when={shown().loading}>Fetching the graph…</Match>
              <Match when={shown().why === 'offline'}>
                No connection. The graph comes when there is one.
              </Match>
              <Match when={shown().why === 'login'}>Log in again to see the graph.</Match>
            </Switch>
          </p>
        </Show>
      }
    >
      {(p) => <ProgressChart progress={p()} />}
    </Show>
  );
}
