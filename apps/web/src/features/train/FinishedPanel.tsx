// Shown above the cards of a finished session: a short summary and the muscles worked, which
// the server works out when the workout has been sent, what's up next, and starting another
// session of the same program.

import { type Latest, useLatest } from '@features/latest';
import { MuscleMap } from '@features/muscles';
import { Match, Show, Switch } from 'solid-js';
import { summaryLine } from './finish';

export interface FinishedPanelProps {
  session: string;
  /** How many minutes it took, if that's known. */
  took: number | null;
  /** Another, for tests. */
  latest?: Latest;
  /** Name of the program up next, if there is one. */
  next: string | null;
  /** Label for starting another session, e.g. "Start a new session". */
  againLabel: string;
  /** The program is in use, so there can be another session of it. */
  canAgain: boolean;
  onAgain: () => void;
  /** "Not finished", or for an older one "Edit" and "Done". */
  undoLabel: string;
  onUndo: () => void;
}

export function FinishedPanel(props: FinishedPanelProps) {
  const shown = useLatest(
    () => `summary ${props.session}`,
    (api, headers) =>
      api.GET('/v1/sessions/{id}/summary', { params: { path: { id: props.session } }, headers }),
    { source: props.latest },
  );
  return (
    <div class="panel finished" id="finished">
      <h2>Session finished</h2>
      <p id="fsummary">{summaryLine(shown().data, props.took)}</p>
      <Show
        when={shown().data}
        fallback={
          <p class="mute" id="fwait">
            <Switch fallback="The summary couldn’t be fetched. Try again in a while.">
              <Match when={shown().loading}>Adding it up…</Match>
              <Match when={shown().why === 'offline'}>
                No connection. What you did and the muscles worked come when there is one.
              </Match>
              <Match when={shown().why === 'login'}>
                Log in again to see what you did and the muscles worked.
              </Match>
            </Switch>
          </p>
        }
      >
        {(s) => <MuscleMap worked={s().worked} />}
      </Show>
      <Show when={props.next}>
        {(next) => (
          <p class="mute" id="fnext">
            Up next: {next()}
          </p>
        )}
      </Show>
      <div class="acts">
        <Show when={props.canAgain}>
          <button class="btn" id="again" onClick={() => props.onAgain()}>
            {props.againLabel}
          </button>
        </Show>
        <button class="btn" id="unfinish" onClick={() => props.onUndo()}>
          {props.undoLabel}
        </button>
      </div>
    </div>
  );
}
