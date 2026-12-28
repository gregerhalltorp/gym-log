// Programs screen (Program → Programs): edit programs and their exercise slots.
// Changes are a draft (editor.ts) until Save. State lives here; SlotEditor only displays
// one slot and reports changes.

import './programs.css';
import { createMemo, createSignal, createStore, flush, For, onSettled, Show, snapshot } from 'solid-js';
import { clone } from '@shared/data';
import type { AppContext, Slice } from '@shared/context';
import type { Data } from '@shared/types';
import { alternatives, emptyQuery, ExerciseFinder, type Query } from '@features/exercises';
import { MuscleMap } from '@features/muscles';
import { muscleLoads, plannedWork } from '@shared/muscle-load';
import { verdict, verdictText } from '@shared/limits';
import * as E from './editor';
import { SlotEditor } from './SlotEditor';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  const [form, setForm] = createStore<{ programs: E.ProgramsForm }>({ programs: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  const [dirty, setDirty] = createSignal(false);
  const [status, setStatus] = createSignal('');
  /** The slot whose exercise is being changed. */
  const [picking, setPicking] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal<Query>(emptyQuery());
  const [showMuscles, setShowMuscles] = createSignal(false);

  /** Start the draft again from the saved programs. */
  function load(): void {
    setPicking(null);
    setForm(f => { f.programs = E.toForm(clone(ctx.data().programs)); });
    setDirty(false);
  }
  /** Change the draft and mark it unsaved. */
  function change(fn: (programs: E.ProgramsForm) => void): void {
    setForm(f => { fn(f.programs); });
    setDirty(true);
    setStatus('Unsaved changes');
  }
  /** Change one program in the draft. */
  const changeProgram = (id: string, fn: (p: E.ProgramForm) => void) => change(ps => { const p = ps[id]; if (p) fn(p); });

  function save(): void {
    flush(); // apply pending edits before reading the draft
    const programs = clone(E.fromForm(snapshot(form).programs as E.ProgramsForm));
    const ok = ctx.update(d => { d.programs = programs; });
    load();
    setDirty(!ok);
    setStatus(ok ? 'Saved' : 'Couldn’t save on this device');
  }
  function discard(): void {
    load();
    setStatus('');
  }

  const hasSessions = (id: string) => Object.values(data().sessions).some(s => s.program === id);

  function ProgramsView() {
    // Opening the screen starts a fresh draft from the saved data, unless one is being edited.
    onSettled(() => { if (!dirty()) { load(); setStatus(''); } });
    const tabs = createMemo(() => E.programTabs(form.programs));
    /** The program on screen: the one picked, or the first if that one is gone. */
    const shown = createMemo(() => {
      const c = current();
      return (c && form.programs[c]) || tabs()[0] || null;
    });
    const warning = (id: string) => { const x = data().exercises[id]; return x ? verdictText(verdict(x, data().limits)) : ''; };
    /** For an exercise to avoid: the closest alternative with nothing to watch out for, or else any. */
    function swapFor(id: string): { id: string; name: string } | null {
      const d = data(), x = d.exercises[id];
      if (!x || verdict(x, d.limits).level !== 'avoid') return null;
      const alts = alternatives(d, id), best = alts.find(a => verdict(d.exercises[a.id]!, d.limits).level === 'ok') ?? alts[0];
      return best ? { id: best.id, name: d.exercises[best.id]!.name } : null;
    }
    /** Open the list for a slot, on the same kind of movement; or close it. */
    function pick(slot: E.SlotForm): void {
      if (picking() === slot.id) { setPicking(null); return; }
      setQuery(emptyQuery(data().exercises[slot.exercise]?.pattern ?? ''));
      setPicking(slot.id);
    }
    /** Add a slot and open the whole list for it. */
    function addSlot(programId: string): void {
      let id: string | null = null;
      changeProgram(programId, x => { E.addSlot(x, E.firstExercise(data())); id = x.slots[x.slots.length - 1]!.id; });
      setQuery(emptyQuery());
      setPicking(id);
    }

    return (
      <>
        <div id="prpick">
          <div class="filt">
            <For each={tabs()}>
              {p => (
                <button data-p={p.id} aria-pressed={p.id === shown()?.id ? 'true' : 'false'} onClick={() => { setCurrent(p.id); setPicking(null); }}>
                  {p.name}{p.archived ? ' (archived)' : ''}
                </button>
              )}
            </For>
            <button data-a="suggest" onClick={() => ctx.navigate('suggest')}>Get a suggestion</button>
            <button data-a="newprog" onClick={() => change(ps => { setCurrent(E.addProgram(ps)); })}>+ New program</button>
          </div>
        </div>
        <div id="predit">
          <Show when={shown()} fallback={<p class="empty">No programs yet. Tap “Get a suggestion”, or “+ New program” to make your own.</p>}>
            {p => (
              <>
                <label class="lab">Program name
                  <input id="prname" value={p().name} onInput={e => { const v = e.currentTarget.value; changeProgram(p().id, x => { x.name = v; }); }} />
                </label>
                <div class="acts">
                  <button class="btn" data-a="muscles" aria-expanded={showMuscles() ? 'true' : 'false'} onClick={() => setShowMuscles(s => !s)}>
                    {showMuscles() ? 'Hide muscles' : 'Show muscles'}
                  </button>
                </div>
                {/* Follows the draft, so a change shows before it's saved. */}
                <Show when={showMuscles()}>
                  <div class="panel" id="prmuscles">
                    <MuscleMap loads={muscleLoads(data(), plannedWork(data(), p().slots.map(s => ({ exercise: s.exercise, sets: E.parseSets(s.sets) }))))} />
                  </div>
                </Show>
                <For each={p().slots}>
                  {(slot, i) => (
                    <SlotEditor
                      slot={slot}
                      first={i() === 0}
                      last={i() === p().slots.length - 1}
                      name={E.exerciseLabel(data(), slot.exercise)}
                      warning={warning(slot.exercise)}
                      swap={swapFor(slot.exercise)}
                      onSwap={id => changeProgram(p().id, x => { const s = x.slots[i()]; if (s) s.exercise = id; })}
                      onPicking={() => pick(slot)}
                      picker={picking() === slot.id ? (
                        <ExerciseFinder exercises={data().exercises} limits={data().limits} current={slot.exercise} query={query()} onQuery={setQuery}
                          onPick={id => { changeProgram(p().id, x => { const s = x.slots[i()]; if (s) s.exercise = id; }); setPicking(null); }} />
                      ) : null}
                      onField={(field, value) => changeProgram(p().id, x => { const s = x.slots[i()]; if (s) s[field] = value; })}
                      onMove={step => changeProgram(p().id, x => E.moveSlot(x, i(), step))}
                      onRemove={() => changeProgram(p().id, x => E.removeSlot(x, i()))}
                    />
                  )}
                </For>
                <div class="acts">
                  <button class="btn" data-a="newslot" onClick={() => addSlot(p().id)}>+ Add exercise</button>
                  <Show
                    when={p().archived}
                    fallback={
                      <button class="btn" data-a="archive" onClick={() => change(ps => { E.archiveOrDelete(ps, p().id, hasSessions(p().id)); })}>
                        {hasSessions(p().id) ? 'Archive program' : 'Delete program'}
                      </button>
                    }
                  >
                    <button class="btn" data-a="unarchive" onClick={() => changeProgram(p().id, x => { x.archived = false; })}>Restore program</button>
                  </Show>
                </div>
              </>
            )}
          </Show>
        </div>
        <div class="acts savebar">
          <button class="btn pri" id="prsave" onClick={save}>Save changes</button>
          <button class="btn" id="prundo" onClick={discard}>Discard</button>
          <span class="stat" id="prstat" role="status">{status()}</span>
        </div>
      </>
    );
  }

  return {
    View: ProgramsView,
    reset() { setDirty(false); },
  };
}
