// Exercise bank screen (Program → Exercises): pick an exercise and edit it. Changes are a
// draft (bank.ts) until Save. State lives here; ExerciseForm displays one exercise.

import './exercises.css';
import { createMemo, createSignal, createStore, flush, For, Show, snapshot } from 'solid-js';
import { render } from '@solidjs/web';
import { $ } from '@shared/dom';
import { clone } from '@shared/data';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import * as B from './bank';
import { ExerciseForm } from './ExerciseForm';

export function mount(ctx: AppContext): SliceView {
  /** Bumped when the data may have changed (programs, sessions), so "in use" is worked out again. */
  const [rev, setRev] = createSignal(0);
  const data = (): Data => { rev(); return ctx.data(); };
  const [form, setForm] = createStore<{ exercises: B.BankForm }>({ exercises: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  const [dirty, setDirty] = createSignal(false);
  const [status, setStatus] = createSignal('');

  /** Start the draft again from the saved bank. */
  function load(): void {
    setForm(f => { f.exercises = clone(ctx.data().exercises); });
    setDirty(false);
  }
  /** Change the draft and mark it unsaved. */
  function change(fn: (exercises: B.BankForm) => void): void {
    setForm(f => { fn(f.exercises); });
    setDirty(true);
    setStatus('Unsaved changes');
  }

  function save(): void {
    flush(); // apply pending edits before reading the draft
    const { exercises, renamed } = B.finish(snapshot(form).exercises as B.BankForm);
    ctx.data().exercises = exercises;
    const ok = ctx.save();
    const c = current();
    if (c && renamed[c]) setCurrent(renamed[c]);
    load();
    setDirty(!ok);
    setStatus(ok ? 'Saved' : 'Couldn’t save on this device');
  }
  function discard(): void {
    load();
    setStatus('');
  }
  function addNew(): void {
    let id = '';
    change(exs => { id = B.addExercise(exs); });
    setCurrent(id);
    flush();
    document.querySelector<HTMLInputElement>('#ex-name')?.select();
  }

  function ExercisesView() {
    const choices = createMemo(() => B.exerciseChoices(form.exercises));
    /** The exercise on screen: the one picked, or the first if that one is gone. */
    const shown = createMemo(() => {
      const c = current();
      return (c && form.exercises[c]) || form.exercises[choices()[0]?.id ?? ''] || null;
    });

    return (
      <>
        <div id="expick">
          <div class="acts pickrow">
            <label class="lab grow">Exercise
              <select id="exsel" value={shown()?.id ?? ''} onChange={e => setCurrent(e.currentTarget.value)}>
                <For each={choices()}>{c => <option value={c.id} selected={c.id === shown()?.id}>{c.label}</option>}</For>
              </select>
            </label>
            <button class="btn" data-a="newex" onClick={addNew}>+ New</button>
          </div>
        </div>
        <div id="exedit">
          <Show when={shown()} fallback={<p class="empty">No exercises yet.</p>}>
            {x => (
              <ExerciseForm
                exercise={x()}
                alternatives={B.alternativeNames(form.exercises, x().id)}
                canDelete={!B.inUse(data(), x().id)}
                edit={fn => change(exs => { const d = exs[x().id]; if (d) fn(d); })}
                onDelete={() => change(exs => { delete exs[x().id]; })}
              />
            )}
          </Show>
        </div>
        <div class="acts savebar">
          <button class="btn pri" id="exsave" onClick={save}>Save changes</button>
          <button class="btn" id="exundo" onClick={discard}>Discard</button>
          <span class="stat" id="exstat" role="status">{status()}</span>
        </div>
      </>
    );
  }

  render(() => <ExercisesView />, $('exercises'));

  return {
    show() {
      if (!dirty()) { load(); setStatus(''); }
      setRev(r => r + 1);
    },
    reset() { setDirty(false); },
  };
}
