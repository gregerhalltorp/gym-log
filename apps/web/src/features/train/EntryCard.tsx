// One exercise in the session: target, exercise picker, last time, sets, note and actions.
// Presentational: every change goes out through a callback.

import type { Latest } from '@features/latest';
import { ExerciseProgress } from '@features/progress';
import { dateLabel, mmss, restSeconds, summarize } from '@trana/core/format';
import { createSignal, For, Show } from 'solid-js';
import { type EntryForm, hint } from './form';
import { SetRow } from './SetRow';
import type { LastTime, PreparedExercise, PreparedSlot } from './session';

export interface PickerOption {
  id: string;
  label: string;
}

export interface EntryCardProps {
  index: number;
  /** The workout is finished: only for looking at. */
  locked: boolean;
  entry: EntryForm;
  /** False for an old workout of a program that isn't in use any more. */
  inUse: boolean;
  slot: PreparedSlot | undefined;
  exercise: PreparedExercise | undefined;
  /** It's been marked as hurting. */
  hurts: boolean;
  /** Another, for tests. */
  latest?: Latest;
  last: LastTime | null;
  /** The server has never said, so there may well be a last time. */
  noAnswer: boolean;
  /** Exercises to choose from in this slot; empty when there's no choice. */
  options: PickerOption[];
  /** "Careful: hanging"; empty when there's nothing to watch out for. */
  warning: string;
  /** Mark the exercise as hurting, or take that back. */
  onHurt: (hurts: boolean) => void;
  onSet: (set: number, field: 'w' | 'r', text: string) => void;
  /** A set's weight was changed (called when its field is left, not while typing). */
  onWeightDone: (set: number) => void;
  onNote: (text: string) => void;
  onPick: (exerciseId: string) => void;
  onAddSet: () => void;
  onRemoveSet: () => void;
  onSkip: (skipped: boolean) => void;
  onUseLast: () => void;
  onRest: (seconds: number) => void;
}

/** Alternatives shown before "Show all", besides the planned exercise. */
const CLOSEST = 8;

export function EntryCard(props: EntryCardProps) {
  const [showProgress, setShowProgress] = createSignal(false);
  const [all, setAll] = createSignal(false);
  const long = () => !all() && props.options.length > CLOSEST + 1;
  /** The planned exercise and its closest alternatives, always with the one chosen. */
  const shownOptions = () =>
    long()
      ? props.options.filter((o, i) => i <= CLOSEST || o.id === props.entry.exercise)
      : props.options;
  function pick(select: HTMLSelectElement): void {
    if (select.value !== 'all') {
      props.onPick(select.value);
      return;
    }
    setAll(true);
    select.value = props.entry.exercise;
  }
  const name = () => props.exercise?.name ?? props.entry.name;
  const target = () =>
    props.slot
      ? `${props.slot.sets} × ${props.slot.reps}${props.slot.rest ? ` · rest ${props.slot.rest}` : ''}`
      : props.inUse
        ? 'Not in the program'
        : '';
  const rest = () => (props.slot ? restSeconds(props.slot.rest) : 0);

  return (
    <Show
      when={!props.entry.skipped}
      fallback={
        <div class="card skipped" data-e={props.index}>
          <h3>{name()}</h3>
          <div class="tgt">{target()}</div>
          <div class="acts">
            <span class="mute">Skipped</span>
            <Show when={!props.locked}>
              <button class="btn" data-a="unskip" onClick={() => props.onSkip(false)}>
                Undo
              </button>
            </Show>
          </div>
        </div>
      }
    >
      <div class="card" data-e={props.index}>
        <h3>{name()}</h3>
        <div class="tgt">{target()}</div>
        <Show when={props.slot?.hint}>{(text) => <div class="hint">{text()}</div>}</Show>
        <Show when={props.warning}>
          <div class="warn">
            {props.warning}
            <Show when={props.hurts}>
              {' '}
              <button class="undo" data-a="unhurt" onClick={() => props.onHurt(false)}>
                Undo
              </button>
            </Show>
          </div>
        </Show>
        <Show when={props.options.length > 1}>
          <label class="pick">
            <span>Exercise</span>
            <select
              id={`x-${props.index}`}
              disabled={props.locked}
              onChange={(e) => pick(e.currentTarget)}
            >
              <For each={shownOptions()}>
                {(o) => (
                  <option value={o.id} selected={o.id === props.entry.exercise}>
                    {o.label}
                  </option>
                )}
              </For>
              <Show when={long()}>
                <option value="all">Show all {props.options.length}…</option>
              </Show>
            </select>
          </label>
        </Show>
        <div class="last">
          <Show
            when={props.last}
            fallback={
              props.noAnswer
                ? 'Last time shows when there’s a connection'
                : 'No earlier sessions logged'
            }
          >
            {(last) => (
              <>
                Last time, {dateLabel(last().date)}:{' '}
                <strong>{summarize(last(), props.exercise)}</strong>
                <Show when={last().note}>
                  {' '}
                  · <em>{last().note}</em>
                </Show>
              </>
            )}
          </Show>
        </div>
        <Show when={props.last}>
          <button
            class="undo"
            data-a="progress"
            aria-expanded={showProgress() ? 'true' : 'false'}
            onClick={() => setShowProgress((s) => !s)}
          >
            {showProgress() ? 'Hide progress' : 'Show progress'}
          </button>
          <Show when={showProgress()}>
            <ExerciseProgress exercise={props.entry.exercise} latest={props.latest} />
          </Show>
        </Show>
        <div class="sets">
          <For each={props.entry.sets}>
            {(set, i) => (
              <SetRow
                entryIndex={props.index}
                index={i()}
                locked={props.locked}
                set={set}
                exercise={props.exercise}
                hint={hint(props.last, i())}
                onInput={(field, text) => props.onSet(i(), field, text)}
                onWeightDone={() => props.onWeightDone(i())}
              />
            )}
          </For>
        </div>
        <Show when={!props.locked || props.entry.note}>
          <input
            class="note"
            disabled={props.locked}
            id={`n-${props.index}`}
            aria-label={`Note for ${name()}`}
            placeholder="Note"
            value={props.entry.note}
            onInput={(e) => props.onNote(e.currentTarget.value)}
          />
        </Show>
        <div class="acts">
          <Show when={!props.locked}>
            <Show when={props.last && props.exercise?.weighted !== false}>
              <button class="btn" data-a="copy" onClick={() => props.onUseLast()}>
                Use last weights
              </button>
            </Show>
            <button class="btn" data-a="add" onClick={() => props.onAddSet()}>
              + Set
            </button>
            <Show when={props.entry.sets.length > 1}>
              <button class="btn" data-a="del" onClick={() => props.onRemoveSet()}>
                − Set
              </button>
            </Show>
            <Show when={rest()}>
              <button class="btn pri" data-a="rest" onClick={() => props.onRest(rest())}>
                Rest {mmss(rest())}
              </button>
            </Show>
            <button class="btn" data-a="skip" onClick={() => props.onSkip(true)}>
              Skip
            </button>
          </Show>
          <Show when={props.exercise && !props.hurts}>
            <button class="btn" data-a="hurt" onClick={() => props.onHurt(true)}>
              This hurt
            </button>
          </Show>
        </div>
      </div>
    </Show>
  );
}
