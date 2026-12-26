// Exercise bank screen (Program → Exercises): find an exercise and edit it. Changes are a
// draft (bank.ts) until Save. State lives here; ExerciseForm displays one exercise.

import './exercises.css';
import { createMemo, createSignal, createStore, flush, onSettled, Show, snapshot } from 'solid-js';
import { clone } from '@shared/data';
import type { AppContext, Slice } from '@shared/context';
import type { Data } from '@shared/types';
import * as B from './bank';
import { emptyQuery, type Query } from './find';
import { ExerciseFinder } from './ExerciseFinder';
import { ExerciseForm } from './ExerciseForm';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  const [form, setForm] = createStore<{ exercises: B.BankForm }>({ exercises: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal<Query>(emptyQuery());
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
    const ok = ctx.update(d => { d.exercises = exercises; });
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
    // Opening the screen starts a fresh draft from the saved data, unless one is being edited.
    onSettled(() => { if (!dirty()) { load(); setStatus(''); } });
    /** The exercise being edited; null shows the list. */
    const shown = createMemo(() => { const c = current(); return (c && form.exercises[c]) || null; });

    return (
      <>
        <div id="expick" class="acts">
          <Show when={shown()}><button class="btn" data-a="list" onClick={() => setCurrent(null)}>‹ All exercises</button></Show>
          <button class="btn" data-a="newex" onClick={addNew}>+ New exercise</button>
        </div>
        <div id="exedit">
          <Show
            when={shown()}
            fallback={<ExerciseFinder exercises={form.exercises} includeArchived query={query()} onQuery={setQuery} onPick={id => { setCurrent(id); window.scrollTo(0, 0); }} />}
          >
            {x => (
              <ExerciseForm
                exercise={x()}
                alternatives={B.alternativeNames(form.exercises, x().id)}
                canDelete={!B.inUse(data(), x().id)}
                edit={fn => change(exs => { const d = exs[x().id]; if (d) fn(d); })}
                onDelete={() => { const id = x().id; change(exs => { delete exs[id]; }); setCurrent(null); }}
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

  return {
    View: ExercisesView,
    reset() { setDirty(false); },
  };
}
