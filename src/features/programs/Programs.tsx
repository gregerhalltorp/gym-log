// Programs screen (Program → Programs): edit programs and their exercise slots.
// Changes are a draft (editor.ts) until Save. State lives here; SlotEditor only displays
// one slot and reports changes.

import './programs.css';
import { createMemo, createSignal, createStore, flush, For, Show, snapshot } from 'solid-js';
import { render } from '@solidjs/web';
import { $ } from '@shared/dom';
import { clone } from '@shared/data';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import * as E from './editor';
import { SlotEditor } from './SlotEditor';

export function mount(ctx: AppContext): SliceView {
  /** Bumped when the data may have changed (new exercises, sessions), so choices are worked out again. */
  const [rev, setRev] = createSignal(0);
  const data = (): Data => { rev(); return ctx.data(); };
  const [form, setForm] = createStore<{ programs: E.ProgramsForm }>({ programs: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  const [dirty, setDirty] = createSignal(false);
  const [status, setStatus] = createSignal('');

  /** Start the draft again from the saved programs. */
  function load(): void {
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
    ctx.data().programs = clone(E.fromForm(snapshot(form).programs as E.ProgramsForm));
    const ok = ctx.save();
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
    const tabs = createMemo(() => E.programTabs(form.programs));
    /** The program on screen: the one picked, or the first if that one is gone. */
    const shown = createMemo(() => {
      const c = current();
      return (c && form.programs[c]) || tabs()[0] || null;
    });
    const firstExercise = () => E.exerciseChoices(data(), '')[0]?.id ?? '';

    return (
      <>
        <div id="prpick">
          <div class="filt">
            <For each={tabs()}>
              {p => (
                <button data-p={p.id} aria-pressed={p.id === shown()?.id ? 'true' : 'false'} onClick={() => setCurrent(p.id)}>
                  {p.name}{p.archived ? ' (archived)' : ''}
                </button>
              )}
            </For>
            <button data-a="newprog" onClick={() => change(ps => { setCurrent(E.addProgram(ps)); })}>+ New program</button>
          </div>
        </div>
        <div id="predit">
          <Show when={shown()} fallback={<p class="empty">No programs yet.</p>}>
            {p => (
              <>
                <label class="lab">Program name
                  <input id="prname" value={p().name} onInput={e => { const v = e.currentTarget.value; changeProgram(p().id, x => { x.name = v; }); }} />
                </label>
                <For each={p().slots}>
                  {(slot, i) => (
                    <SlotEditor
                      slot={slot}
                      first={i() === 0}
                      last={i() === p().slots.length - 1}
                      choices={E.exerciseChoices(data(), slot.exercise)}
                      onField={(field, value) => changeProgram(p().id, x => { const s = x.slots[i()]; if (s) s[field] = value; })}
                      onMove={step => changeProgram(p().id, x => E.moveSlot(x, i(), step))}
                      onRemove={() => changeProgram(p().id, x => E.removeSlot(x, i()))}
                    />
                  )}
                </For>
                <div class="acts">
                  <button class="btn" data-a="newslot" onClick={() => changeProgram(p().id, x => E.addSlot(x, firstExercise()))}>+ Add exercise</button>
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

  render(() => <ProgramsView />, $('programs'));

  return {
    show() {
      if (!dirty()) { load(); setStatus(''); }
      setRev(r => r + 1);
    },
    reset() { setDirty(false); },
  };
}
