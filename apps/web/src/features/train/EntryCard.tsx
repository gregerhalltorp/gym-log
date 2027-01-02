// One exercise in the session: a line in the list, or open with its sets. Of the sets, the one
// being done has plus and minus; the others are lines. Display only: every change goes out
// through a callback.

import type { Latest } from '@features/latest';
import { ExerciseProgress } from '@features/progress';
import { dateLabel, fmtNum, summarize, unitLabel, weightLabel } from '@trana/core/format';
import { WEIGHT_STEPS } from '@trana/core/weight-step';
import { createSignal, For, Show } from 'solid-js';
import type { EntryForm } from './form';
import { Stepper } from './Stepper';
import type { LastTime, PreparedExercise, PreparedSlot } from './session';
import { countStep, inShort, isDone, setsText, shownSet, startFrom, stepped } from './sets';

export interface PickerOption {
  id: string;
  label: string;
}

export interface EntryCardProps {
  index: number;
  /** The workout is finished: only for looking at. */
  locked: boolean;
  open: boolean;
  /** Open it, or close it. */
  onOpen: () => void;
  /** The set being done; null when none is. */
  set: number | null;
  onPickSet: (set: number) => void;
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
  /** How much one tap changes the weight, in kg. */
  step: number;
  onStep: (kg: number) => void;
  onNote: (text: string) => void;
  onPick: (exerciseId: string) => void;
  onAddSet: () => void;
  onRemoveSet: () => void;
  onSkip: (skipped: boolean) => void;
}

/** Alternatives shown before "Show all", besides the planned exercise. */
const CLOSEST = 8;

export function EntryCard(props: EntryCardProps) {
  const name = () => props.exercise?.name ?? props.entry.name;
  return (
    <div class={['entry', { open: props.open, skipped: props.entry.skipped }]} data-e={props.index}>
      <div class="ehead">
        <h3>
          <button
            data-a="open"
            aria-expanded={props.open ? 'true' : 'false'}
            disabled={props.entry.skipped}
            onClick={() => props.onOpen()}
          >
            {name()}
          </button>
        </h3>
        <Show when={!props.open}>
          <div class="short">
            <Show
              when={props.entry.skipped}
              fallback={
                <>
                  <Show when={props.warning}>
                    <b class="warn">{props.warning.split(':')[0]}</b>{' '}
                  </Show>
                  {inShort(props.entry, props.exercise, props.slot)}
                </>
              }
            >
              Skipped
              <Show when={!props.locked}>
                {' '}
                <button class="undo" data-a="unskip" onClick={() => props.onSkip(false)}>
                  Undo
                </button>
              </Show>
            </Show>
          </div>
        </Show>
      </div>
      <Show when={props.open && !props.entry.skipped}>
        <Opened {...props} />
      </Show>
    </div>
  );
}

function Opened(props: EntryCardProps) {
  const name = () => props.exercise?.name ?? props.entry.name;
  const [more, setMore] = createSignal(false);
  const [note, setNote] = createSignal(false);
  const [all, setAll] = createSignal(false);
  const [showProgress, setShowProgress] = createSignal(false);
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
  const target = () =>
    props.slot
      ? `${props.slot.sets} × ${props.slot.reps}${props.slot.rest ? `, rest ${props.slot.rest}` : ''}`
      : props.inUse
        ? 'Not in the program'
        : '';
  const weighted = () => props.exercise?.weighted !== false;
  const from = (i: number) => {
    const start = startFrom(props.entry, i, props.last, props.slot);
    return weighted() ? start : { ...start, w: '' };
  };
  const steps = (): readonly number[] =>
    WEIGHT_STEPS.some((n) => n === props.step)
      ? WEIGHT_STEPS
      : [...WEIGHT_STEPS, props.step].toSorted((a, b) => a - b);

  function Progress() {
    return (
      <Show when={props.last}>
        <button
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
    );
  }

  return (
    <div class="ebody">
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
              Last time, {dateLabel(last().date)}{' '}
              <strong>{summarize(last(), props.exercise)}</strong>
              <Show when={last().note}>
                <em>{last().note}</em>
              </Show>
            </>
          )}
        </Show>
      </div>
      <div class="sets">
        <For each={props.entry.sets}>
          {(set, i) => (
            <Show
              when={props.set === i()}
              fallback={
                <button
                  class={['set', { done: isDone(set) }]}
                  data-s={i()}
                  disabled={props.locked}
                  aria-label={`Set ${i() + 1}`}
                  onClick={() => props.onPickSet(i())}
                >
                  <span class="n">{i() + 1}</span>
                  {/* In a finished workout, what would have been next looks like it was logged. */}
                  {setsText(
                    [isDone(set) || props.locked ? set : shownSet(set, from(i()))],
                    props.exercise,
                  ) || '–'}
                </button>
              }
            >
              <div class="set now" data-s={i()}>
                <Show when={weighted()}>
                  <Stepper
                    id={`w-${props.index}-${i()}`}
                    what="weight"
                    unit={weightLabel(props.exercise)}
                    value={set.w}
                    from={from(i()).w}
                    onInput={(text) => props.onSet(i(), 'w', text)}
                    onStep={(d) =>
                      props.onSet(i(), 'w', stepped(shownSet(set, from(i())).w, d * props.step))
                    }
                  />
                </Show>
                <Stepper
                  id={`r-${props.index}-${i()}`}
                  what={unitLabel(props.exercise)}
                  unit={unitLabel(props.exercise)}
                  value={set.r}
                  from={from(i()).r}
                  onInput={(text) => props.onSet(i(), 'r', text)}
                  onStep={(d) =>
                    props.onSet(
                      i(),
                      'r',
                      stepped(shownSet(set, from(i())).r, d * countStep(props.exercise)),
                    )
                  }
                />
              </div>
            </Show>
          )}
        </For>
      </div>
      <Show when={props.locked ? props.entry.note : note() || props.entry.note}>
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
      <Show
        when={!props.locked}
        fallback={
          <div class="more">
            <Progress />
          </div>
        }
      >
        <div class="eacts">
          <button data-a="add" onClick={() => props.onAddSet()}>
            Add a set
          </button>
          <Show when={props.options.length > 1}>
            {/* The list lies over the word, so one tap opens the phone's own. */}
            <label class="swap">
              Swap
              <select
                id={`x-${props.index}`}
                aria-label="Swap to another exercise"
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
          <Show when={!props.entry.note}>
            <button
              data-a="note"
              aria-expanded={note() ? 'true' : 'false'}
              onClick={() => setNote((n) => !n)}
            >
              Note
            </button>
          </Show>
          <button
            data-a="more"
            aria-expanded={more() ? 'true' : 'false'}
            onClick={() => setMore((m) => !m)}
          >
            {more() ? 'Less' : 'More'}
          </button>
        </div>
        <Show when={more()}>
          <div class="more">
            <Progress />
            <Show when={weighted()}>
              <label class="stepby">
                Each tap changes the weight by
                <select
                  data-a="step"
                  value={String(props.step)}
                  onChange={(e) => props.onStep(Number(e.currentTarget.value))}
                >
                  <For each={steps()}>
                    {(n) => (
                      <option value={String(n)} selected={n === props.step}>
                        {fmtNum(n)} kg
                      </option>
                    )}
                  </For>
                </select>
              </label>
            </Show>
            <Show when={props.entry.sets.length > 1}>
              <button data-a="del" onClick={() => props.onRemoveSet()}>
                Remove the last set
              </button>
            </Show>
            <button data-a="skip" onClick={() => props.onSkip(true)}>
              Skip this exercise
            </button>
            <Show when={props.exercise && !props.hurts}>
              <button class="hurt" data-a="hurt" onClick={() => props.onHurt(true)}>
                This hurt
              </button>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}
