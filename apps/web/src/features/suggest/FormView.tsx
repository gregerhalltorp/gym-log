// The form. Shows a Form and reports changes; the rules are in form.ts.

import { EQUIPMENT, MUSCLES } from '@trana/core/data';
import { nice } from '@trana/core/format';
import { createSignal, For, Show } from 'solid-js';
import {
  DAYS,
  type Form,
  isActivity,
  KIT,
  LEVELS,
  MINUTES,
  MOST_WORDS,
  PHASE,
  SPLITS,
  WHAT,
} from './form';

/** Choose one. */
export function Pick<T extends string | number>(props: {
  id: string;
  label: string;
  choices: readonly (readonly [T, string])[];
  value: T;
  onPick: (v: T) => void;
  even?: boolean;
}) {
  return (
    <div
      class={['pick', { even: !!props.even }]}
      id={props.id}
      role="group"
      aria-label={props.label}
    >
      <For each={props.choices}>
        {([v, label]) => (
          <button
            data-v={v}
            aria-pressed={props.value === v ? 'true' : 'false'}
            onClick={() => props.onPick(v)}
          >
            {label}
          </button>
        )}
      </For>
    </div>
  );
}
/** Choose any number. */
function PickMany<T extends string>(props: {
  id: string;
  label: string;
  choices: readonly T[];
  value: readonly T[];
  onPick: (v: T[]) => void;
}) {
  return (
    <div class="pick" id={props.id} role="group" aria-label={props.label}>
      <For each={props.choices}>
        {(v) => (
          <button
            data-v={v}
            aria-pressed={props.value.includes(v) ? 'true' : 'false'}
            onClick={() =>
              props.onPick(
                props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v],
              )
            }
          >
            {nice(v)[0]!.toUpperCase() + nice(v).slice(1)}
          </button>
        )}
      </For>
    </div>
  );
}

/** What there is to train with. */
export function Kit(props: { form: Form; onChange: (part: Partial<Form>) => void }) {
  return (
    <>
      <Pick
        id="skit"
        label="Equipment"
        choices={KIT}
        value={props.form.kit}
        onPick={(kit) => props.onChange({ kit })}
      />
      <Show when={props.form.kit === 'some'}>
        <PickMany
          id="sequipment"
          label="What you have"
          choices={EQUIPMENT}
          value={props.form.equipment}
          onPick={(equipment) => props.onChange({ equipment })}
        />
      </Show>
    </>
  );
}

export interface FormViewProps {
  form: Form;
  onChange: (part: Partial<Form>) => void;
  onSubmit: () => void;
  loggedIn: boolean;
  /** Logging in. */
  busy: boolean;
  /** How many limits the person has. */
  limits: number;
  onLimits: () => void;
  problem: string;
}

export function FormView(props: FormViewProps) {
  const [more, setMore] = createSignal(!!props.form.focus.length || props.form.split !== 'any');
  return (
    <div class="ask" id="sform">
      <div>
        <h2>Make programs for me</h2>
        <p class="mute">You’ll see a suggestion first. Nothing changes until you say so.</p>
      </div>
      <div class="q">
        <h3>Days a week</h3>
        <Pick
          even
          id="sdays"
          label="Days a week"
          choices={DAYS}
          value={props.form.days}
          onPick={(days) => props.onChange({ days })}
        />
      </div>
      <div class="q">
        <h3>Minutes per workout</h3>
        <Pick
          even
          id="sminutes"
          label="Minutes per workout"
          choices={MINUTES}
          value={props.form.minutes}
          onPick={(minutes) => props.onChange({ minutes })}
        />
        <p class="mute">Warm-up included.</p>
      </div>
      <div class="q">
        <h3>What for?</h3>
        <Pick
          id="swhat"
          label="What for?"
          choices={WHAT}
          value={props.form.what}
          onPick={(what) => props.onChange({ what })}
        />
        <Show when={isActivity(props.form.what)}>
          <Pick
            id="sphase"
            label="Where in the season"
            choices={PHASE}
            value={props.form.phase}
            onPick={(phase) => props.onChange({ phase })}
          />
          <p class="mute">
            {props.form.phase === 'build'
              ? 'Before the season: gets you stronger.'
              : 'While you race: keeps your strength without tiring you.'}
          </p>
        </Show>
      </div>
      <div class="q">
        <h3>Your experience</h3>
        <Pick
          id="slevel"
          label="Your experience of strength training"
          choices={LEVELS}
          value={props.form.level}
          onPick={(level) => props.onChange({ level })}
        />
      </div>
      <div class="q">
        <h3>Equipment</h3>
        <Kit form={props.form} onChange={(part) => props.onChange(part)} />
      </div>
      <div class="q">
        <h3>Anything else?</h3>
        <textarea
          id="swishes"
          rows={4}
          maxlength={MOST_WORDS}
          aria-label="Anything else?"
          value={props.form.wishes}
          onInput={(e) => props.onChange({ wishes: e.currentTarget.value })}
        />
        <p class="mute">
          In your own words: exercises you like or hate, a sport, a race, how you want the week
          split.
        </p>
      </div>
      <div class="panel more">
        <button
          id="smore"
          aria-expanded={more() ? 'true' : 'false'}
          onClick={() => setMore((m) => !m)}
        >
          More choices <i>{more() ? '−' : '+'}</i>
        </button>
        <Show
          when={more()}
          fallback={<p class="mute">Muscles to give extra work, and how to split the week.</p>}
        >
          <div class="q">
            <h3>Extra work for</h3>
            <PickMany
              id="sfocus"
              label="Extra work for"
              choices={MUSCLES}
              value={props.form.focus}
              onPick={(focus) => props.onChange({ focus })}
            />
          </div>
          <div class="q">
            <h3>Split the week</h3>
            <Pick
              id="ssplit"
              label="Split the week"
              choices={SPLITS}
              value={props.form.split}
              onPick={(split) => props.onChange({ split })}
            />
          </div>
        </Show>
      </div>
      <div class="q">
        <p class="mute">
          {props.limits ? (
            <>
              Your{' '}
              <button class="inl" onClick={() => props.onLimits()}>
                {props.limits === 1 ? '1 limit' : `${props.limits} limits`}
              </button>{' '}
              and the exercises you’ve marked as hurting are taken into account.
            </>
          ) : (
            <>
              Something that hurts, or that you need to be careful with?{' '}
              <button class="inl" onClick={() => props.onLimits()}>
                Add it under Limits
              </button>{' '}
              first.
            </>
          )}
        </p>
        <Show when={props.problem}>
          <p class="warn" id="sproblem" role="alert">
            {props.problem}
          </p>
        </Show>
        <button
          class="btn pri big"
          id="ssubmit"
          disabled={props.busy}
          onClick={() => props.onSubmit()}
        >
          {props.busy
            ? 'Logging in…'
            : props.loggedIn
              ? 'Suggest programs'
              : 'Log in with Google to go on'}
        </button>
        <Show when={!props.loggedIn}>
          <p class="mute">You need an account for this. What you’ve filled in is kept.</p>
        </Show>
      </div>
    </div>
  );
}
