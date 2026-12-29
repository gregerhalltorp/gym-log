// One exercise: name, pattern, how it's logged, muscles, live alternatives, notes, archive.
// Display only; every change goes out through `edit`.

import { type Progress, ProgressChart } from '@features/progress';
import type { JSX } from '@solidjs/web';
import { JOINTS } from '@trana/core/data';
import { nice } from '@trana/core/format';
import type { Exercise, Level, Load, Measure, Muscle, Pattern, Strain } from '@trana/core/types';
import { For, Show } from 'solid-js';
import * as B from './bank';

export interface ExerciseFormProps {
  exercise: B.ExerciseDraft;
  progress: Progress;
  alternatives: { name: string; direction: string }[];
  canDelete: boolean;
  edit: (change: (x: B.ExerciseDraft) => void) => void;
  onFeels: (feels: Exercise['feels']) => void;
  onDelete: () => void;
}

/** A select whose value is kept in step with the draft (set on the select itself; see docs/stack.md). */
function Select(props: {
  id: string;
  value: string;
  choices: B.Choice[];
  none?: string;
  label?: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      id={props.id}
      aria-label={props.label}
      value={props.value}
      onChange={(e) => props.onChange(e.currentTarget.value)}
    >
      <Show when={props.none}>
        {(none) => (
          <option value="" selected={!props.value}>
            {none()}
          </option>
        )}
      </Show>
      <For each={props.choices}>
        {(c) => (
          <option value={c.id} selected={c.id === props.value}>
            {c.label}
          </option>
        )}
      </For>
    </select>
  );
}

/** Buttons that each switch one thing on or off. */
function Toggles(props: {
  id: string;
  choices: B.Choice[];
  on: readonly string[] | undefined;
  onToggle: (id: string) => void;
  children?: JSX.Element;
}) {
  return (
    <div class="toggles" id={props.id}>
      {props.children}
      <For each={props.choices}>
        {(c) => (
          <button
            type="button"
            data-t={c.id}
            aria-pressed={props.on?.includes(c.id) ? 'true' : 'false'}
            onClick={() => props.onToggle(c.id)}
          >
            {c.label}
          </button>
        )}
      </For>
    </div>
  );
}

const ACTIVATION_CHOICES: B.Choice[] = B.ACTIVATIONS.map((v) => ({
  id: String(v),
  label: String(v),
}));

export function ExerciseForm(props: ExerciseFormProps) {
  const x = () => props.exercise;
  return (
    <div class="pex">
      <label class="lab">
        Name
        <input
          id="ex-name"
          value={x().name}
          onInput={(e) => {
            const v = e.currentTarget.value;
            props.edit((d) => {
              d.name = v;
            });
          }}
        />
      </label>
      <Show when={props.progress.points.length}>
        <ProgressChart progress={props.progress} />
      </Show>
      <label class="lab">
        How it feels for you
        <Select
          id="ex-feels"
          value={x().feels ?? ''}
          choices={B.FEELS_CHOICES}
          none="— not said —"
          onChange={(v) => props.onFeels((v || undefined) as Exercise['feels'])}
        />
      </label>
      <Show when={x().feels === 'hurts'}>
        <p class="mute">Won’t be suggested as an alternative.</p>
      </Show>
      <div class="pg">
        <label class="lab">
          Movement pattern
          <Select
            id="ex-pattern"
            value={x().pattern ?? ''}
            choices={B.PATTERN_CHOICES}
            none="— not set —"
            onChange={(v) =>
              props.edit((d) => {
                d.pattern = (v || null) as Pattern | null;
              })
            }
          />
        </label>
        <label class="lab">
          Log as
          <Select
            id="ex-measure"
            value={x().measure}
            choices={B.MEASURE_CHOICES}
            onChange={(v) =>
              props.edit((d) => {
                d.measure = v as Measure;
              })
            }
          />
        </label>
        <label class="lab">
          Weight is
          <Select
            id="ex-load"
            value={x().load}
            choices={B.LOAD_CHOICES}
            onChange={(v) =>
              props.edit((d) => {
                d.load = v as Load;
              })
            }
          />
        </label>
      </div>
      <label class="chk">
        <input
          type="checkbox"
          id="ex-weighted"
          checked={x().weighted !== false}
          onChange={(e) => {
            const v = e.currentTarget.checked;
            props.edit((d) => {
              d.weighted = v;
            });
          }}
        />
        Log weight
      </label>

      <h3 class="sub">
        Muscles <span class="mute">activation 1–5</span>
      </h3>
      <For each={x().muscles} fallback={<p class="mute">No muscles yet.</p>}>
        {(m, i) => (
          <div class="mrow">
            <Select
              id={`exm-${i()}`}
              label="Muscle"
              value={m.muscle}
              choices={B.MUSCLE_CHOICES}
              onChange={(v) =>
                props.edit((d) => {
                  const q = d.muscles[i()];
                  if (q) q.muscle = v as Muscle;
                })
              }
            />
            <Select
              id={`exa-${i()}`}
              label="Activation"
              value={String(m.activation)}
              choices={ACTIVATION_CHOICES}
              onChange={(v) =>
                props.edit((d) => {
                  const q = d.muscles[i()];
                  if (q) q.activation = Number(v);
                })
              }
            />
            <button
              class="btn"
              data-a="rmmuscle"
              aria-label={`Remove ${nice(m.muscle)}`}
              onClick={() => props.edit((d) => B.removeMuscle(d, i()))}
            >
              Remove
            </button>
          </div>
        )}
      </For>
      <Show when={B.freeMuscles(x()).length}>
        <div class="acts">
          <button class="btn" data-a="addmuscle" onClick={() => props.edit(B.addMuscle)}>
            + Add muscle
          </button>
        </div>
      </Show>

      <p class="alts">
        <b>Alternatives:</b>{' '}
        <For
          each={props.alternatives}
          fallback={<span class="mute">none with this pattern and muscle profile</span>}
        >
          {(a, i) => (
            <>
              {i() ? ', ' : ''}
              {a.name} <span class="mute">({a.direction})</span>
            </>
          )}
        </For>
      </p>

      <details class="more" id="ex-more">
        <summary>Equipment, joints and level</summary>
        <h3 class="sub">
          Equipment <span class="mute">everything that’s needed</span>
        </h3>
        <Toggles
          id="ex-equipment"
          choices={B.EQUIPMENT_CHOICES}
          on={x().equipment}
          onToggle={(v) =>
            props.edit((d) => {
              d.equipment = B.toggled<string>(d.equipment, v) as Exercise['equipment'];
            })
          }
        >
          <button
            type="button"
            data-t="none"
            aria-pressed={x().equipment?.length === 0 ? 'true' : 'false'}
            onClick={() =>
              props.edit((d) => {
                d.equipment = [];
              })
            }
          >
            nothing
          </button>
        </Toggles>
        <h3 class="sub">
          Positions <span class="mute">that can hurt whatever the load</span>
        </h3>
        <Toggles
          id="ex-positions"
          choices={B.POSITION_CHOICES}
          on={x().positions}
          onToggle={(v) =>
            props.edit((d) => {
              d.positions = B.toggled<string>(d.positions, v) as Exercise['positions'];
            })
          }
        />
        <h3 class="sub">Strain on joints</h3>
        <div class="pg">
          <For each={JOINTS}>
            {(j) => (
              <label class="lab">
                {nice(j)}
                <Select
                  id={`exj-${j}`}
                  value={String(x().joints?.[j] ?? '')}
                  choices={B.STRAIN_CHOICES}
                  none="–"
                  onChange={(v) =>
                    props.edit((d) => B.setStrain(d, j, v ? (Number(v) as Strain) : null))
                  }
                />
              </label>
            )}
          </For>
        </div>
        <label class="lab">
          Level
          <Select
            id="ex-level"
            value={String(x().level ?? '')}
            choices={B.LEVEL_CHOICES}
            none="— not set —"
            onChange={(v) =>
              props.edit((d) => {
                if (v) d.level = Number(v) as Level;
                else delete d.level;
              })
            }
          />
        </label>
        <label class="chk">
          <input
            type="checkbox"
            id="ex-unilateral"
            checked={!!x().unilateral}
            onChange={(e) => {
              const v = e.currentTarget.checked;
              props.edit((d) => {
                d.unilateral = v;
              });
            }}
          />
          One arm or leg at a time
        </label>
      </details>

      <label class="lab">
        Notes
        <input
          id="ex-notes"
          value={x().notes || ''}
          placeholder="Optional: setup, cues"
          onInput={(e) => {
            const v = e.currentTarget.value;
            props.edit((d) => {
              d.notes = v;
            });
          }}
        />
      </label>
      <label class="chk">
        <input
          type="checkbox"
          id="ex-archived"
          checked={x().archived}
          onChange={(e) => {
            const v = e.currentTarget.checked;
            props.edit((d) => {
              d.archived = v;
            });
          }}
        />
        Archived (hidden from pickers, kept in history)
      </label>
      <Show when={props.canDelete}>
        <div class="acts">
          <button class="btn" data-a="delex" onClick={() => props.onDelete()}>
            Delete exercise
          </button>
        </div>
      </Show>
    </div>
  );
}
