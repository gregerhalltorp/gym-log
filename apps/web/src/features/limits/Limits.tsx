// Limits screen (Program → Limits): what to be careful with or avoid, and the exercises
// marked as hurting or working. Changes are saved at once. Rules are in @shared/limits.

import './limits.css';
import type { AppContext, Slice } from '@shared/context';
import { exerciseList, JOINTS } from '@trana/core/data';
import { nice, today } from '@trana/core/format';
import {
  JOINT_POSITIONS,
  limitKey,
  limitLabel,
  positionLabel,
  removeLimit,
  setLimit,
  suggestion,
} from '@trana/core/limits';
import type { Data, Exercise, Joint, Limit, LimitLevel, Position } from '@trana/core/types';
import { createMemo, createSignal, For, Show } from 'solid-js';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  /** The joint whose questions are open. */
  const [joint, setJoint] = createSignal<Joint | null>(null);

  const limits = () => data().limits ?? [];
  const limitOn = (on: Limit['on']) => limits().find((l) => limitKey(l.on) === limitKey(on));
  /** Change one limit, found by what it's on. */
  function change(on: Limit['on'], fn: (l: Limit) => void): void {
    ctx.update((d) => {
      const l = d.limits?.find((x) => limitKey(x.on) === limitKey(on));
      if (l) fn(l);
    });
  }

  /** A few exercises to recognise something by. */
  const examples = (has: (x: Exercise) => boolean) =>
    exerciseList(data())
      .filter(has)
      .slice(0, 3)
      .map((x) => x.name)
      .join(', ');

  /** "Fine", "Careful" or "Avoid" for one position or joint. */
  function Choice(props: { on: Limit['on']; name: string; examples: string }) {
    const level = () => limitOn(props.on)?.level ?? null;
    const option = (value: LimitLevel | null, label: string) => (
      <button
        data-l={value ?? 'fine'}
        aria-pressed={level() === value ? 'true' : 'false'}
        onClick={() =>
          ctx.update((d) => {
            if (value) setLimit(d, props.on, value);
            else removeLimit(d, props.on);
          })
        }
      >
        {label}
      </button>
    );
    return (
      <div class="lchoice" data-k={limitKey(props.on)}>
        <div>
          <b>{props.name}</b>
          <Show when={props.examples}>
            <span class="mute">{props.examples}</span>
          </Show>
        </div>
        <div class="levels">
          {option(null, 'Fine')}
          {option('careful', 'Careful')}
          {option('avoid', 'Avoid')}
        </div>
      </div>
    );
  }

  function LimitCard(props: { limit: Limit }) {
    const l = () => props.limit;
    const over = () => {
      const until = l().until;
      return !!until && until < today();
    };
    return (
      <div class="pex" data-limit={limitKey(l().on)}>
        <div class="lhead">
          <b>{limitLabel(l().on)}</b>
          <span class={['llevel', l().level]}>{l().level === 'avoid' ? 'Avoid' : 'Careful'}</span>
        </div>
        <Show when={over()}>
          <div class="over">
            <p>Does this still apply?</p>
            <div class="acts">
              <button
                class="btn"
                data-a="still"
                onClick={() =>
                  change(l().on, (x) => {
                    delete x.until;
                  })
                }
              >
                Yes, keep it
              </button>
              <button
                class="btn"
                data-a="gone"
                onClick={() => ctx.update((d) => removeLimit(d, l().on))}
              >
                No, remove it
              </button>
            </div>
          </div>
        </Show>
        <label class="lab">
          Note
          <input
            value={l().note}
            placeholder="Optional, e.g. fine once warm"
            onChange={(e) => {
              const v = e.currentTarget.value;
              change(l().on, (x) => {
                x.note = v;
              });
            }}
          />
        </label>
        <label class="lab">
          Ask me again after
          <input
            type="date"
            value={l().until ?? ''}
            onChange={(e) => {
              const v = e.currentTarget.value;
              change(l().on, (x) => {
                if (v) x.until = v;
                else delete x.until;
              });
            }}
          />
        </label>
        <div class="acts">
          <button
            class="btn"
            data-a="level"
            onClick={() =>
              change(l().on, (x) => {
                x.level = x.level === 'avoid' ? 'careful' : 'avoid';
              })
            }
          >
            Change to {l().level === 'avoid' ? '“careful”' : '“avoid”'}
          </button>
          <button
            class="btn"
            data-a="rmlimit"
            onClick={() => ctx.update((d) => removeLimit(d, l().on))}
          >
            Remove
          </button>
        </div>
      </div>
    );
  }

  function Marked(props: { feels: 'hurts' | 'works'; title: string }) {
    const list = createMemo(() =>
      exerciseList(data(), { includeArchived: true }).filter((x) => x.feels === props.feels),
    );
    return (
      <Show when={list().length}>
        <h3 class="sub">{props.title}</h3>
        <ul class="marked" data-marked={props.feels}>
          <For each={list()} keyed={(x) => x.id}>
            {(x) => (
              <li>
                {x().name}
                <button
                  class="btn"
                  aria-label={`Clear ${x().name}`}
                  onClick={() =>
                    ctx.update((d) => {
                      const e = d.exercises[x().id];
                      if (e) delete e.feels;
                    })
                  }
                >
                  Clear
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    );
  }

  function LimitsView() {
    const suggested = createMemo(() => suggestion(data()));
    const answer = (p: Position, level: LimitLevel | null) =>
      ctx.update((d) => {
        if (level) setLimit(d, { position: p }, level);
        else d.settings.notLimits = [...(d.settings.notLimits ?? []), p];
      });
    return (
      <>
        <p>
          Tell the app what hurts, and it steers around it. This isn’t medical advice: see a
          professional if something keeps hurting or gets worse.
        </p>
        <Show when={suggested()}>
          {(s) => (
            <div class="panel" id="suggested">
              <p>
                You’ve marked {s().names.join(' and ')} as hurting. They share one thing:{' '}
                <b>{positionLabel(s().position)}</b>. Watch out for it in general?
              </p>
              <div class="acts">
                <button
                  class="btn"
                  data-a="careful"
                  onClick={() => answer(s().position, 'careful')}
                >
                  Be careful
                </button>
                <button class="btn" data-a="avoid" onClick={() => answer(s().position, 'avoid')}>
                  Avoid it
                </button>
                <button class="btn" data-a="no" onClick={() => answer(s().position, null)}>
                  No
                </button>
              </div>
            </div>
          )}
        </Show>

        <h2>Your limits</h2>
        <For
          each={limits()}
          keyed={(l) => limitKey(l.on)}
          fallback={
            <p class="mute" id="nolimits">
              None yet.
            </p>
          }
        >
          {(l) => <LimitCard limit={l()} />}
        </For>

        <h2>Where does it hurt?</h2>
        <div class="filt" id="joints">
          <For each={JOINTS}>
            {(j) => (
              <button
                data-j={j}
                aria-pressed={joint() === j ? 'true' : 'false'}
                onClick={() => setJoint((c) => (c === j ? null : j))}
              >
                {nice(j)}
              </button>
            )}
          </For>
        </div>
        <Show when={joint()}>
          {(j) => (
            <div class="panel" id="questions">
              <p>How are these for you?</p>
              <For each={JOINT_POSITIONS[j()]}>
                {(p) => (
                  <Choice
                    on={{ position: p }}
                    name={limitLabel({ position: p })}
                    examples={examples((x) => !!x.positions?.includes(p))}
                  />
                )}
              </For>
              <Choice
                on={{ joint: j() }}
                name={`Anything that strains the ${nice(j())}`}
                examples="If you’re not sure which position it is. Avoid leaves out what strains it most; milder exercises are marked, so you can try them"
              />
            </div>
          )}
        </Show>

        <h2>Exercises you’ve marked</h2>
        <p class="mute">
          These count for more than your limits. Mark more in Train or under Exercises.
        </p>
        <Marked feels="hurts" title="Hurt" />
        <Marked feels="works" title="Work for you" />
      </>
    );
  }

  return { View: LimitsView };
}
