// How long a program takes and the muscles it works. Follows the draft: the server is asked
// again when you pause.

import { type Latest, useLatest } from '@features/latest';
import { MuscleMap } from '@features/muscles';
import { Match, Show, Switch } from 'solid-js';
import { fromForm, type ProgramForm } from './editor';

export function Overview(props: { program: ProgramForm; latest?: Latest }) {
  const slots = () =>
    fromForm(props.program).slots.map(({ exercise, sets, reps, rest }) => ({
      exercise,
      sets,
      reps,
      rest,
    }));
  const shown = useLatest(
    () => `overview ${props.program.id}`,
    (api) => api.POST('/v1/overview', { body: { slots: slots() } }),
    { source: props.latest, typed: () => JSON.stringify(slots()) },
  );
  const problem = () => (
    <Switch fallback="The muscles couldn’t be fetched. Try again in a while.">
      <Match when={shown().why === 'offline'}>
        No connection.{' '}
        {shown().data
          ? 'This was before your latest changes.'
          : 'The muscles come when there is one.'}
      </Match>
      <Match when={shown().why === 'login'}>Log in again to see the muscles.</Match>
    </Switch>
  );
  return (
    <>
      <Show when={shown().data} fallback={shown().loading && <p class="mute">Adding it up…</p>}>
        {(o) => (
          <>
            <p id="prminutes">About {o().minutes} min with warm-up</p>
            <MuscleMap worked={o().worked} />
          </>
        )}
      </Show>
      <Show when={shown().why}>
        <p class="mute" id="prwhy">
          {problem()}
        </p>
      </Show>
    </>
  );
}
