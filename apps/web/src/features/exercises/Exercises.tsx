// Exercise bank screen (Program → Exercises): find an exercise and edit it. Changes are a
// draft (bank.ts) until Save. State lives here; ExerciseForm displays one exercise.

import './exercises.css';
import type { AppContext, Slice } from '@shared/context';
import { clone } from '@trana/core/data';
import type { Data, Exercise } from '@trana/core/types';
import { createMemo, createSignal, createStore, flush, onSettled, Show, snapshot } from 'solid-js';
import * as B from './bank';
import { ExerciseFinder } from './ExerciseFinder';
import { ExerciseForm } from './ExerciseForm';
import { emptyQuery, type Query } from './find';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  const [form, setForm] = createStore<{ exercises: B.BankForm }>({ exercises: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal<Query>(emptyQuery());
  const [dirty, setDirty] = createSignal(false);
  const [status, setStatus] = createSignal('');

  /** Start the draft again from the saved bank. */
  function load(): void {
    setForm((f) => {
      f.exercises = clone(ctx.data().exercises);
    });
    setDirty(false);
  }
  /** Change the draft and mark it unsaved. */
  function change(fn: (exercises: B.BankForm) => void): void {
    setForm((f) => {
      fn(f.exercises);
    });
    setDirty(true);
    setStatus('');
  }

  /** How an exercise feels is saved at once, not with the draft: it's also set in Train and Limits. */
  function setFeels(id: string, feels: Exercise['feels']): void {
    const set = (x: Exercise | undefined) => {
      if (!x) return;
      if (feels) x.feels = feels;
      else delete x.feels;
    };
    setForm((f) => {
      set(f.exercises[id]);
    });
    if (ctx.data().exercises[id])
      ctx.update((d) => {
        set(d.exercises[id]);
      });
    else setDirty(true); // a new exercise that isn't saved yet
  }
  /** Take over what was set in Train or Limits while a draft was left open. */
  function syncFeels(): void {
    setForm((f) => {
      for (const [id, x] of Object.entries(ctx.data().exercises)) {
        const mine = f.exercises[id];
        if (!mine) continue;
        if (x.feels) mine.feels = x.feels;
        else delete mine.feels;
        if (x.step) mine.step = x.step;
        else delete mine.step;
      }
    });
  }

  function save(): void {
    flush(); // apply pending edits before reading the draft
    const { exercises, renamed } = B.finish(snapshot(form).exercises as B.BankForm);
    const ok = ctx.update((d) => {
      d.exercises = exercises;
    });
    const c = current();
    if (c && renamed[c]) setCurrent(renamed[c]);
    load();
    setDirty(!ok);
    setStatus(ok ? '' : 'Couldn’t save on this device');
    if (ok) ctx.toast('Saved.', 2000);
  }
  function discard(): void {
    load();
    setStatus('');
  }
  function addNew(): void {
    let id = '';
    change((exs) => {
      id = B.addExercise(exs);
    });
    setCurrent(id);
    flush();
    document.querySelector<HTMLInputElement>('#ex-name')?.select();
  }

  function ExercisesView() {
    // Opening the screen starts a fresh draft from the saved data, unless one is being edited.
    onSettled(() => {
      if (dirty()) syncFeels();
      else {
        load();
        setStatus('');
      }
    });
    /** The exercise being edited; null shows the list. */
    const shown = createMemo(() => {
      const c = current();
      return (c && form.exercises[c]) || null;
    });

    return (
      <>
        <div id="expick">
          <Show when={shown()}>
            <button class="btn round" data-a="list" onClick={() => setCurrent(null)}>
              ‹ All exercises
            </button>
          </Show>
          <button class="btn round" data-a="newex" onClick={addNew}>
            + New exercise
          </button>
        </div>
        <div id="exedit">
          <Show
            when={shown()}
            fallback={
              <ExerciseFinder
                exercises={form.exercises}
                includeArchived
                limits={data().limits}
                query={query()}
                onQuery={setQuery}
                onPick={(id) => {
                  setCurrent(id);
                  window.scrollTo(0, 0);
                }}
              />
            }
          >
            {(x) => (
              <ExerciseForm
                exercise={x()}
                alternatives={B.alternativeNames(form.exercises, x().id, data().limits)}
                canDelete={!B.inUse(data(), x().id)}
                edit={(fn) =>
                  change((exs) => {
                    const d = exs[x().id];
                    if (d) fn(d);
                  })
                }
                onFeels={(feels) => setFeels(x().id, feels)}
                onDelete={() => {
                  const id = x().id;
                  change((exs) => {
                    delete exs[id];
                  });
                  setCurrent(null);
                }}
              />
            )}
          </Show>
        </div>
        <Show when={dirty() || status()}>
          <div class="savebar">
            <p class="mute" id="exstat" role="status">
              {status()}
            </p>
            <Show when={dirty()}>
              <div class="psave">
                <button class="btn wide pri" id="exsave" onClick={save}>
                  Save changes
                </button>
                <button class="btn wide" id="exundo" onClick={discard}>
                  Discard
                </button>
              </div>
            </Show>
          </div>
        </Show>
      </>
    );
  }

  return {
    View: ExercisesView,
    reset() {
      setDirty(false);
    },
  };
}
