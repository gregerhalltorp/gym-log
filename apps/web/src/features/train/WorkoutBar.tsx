// Always at the bottom during a workout: the rest, and what comes next. The timer's own bar
// stays away meanwhile.

import { useRest } from '@features/timer';
import { mmss } from '@trana/core/format';
import { Show } from 'solid-js';

export interface WorkoutBarProps {
  /** Seconds to rest for the exercise that's open; 0 when its program doesn't say. */
  rest: number;
  /** "Set 2 done", "Next exercise", "Finish". */
  label: string;
  disabled: boolean;
  onNext: () => void;
}

export function WorkoutBar(props: WorkoutBarProps) {
  const rest = useRest();
  return (
    <div id="wbar">
      <div class="wrap">
        <Show
          when={rest.state() !== 'off'}
          fallback={
            <Show when={props.rest}>
              <button id="rest" onClick={() => rest.start(props.rest)}>
                Rest {mmss(props.rest)}
              </button>
            </Show>
          }
        >
          <button
            id="rstop"
            class={{ over: rest.state() === 'done' }}
            aria-label="Stop the rest"
            onClick={rest.stop}
          >
            <span role="timer">{rest.state() === 'done' ? 'Rest done' : mmss(rest.left())}</span>
          </button>
          <button id="rmore" aria-label="30 seconds more" onClick={rest.more}>
            +30
          </button>
        </Show>
        <button id="next" class="main" disabled={props.disabled} onClick={() => props.onNext()}>
          {props.label}
        </button>
      </div>
    </div>
  );
}
