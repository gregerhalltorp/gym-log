// One set: weight (if the exercise logs weight) × reps, seconds or metres.
// What to aim for, from last time, shows as placeholders.

import { fmtNum, unitLabel, weightLabel } from '@trana/core/format';
import type { LoggedSet } from '@trana/core/types';
import { Show } from 'solid-js';
import type { SetText } from './form';
import type { PreparedExercise } from './session';

export interface SetRowProps {
  entryIndex: number;
  index: number;
  locked: boolean;
  set: SetText;
  exercise: PreparedExercise | undefined;
  hint: LoggedSet;
  onInput: (field: 'w' | 'r', text: string) => void;
  /** The weight field was left with another weight than it had. */
  onWeightDone: () => void;
}

export function SetRow(props: SetRowProps) {
  const unit = () => unitLabel(props.exercise);
  let before = ''; // the weight when its field got focus
  const weighted = () => props.exercise?.weighted !== false;
  return (
    <div class={['set', { nw: !weighted() }]}>
      <span class="n">{props.index + 1}</span>
      <Show when={weighted()}>
        <label class="f">
          <input
            inputmode="decimal"
            disabled={props.locked}
            id={`w-${props.entryIndex}-${props.index}`}
            aria-label={`Set ${props.index + 1} weight`}
            placeholder={fmtNum(props.hint.w)}
            value={props.set.w}
            onFocus={(e) => {
              before = e.currentTarget.value;
            }}
            onInput={(e) => props.onInput('w', e.currentTarget.value)}
            onBlur={(e) => {
              if (e.currentTarget.value !== before) props.onWeightDone();
            }}
          />
          <i>{weightLabel(props.exercise)}</i>
        </label>
        <span class="x">×</span>
      </Show>
      <label class="f">
        <input
          inputmode="decimal"
          disabled={props.locked}
          id={`r-${props.entryIndex}-${props.index}`}
          aria-label={`Set ${props.index + 1} ${unit()}`}
          placeholder={fmtNum(props.hint.r)}
          value={props.set.r}
          onInput={(e) => props.onInput('r', e.currentTarget.value)}
        />
        <i>{unit()}</i>
      </label>
    </div>
  );
}
