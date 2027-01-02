// Always in view at the bottom while a program is edited: the muscles it works and how long it
// takes, with what it was before the changes, and Save. Follows the draft: the server is asked
// again when you pause.

import { type Latest, useLatest } from '@features/latest';
import { MuscleMap } from '@features/muscles';
import { capital, fmtNum, nice } from '@trana/core/format';
import { createSignal, For, Match, Show, Switch } from 'solid-js';
import type { OwnProgram } from './editor';
import { tiles } from './muscles';

const planned = (p: OwnProgram) =>
  p.slots.map(({ exercise, sets, reps, rest }) => ({ exercise, sets, reps, rest }));
const number = (n: number) => fmtNum(Math.round(n * 10) / 10);

export function ProgramBar(props: {
  program: OwnProgram;
  /** As it's saved; undefined if it never was. */
  saved: OwnProgram | undefined;
  changed: boolean;
  /** The name of the exercise that's open. */
  open: string | null;
  busy: boolean;
  status: string;
  onSave: () => void;
  onDiscard: () => void;
  latest?: Latest;
}) {
  const [map, setMap] = createSignal(false);
  const shown = useLatest(
    () => `overview ${props.program.id}`,
    (api) =>
      api.POST('/v1/overview', {
        body: {
          slots: planned(props.program),
          ...(props.saved && props.changed ? { before: planned(props.saved) } : {}),
        },
      }),
    { source: props.latest, typed: () => JSON.stringify(planned(props.program)) },
  );
  /** "was" only while there's something to compare with. */
  const overview = () => {
    const o = shown().data;
    return o && !props.changed ? { ...o, before: null } : o;
  };
  const was = () => {
    const o = overview();
    return o?.before && o.before.minutes !== o.minutes ? `, was ${o.before.minutes}` : '';
  };
  return (
    <div id="pbar">
      <div class="wrap">
        <Show when={props.program.slots.length}>
          <Show when={overview()} fallback={shown().loading && <p class="mute">Adding it up…</p>}>
            {(o) => (
              <>
                <button
                  class="phead"
                  data-a="muscles"
                  aria-expanded={map() ? 'true' : 'false'}
                  onClick={() => setMap((m) => !m)}
                >
                  <b>{map() ? 'Hide the map' : 'Hard sets'}</b>
                  <span class="mute" id="prminutes">
                    about {o().minutes} min{was()}
                  </span>
                </button>
                <Show
                  when={map()}
                  fallback={
                    <div class="tiles">
                      <For each={tiles(o(), props.open)} keyed={(t) => t.muscle}>
                        {(t) => (
                          <div class={`tile t${t().step}`} data-m={t().muscle}>
                            {capital(nice(t().muscle))}
                            <b>{number(t().sets)}</b>
                            <small>{t().was === null ? '' : `was ${number(t().was ?? 0)}`}</small>
                          </div>
                        )}
                      </For>
                    </div>
                  }
                >
                  <div id="prmuscles">
                    <MuscleMap worked={o().worked} />
                  </div>
                </Show>
              </>
            )}
          </Show>
          {/* When saving didn't work, that says it. */}
          <Show when={shown().why && !props.status}>
            <p class="mute" id="prwhy">
              <Switch fallback="The muscles couldn’t be fetched. Try again in a while.">
                <Match when={shown().why === 'offline'}>
                  No connection.{' '}
                  {shown().data
                    ? 'This was before your latest changes.'
                    : 'The muscles come when there is one.'}
                </Match>
                <Match when={shown().why === 'login'}>Log in again to see the muscles.</Match>
              </Switch>
            </p>
          </Show>
        </Show>
        <p class="mute" id="prstat" role="status">
          {props.status}
        </p>
        <Show when={props.changed}>
          <div class="psave">
            <button class="btn wide pri" id="prsave" disabled={props.busy} onClick={props.onSave}>
              {props.busy ? 'Saving…' : 'Save changes'}
            </button>
            <button class="btn wide" id="prundo" disabled={props.busy} onClick={props.onDiscard}>
              Discard
            </button>
          </div>
        </Show>
      </div>
    </div>
  );
}
