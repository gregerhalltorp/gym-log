// Shown above the cards of a finished session: a short summary, the muscles worked,
// what's up next, and starting another session of the same program. Display only.

import { MuscleMap } from '@features/muscles';
import type { Loads } from '@trana/core/muscle-load';
import { Show } from 'solid-js';

export interface FinishedPanelProps {
  summary: string;
  /** What was actually done, for the muscle map. */
  loads: Loads;
  /** Name of the program up next, if there is one. */
  next: string | null;
  /** Label for starting another session, e.g. "Start a new session". */
  againLabel: string;
  onAgain: () => void;
  /** "Not finished", or for an older one "Edit" and "Done". */
  undoLabel: string;
  onUndo: () => void;
}

export function FinishedPanel(props: FinishedPanelProps) {
  return (
    <div class="panel finished" id="finished">
      <h2>Session finished</h2>
      <p id="fsummary">{props.summary}</p>
      <MuscleMap loads={props.loads} />
      <Show when={props.next}>
        {(next) => (
          <p class="mute" id="fnext">
            Up next: {next()}
          </p>
        )}
      </Show>
      <div class="acts">
        <button class="btn" id="again" onClick={() => props.onAgain()}>
          {props.againLabel}
        </button>
        <button class="btn" id="unfinish" onClick={() => props.onUndo()}>
          {props.undoLabel}
        </button>
      </div>
    </div>
  );
}
