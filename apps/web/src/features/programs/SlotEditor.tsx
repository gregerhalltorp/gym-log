// One exercise in a program: a line, or open with its sets, reps and rest. Display only; every
// change goes out through a callback.

import type { JSX } from '@solidjs/web';
import type { Slot } from '@trana/core/types';
import { createSignal, Show } from 'solid-js';

export interface SlotEditorProps {
  slot: Slot;
  index: number;
  last: boolean;
  open: boolean;
  /** Open it, or close it. */
  onOpen: () => void;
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
  onChange: (change: Partial<Slot>) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}
const MOST_SETS = 50;

export function SlotEditor(props: SlotEditorProps) {
  return (
    <div class={['slot', { open: props.open }]} data-slot={props.slot.id}>
      <h3>
        <button
          class="line"
          data-a="open"
          aria-expanded={props.open ? 'true' : 'false'}
          onClick={() => props.onOpen()}
        >
          <span>{props.name}</span>
          <Show when={!props.open}>
            <small>
              <Show when={props.warning}>
                <b class="warn">{props.warning.split(':')[0]}</b>{' '}
              </Show>
              {props.slot.sets} × {props.slot.reps}
            </small>
          </Show>
        </button>
      </h3>
      <Show when={props.open}>
        <Opened {...props} />
      </Show>
    </div>
  );
}

function Opened(props: SlotEditorProps) {
  const [moving, setMoving] = createSignal(false);
  const [hint, setHint] = createSignal(false);
  const sets = (n: number) => props.onChange({ sets: n });
  return (
    <div class="under">
      <Show when={props.warning}>
        <div class="warn">{props.warning}</div>
        <Show when={props.swap}>
          {(s) => (
            <button class="btn wide" data-a="swap" onClick={() => props.onSwap(s().id)}>
              Swap to {s().name}
            </button>
          )}
        </Show>
      </Show>
      <div class="sets">
        Sets
        <span>
          <button
            data-a="less"
            aria-label="One set less"
            disabled={props.slot.sets <= 1}
            onClick={() => sets(props.slot.sets - 1)}
          >
            −
          </button>
          <b id={`ps-${props.index}`}>{props.slot.sets}</b>
          <button
            data-a="more"
            aria-label="One set more"
            disabled={props.slot.sets >= MOST_SETS}
            onClick={() => sets(props.slot.sets + 1)}
          >
            +
          </button>
        </span>
      </div>
      <div class="two">
        <label class="lab">
          Reps or time
          <input
            id={`pr-${props.index}`}
            value={props.slot.reps}
            onInput={(e) => props.onChange({ reps: e.currentTarget.value })}
          />
        </label>
        <label class="lab">
          Rest
          <input
            id={`pt-${props.index}`}
            value={props.slot.rest}
            onInput={(e) => props.onChange({ rest: e.currentTarget.value })}
          />
        </label>
      </div>
      <Show when={hint() || props.slot.hint}>
        <label class="lab">
          Hint
          <input
            id={`ph-${props.index}`}
            value={props.slot.hint}
            placeholder="E.g. move up when 3 × 12 is easy"
            onInput={(e) => {
              setHint(true); // stays when it's emptied
              props.onChange({ hint: e.currentTarget.value });
            }}
          />
        </label>
      </Show>
      <Show
        when={moving()}
        fallback={
          <div class="words">
            <button
              data-a="pick"
              aria-expanded={props.picker ? 'true' : 'false'}
              onClick={() => props.onPicking()}
            >
              {props.picker ? 'Keep this one' : 'Swap'}
            </button>
            <button data-a="move" onClick={() => setMoving(true)}>
              Move
            </button>
            <Show when={!hint() && !props.slot.hint}>
              <button data-a="hint" onClick={() => setHint(true)}>
                Hint
              </button>
            </Show>
            <button data-a="rm" onClick={() => props.onRemove()}>
              Remove
            </button>
          </div>
        }
      >
        <div class="words">
          <button data-a="up" disabled={props.index === 0} onClick={() => props.onMove(-1)}>
            Move up
          </button>
          <button data-a="down" disabled={props.last} onClick={() => props.onMove(1)}>
            Move down
          </button>
          <button data-a="moved" onClick={() => setMoving(false)}>
            Done
          </button>
        </div>
      </Show>
      {props.picker}
    </div>
  );
}
