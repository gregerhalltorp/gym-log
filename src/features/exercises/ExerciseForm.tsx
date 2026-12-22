// One exercise: name, pattern, how it's logged, muscles, live alternatives, notes, archive.
// Display only; every change goes out through `edit`.

import { For, Show } from 'solid-js';
import type { Muscle, Pattern, Load, Measure } from '@shared/types';
import * as B from './bank';

export interface ExerciseFormProps {
  exercise: B.ExerciseDraft;
  alternatives: { name: string; direction: string }[];
  canDelete: boolean;
  edit: (change: (x: B.ExerciseDraft) => void) => void;
  onDelete: () => void;
}

/** A select whose value is kept in step with the draft (set on the select itself; see docs/stack.md). */
function Select(props: { id: string; value: string; choices: B.Choice[]; none?: string; label?: string; onChange: (v: string) => void }) {
  return (
    <select id={props.id} aria-label={props.label} value={props.value} onChange={e => props.onChange(e.currentTarget.value)}>
      <Show when={props.none}>{none => <option value="" selected={!props.value}>{none()}</option>}</Show>
      <For each={props.choices}>{c => <option value={c.id} selected={c.id === props.value}>{c.label}</option>}</For>
    </select>
  );
}

const ACTIVATION_CHOICES: B.Choice[] = B.ACTIVATIONS.map(v => ({ id: String(v), label: String(v) }));

export function ExerciseForm(props: ExerciseFormProps) {
  const x = () => props.exercise;
  return (
    <div class="pex">
      <label class="lab">Name
        <input id="ex-name" value={x().name} onInput={e => { const v = e.currentTarget.value; props.edit(d => { d.name = v; }); }} />
      </label>
      <div class="pg">
        <label class="lab">Movement pattern
          <Select id="ex-pattern" value={x().pattern ?? ''} choices={B.PATTERN_CHOICES} none="— not set —"
            onChange={v => props.edit(d => { d.pattern = (v || null) as Pattern | null; })} />
        </label>
        <label class="lab">Log as
          <Select id="ex-measure" value={x().measure} choices={B.MEASURE_CHOICES} onChange={v => props.edit(d => { d.measure = v as Measure; })} />
        </label>
        <label class="lab">Weight is
          <Select id="ex-load" value={x().load} choices={B.LOAD_CHOICES} onChange={v => props.edit(d => { d.load = v as Load; })} />
        </label>
      </div>
      <label class="chk">
        <input type="checkbox" id="ex-weighted" checked={x().weighted !== false}
          onChange={e => { const v = e.currentTarget.checked; props.edit(d => { d.weighted = v; }); }} />Log weight
      </label>

      <h3 class="sub">Muscles <span class="mute">activation 1–5</span></h3>
      <For each={x().muscles} fallback={<p class="mute">No muscles yet.</p>}>
        {(m, i) => (
          <div class="mrow">
            <Select id={`exm-${i()}`} label="Muscle" value={m.muscle} choices={B.MUSCLE_CHOICES}
              onChange={v => props.edit(d => { const q = d.muscles[i()]; if (q) q.muscle = v as Muscle; })} />
            <Select id={`exa-${i()}`} label="Activation" value={String(m.activation)} choices={ACTIVATION_CHOICES}
              onChange={v => props.edit(d => { const q = d.muscles[i()]; if (q) q.activation = Number(v); })} />
            <button class="btn" data-a="rmmuscle" aria-label={`Remove ${B.nice(m.muscle)}`} onClick={() => props.edit(d => B.removeMuscle(d, i()))}>Remove</button>
          </div>
        )}
      </For>
      <Show when={B.freeMuscles(x()).length}>
        <div class="acts"><button class="btn" data-a="addmuscle" onClick={() => props.edit(B.addMuscle)}>+ Add muscle</button></div>
      </Show>

      <p class="alts">
        <b>Alternatives:</b>{' '}
        <For each={props.alternatives} fallback={<span class="mute">none with this pattern and muscle profile</span>}>
          {(a, i) => <>{i() ? ', ' : ''}{a.name} <span class="mute">({a.direction})</span></>}
        </For>
      </p>

      <label class="lab">Notes
        <input id="ex-notes" value={x().notes || ''} placeholder="Optional: setup, cues"
          onInput={e => { const v = e.currentTarget.value; props.edit(d => { d.notes = v; }); }} />
      </label>
      <label class="chk">
        <input type="checkbox" id="ex-archived" checked={x().archived}
          onChange={e => { const v = e.currentTarget.checked; props.edit(d => { d.archived = v; }); }} />Archived (hidden from pickers, kept in history)
      </label>
      <Show when={props.canDelete}>
        <div class="acts"><button class="btn" data-a="delex" onClick={() => props.onDelete()}>Delete exercise</button></div>
      </Show>
    </div>
  );
}
