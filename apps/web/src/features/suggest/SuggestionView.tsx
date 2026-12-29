// The suggestion: the programs, the week's muscles, and what to do with it.

import { MuscleMap } from '@features/muscles';
import { muscleLoads, plannedWork } from '@trana/core/muscle-load';
import {
  type GeneratedProgram,
  PROFILES,
  programMinutes,
  repsText,
  restText,
  warmupMinutes,
} from '@trana/core/programs';
import type { Data } from '@trana/core/types';
import { createMemo, createSignal, For, Show } from 'solid-js';
import type { Suggestion } from './asking';

export interface SuggestionViewProps {
  data: Data;
  suggestion: Suggestion;
  problem: string;
  onUse: (keepOld: boolean) => void;
  onAgain: (comment: string) => void;
  onDiscard: () => void;
}

export function SuggestionView(props: SuggestionViewProps) {
  const [open, setOpen] = createSignal<number | null>(0);
  const [keepOld, setKeepOld] = createSignal(false);
  const [comment, setComment] = createSignal('');
  const answer = () => props.suggestion.answer;
  const bank = () => props.data.exercises;
  const name = (id: string) => bank()[id]?.name ?? id;
  const loads = createMemo(() =>
    muscleLoads(
      props.data,
      plannedWork(
        props.data,
        answer().programs.flatMap((p) => p.slots),
      ),
    ),
  );
  const hasOld = () => Object.values(props.data.programs).some((p) => !p.archived);

  function Slots(p: { program: GeneratedProgram }) {
    return (
      <ol>
        <For each={p.program.slots}>
          {(s, i) => {
            const x = bank()[s.exercise];
            const next = p.program.slots[i() + 1];
            const rest = restText(s.rest, next && bank()[next.exercise]);
            return (
              <li>
                <b>{name(s.exercise)}</b>
                <span>
                  {s.sets} × {x ? repsText(s, x) : `${s.from}–${s.to}`}
                </span>
                <small>{s.why}</small>
                <small>{s.rest ? `rest ${rest}` : rest}</small>
              </li>
            );
          }}
        </For>
      </ol>
    );
  }

  return (
    <div class="ask" id="ssuggestion">
      <div>
        <h2>A suggestion for you</h2>
        <p id="ssummary">{answer().summary}</p>
        <Show when={props.suggestion.request.purpose}>
          {(p) => <p>{PROFILES[p().activity].advice}</p>}
        </Show>
        <Show when={answer().missing.length}>
          <div class="panel" id="smissing">
            <b>Couldn’t do everything</b>
            <ul>
              <For each={answer().missing}>{(m) => <li>{m}</li>}</For>
            </ul>
          </div>
        </Show>
        <p class="mute">
          Made by Claude, an AI, and checked by the app against your limits, equipment and time. It
          can still be wrong for you.
        </p>
      </div>
      <For each={answer().programs}>
        {(p, i) => (
          <div class="panel sprog">
            <button
              aria-expanded={open() === i() ? 'true' : 'false'}
              onClick={() => setOpen((o) => (o === i() ? null : i()))}
            >
              <b>{p.name}</b>
              <span class="mute">
                about{' '}
                {programMinutes(bank(), p.slots) + warmupMinutes(props.suggestion.request.minutes)}{' '}
                min
              </span>
              <i>{open() === i() ? '−' : '+'}</i>
            </button>
            <Show
              when={open() === i()}
              fallback={<p>{p.slots.map((s) => name(s.exercise)).join(', ')}</p>}
            >
              <Slots program={p} />
            </Show>
          </div>
        )}
      </For>
      <div class="panel" id="smuscles">
        <h3>The week’s muscles</h3>
        <MuscleMap week loads={loads()} />
      </div>
      <div class="panel">
        <Show when={hasOld()}>
          <h3>Your programs now</h3>
          <label class="chk">
            <input
              type="radio"
              name="sold"
              checked={!keepOld()}
              onChange={() => setKeepOld(false)}
            />
            Put them away (archived, not deleted)
          </label>
          <label class="chk">
            <input
              type="radio"
              name="sold"
              id="skeep"
              checked={keepOld()}
              onChange={() => setKeepOld(true)}
            />
            Keep them as well
          </label>
        </Show>
        <button class="btn pri big" id="suse" onClick={() => props.onUse(keepOld())}>
          {answer().programs.length === 1 ? 'Use this program' : 'Use these programs'}
        </button>
        <p class="mute">You can change them afterwards, like any program.</p>
      </div>
      <div class="q">
        <h3>Not quite right?</h3>
        <textarea
          id="scomment"
          rows={2}
          maxlength={1000}
          aria-label="What should be different?"
          placeholder="What should be different? “No dips, and more for the calves”"
          value={comment()}
          onInput={(e) => setComment(e.currentTarget.value)}
        />
        <Show when={props.problem}>
          <p class="warn" id="sproblem" role="alert">
            {props.problem}
          </p>
        </Show>
        <div class="two">
          <button class="btn" id="sagain" onClick={() => props.onAgain(comment())}>
            Try again
          </button>
          <button class="btn" id="sdiscard" onClick={() => props.onDiscard()}>
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}
