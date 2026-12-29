// One slot of a program: exercise, sets, reps, rest, hint, and move/remove buttons.
// Display only; every change goes out through a callback.

import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import type { SlotForm } from './editor';

export type SlotField = 'sets' | 'reps' | 'rest' | 'hint';

export interface SlotEditorProps {
  slot: SlotForm;
  first: boolean;
  last: boolean;
  /** The exercise's name. */
  name: string;
  /** "Avoid: hanging"; empty when there's nothing to watch out for. */
  warning: string;
  /** A better exercise, when this one should be avoided. */
  swap: { id: string; name: string } | null;
  onSwap: (id: string) => void;
  /** The list to pick another exercise from, while it's open. */
  picker: JSX.Element | null;
  /** Open or close that list. */
  onPicking: () => void;
  onField: (field: SlotField, value: string) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}

export function SlotEditor(props: SlotEditorProps) {
  const field = (name: SlotField) => (e: InputEvent & { currentTarget: HTMLInputElement }) =>
    props.onField(name, e.currentTarget.value);
  return (
    <div class="pex">
      <div class="slotex">
        <b id={`pn-${props.slot.id}`}>{props.name}</b>
        <button
          class="btn"
          data-a="pick"
          aria-expanded={props.picker ? 'true' : 'false'}
          onClick={() => props.onPicking()}
        >
          {props.picker ? 'Cancel' : 'Change'}
        </button>
      </div>
      <Show when={props.warning}>
        <div class="warn">{props.warning}</div>
        <Show when={props.swap}>
          {(s) => (
            <div>
              <button class="btn" data-a="swap" onClick={() => props.onSwap(s().id)}>
                Swap to {s().name}
              </button>
            </div>
          )}
        </Show>
      </Show>
      {props.picker}
      <div class="pg">
        <label class="lab">
          Sets
          <input
            id={`ps-${props.slot.id}`}
            inputmode="numeric"
            value={props.slot.sets}
            onInput={field('sets')}
          />
        </label>
        <label class="lab">
          Reps or time
          <input id={`pr-${props.slot.id}`} value={props.slot.reps} onInput={field('reps')} />
        </label>
        <label class="lab">
          Rest
          <input id={`pt-${props.slot.id}`} value={props.slot.rest} onInput={field('rest')} />
        </label>
      </div>
      <label class="lab">
        Hint
        <input
          id={`ph-${props.slot.id}`}
          value={props.slot.hint}
          placeholder="Optional, e.g. move up when 3 × 12 is easy"
          onInput={field('hint')}
        />
      </label>
      <div class="acts">
        <button class="btn" data-a="up" disabled={props.first} onClick={() => props.onMove(-1)}>
          Move up
        </button>
        <button class="btn" data-a="down" disabled={props.last} onClick={() => props.onMove(1)}>
          Move down
        </button>
        <button class="btn" data-a="rm" onClick={() => props.onRemove()}>
          Remove
        </button>
      </div>
    </div>
  );
}
