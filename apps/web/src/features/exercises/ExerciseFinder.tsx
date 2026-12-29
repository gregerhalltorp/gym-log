// A searchable, filtered list of exercises: the Exercises screen's list, and the picker for
// a program's slots. Display only; the query belongs to whoever shows it.

import './exercises.css';
import { nice } from '@trana/core/format';
import { verdict, verdictText } from '@trana/core/limits';
import { mainMuscles } from '@trana/core/muscle-load';
import type { Exercise, Limit, Pattern } from '@trana/core/types';
import { createMemo, For, Show } from 'solid-js';
import { PATTERN_CHOICES } from './bank';
import { find, PLACES, type Place, type Query } from './find';

export interface ExerciseFinderProps {
  exercises: Record<string, Exercise>;
  query: Query;
  onQuery: (q: Query) => void;
  onPick: (id: string) => void;
  /** What the person watches out for; exercises it applies to are marked. */
  limits: readonly Limit[] | undefined;
  /** Marked in the list. */
  current?: string;
  includeArchived?: boolean;
}

export function ExerciseFinder(props: ExerciseFinderProps) {
  const found = createMemo(() =>
    find(props.exercises, props.query, { includeArchived: props.includeArchived }),
  );
  const about = (x: Exercise) =>
    [x.pattern ? nice(x.pattern) : 'no movement set', mainMuscles(x).map(nice).join(', ')]
      .filter(Boolean)
      .join(' · ');
  return (
    <div class="finder">
      <label class="lab">
        Search
        <input
          type="search"
          class="ftext"
          placeholder="Name or muscle"
          value={props.query.text}
          onInput={(e) => props.onQuery({ ...props.query, text: e.currentTarget.value })}
        />
      </label>
      <div class="ffilters">
        <label class="lab">
          Movement
          <select
            class="fpattern"
            value={props.query.pattern}
            onChange={(e) =>
              props.onQuery({ ...props.query, pattern: e.currentTarget.value as Pattern | '' })
            }
          >
            <option value="" selected={!props.query.pattern}>
              All
            </option>
            <For each={PATTERN_CHOICES}>
              {(c) => (
                <option value={c.id} selected={c.id === props.query.pattern}>
                  {c.label}
                </option>
              )}
            </For>
          </select>
        </label>
        <label class="lab">
          Where
          <select
            class="fplace"
            value={props.query.place}
            onChange={(e) =>
              props.onQuery({ ...props.query, place: e.currentTarget.value as Place })
            }
          >
            <For each={PLACES}>
              {(c) => (
                <option value={c.id} selected={c.id === props.query.place}>
                  {c.label}
                </option>
              )}
            </For>
          </select>
        </label>
      </div>
      <p class="mute fcount" role="status">
        {found().length} {found().length === 1 ? 'exercise' : 'exercises'}
      </p>
      <ul class="flist">
        <For each={found()} keyed={(x) => x.id}>
          {(x) => (
            <li>
              <button
                data-x={x().id}
                aria-current={x().id === props.current ? 'true' : undefined}
                onClick={() => props.onPick(x().id)}
              >
                <b>{x().name}</b>
                <Show when={x().archived}>
                  <span class="mute">Archived</span>
                </Show>
                <span class="mute fabout">{about(x())}</span>
                <Show when={verdictText(verdict(x(), props.limits))}>
                  {(t) => <span class="warn">{t()}</span>}
                </Show>
              </button>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}
