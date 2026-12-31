// Programs screen (Program → Programs): edit programs and their exercise slots.
// Changes to a program are a draft (editor.ts) until Save; archiving, restoring and deleting
// are done at once and can be undone from the notice. State lives here; SlotEditor only displays
// one slot and reports changes.

import './programs.css';
import { alternatives, ExerciseFinder, emptyQuery, type Query } from '@features/exercises';
import { MuscleMap } from '@features/muscles';
import type { AppContext, Slice } from '@shared/context';
import { hideToast } from '@shared/toast';
import { clone } from '@trana/core/data';
import { dateLabel, ymd } from '@trana/core/format';
import { verdict, verdictText } from '@trana/core/limits';
import { muscleLoads, plannedWork } from '@trana/core/muscle-load';
import type { Data, Program } from '@trana/core/types';
import {
  createMemo,
  createSignal,
  createStore,
  For,
  flush,
  onSettled,
  Show,
  snapshot,
} from 'solid-js';
import * as E from './editor';
import { SlotEditor } from './SlotEditor';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  const [form, setForm] = createStore<E.Draft>({ programs: {}, saved: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  /** How the last save went. */
  const [status, setStatus] = createSignal('');
  const [showArchived, setShowArchived] = createSignal(false);
  /** The slot whose exercise is being changed. */
  const [picking, setPicking] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal<Query>(emptyQuery());
  const [showMuscles, setShowMuscles] = createSignal(false);

  const isChanged = (id: string): boolean => E.isChanged(form, id);
  const unsaved = (): E.ProgramForm[] =>
    Object.values(form.programs).filter((p) => isChanged(p.id));

  /** Take in what was saved, here or elsewhere; unsaved changes are kept. */
  const catchUp = (): void => {
    setForm((f) => {
      E.catchUp(f, clone(ctx.data().programs));
    });
  };
  /** Change the draft. */
  function change(fn: (programs: E.ProgramsForm) => void): void {
    setForm((f) => {
      fn(f.programs);
    });
    setStatus('');
  }
  /** Change one program in the draft. */
  const changeProgram = (id: string, fn: (p: E.ProgramForm) => void) =>
    change((ps) => {
      const p = ps[id];
      if (p) fn(p);
    });
  /** The program as it is on screen, and as it's saved; copies. */
  const draftOf = (id: string) => clone(snapshot(form).programs[id]) as E.ProgramForm | undefined;
  const savedOf = (id: string): Program | undefined => {
    const p = data().programs[id];
    return p && clone(p);
  };

  function save(ids: string[]): void {
    for (const id of ids)
      changeProgram(id, (p) => {
        if (!p.name.trim()) p.name = E.NO_NAME;
      });
    flush(); // apply pending edits before reading the draft
    const ready = ids
      .map(draftOf)
      .filter((p) => p !== undefined)
      .map(E.fromForm);
    const ok = ctx.update((d) => {
      for (const p of ready) d.programs[p.id] = p;
    });
    setPicking(null);
    if (ok) catchUp();
    setStatus(ok ? 'Saved' : 'Couldn’t save on this device');
  }
  function discard(id: string): void {
    setPicking(null);
    change((ps) => {
      const p = savedOf(id);
      if (p) ps[id] = E.toProgramForm(p);
      else delete ps[id];
    });
  }

  /** Archive, restore or delete: saved at once, with an undo that also brings back unsaved changes. */
  function putAway(id: string, how: 'archive' | 'restore' | 'delete'): void {
    const was = savedOf(id);
    const draft = draftOf(id);
    const name = draft ? E.nameOf(draft) : '';
    if (was) {
      if (
        !ctx.update((d) => {
          const p = d.programs[id];
          if (how === 'delete') delete d.programs[id];
          else if (p) p.archived = how === 'archive';
        })
      ) {
        setStatus('Couldn’t save on this device');
        return;
      }
      catchUp();
    } else
      change((ps) => {
        delete ps[id];
      });
    setPicking(null);
    setStatus('');
    if (how !== 'delete')
      setCurrent(id); // stays on screen
    else window.scrollTo(0, 0); // away from the next program's Delete button
    if (how === 'restore') return;
    ctx.toast(
      <>
        <span>
          “{name}” is {how === 'archive' ? 'archived' : 'deleted'}.
        </span>
        <button
          class="x word"
          onClick={() => {
            hideToast();
            if (was) {
              ctx.update((d) => {
                const p = d.programs[id];
                if (p) p.archived = was.archived;
                else d.programs[id] = was;
              });
              catchUp();
            }
            if (draft)
              change((ps) => {
                ps[id] = draft;
              });
            setCurrent(id);
          }}
        >
          Undo
        </button>
      </>,
      10_000,
    );
  }

  /** After trying a change that was asked for: go back to how the program was, or keep it. Saved at once. */
  function settle(id: string, back: boolean): void {
    const ok = ctx.update((d) => {
      const p = d.programs[id];
      if (p && back) E.goBack(p);
      else if (p) delete p.previous;
    });
    setPicking(null);
    if (ok) catchUp();
    setStatus(ok ? (back ? 'It’s back to how it was' : '') : 'Couldn’t save on this device');
  }

  const hasSessions = (id: string) => Object.values(data().sessions).some((s) => s.program === id);

  function ProgramsView() {
    onSettled(() => {
      catchUp();
      setStatus('');
      if (data().programs[current() ?? '']?.archived) setCurrent(null);
      return () => {
        const left = unsaved();
        if (!left.length) return;
        ctx.toast(
          <>
            <span>Unsaved changes in {left.map((p) => `“${E.nameOf(p)}”`).join(', ')}.</span>
            <button
              class="x word"
              onClick={() => {
                hideToast();
                save(left.map((p) => p.id));
              }}
            >
              Save
            </button>
          </>,
          10_000,
        );
      };
    });
    const all = createMemo(() => E.programTabs(form.programs));
    /** The program on screen: the one picked, or the first if that one is gone. */
    const shown = createMemo(() => {
      const c = current();
      return (c && form.programs[c]) || all().find((p) => !p.archived) || null;
    });
    const archived = () => all().filter((p) => p.archived).length;
    /** Archived ones only when asked for, on screen, or with something to save. */
    const tabs = createMemo(() =>
      all().filter((p) => !p.archived || showArchived() || p.id === shown()?.id || isChanged(p.id)),
    );
    const changed = createMemo(() => {
      const p = shown();
      return !!p && isChanged(p.id);
    });
    const warning = (id: string) => {
      const x = data().exercises[id];
      return x ? verdictText(verdict(x, data().limits)) : '';
    };
    /** For an exercise to avoid: the closest alternative with nothing to watch out for, or else any. */
    function swapFor(id: string): { id: string; name: string } | null {
      const d = data();
      const x = d.exercises[id];
      if (!x || verdict(x, d.limits).level !== 'avoid') return null;
      const alts = alternatives(d, id).flatMap((a) => d.exercises[a.id] ?? []);
      const best = alts.find((a) => verdict(a, d.limits).level === 'ok') ?? alts[0];
      return best ? { id: best.id, name: best.name } : null;
    }
    /** Open the list for a slot, on the same kind of movement; or close it. */
    function pick(slot: E.SlotForm): void {
      if (picking() === slot.id) {
        setPicking(null);
        return;
      }
      setQuery(emptyQuery(data().exercises[slot.exercise]?.pattern ?? ''));
      setPicking(slot.id);
    }
    /** Add a slot and open the whole list for it. */
    function addSlot(programId: string): void {
      let id: string | null = null;
      changeProgram(programId, (x) => {
        id = E.addSlot(x, E.firstExercise(data()));
      });
      setQuery(emptyQuery());
      setPicking(id);
    }

    return (
      <>
        <div id="prpick">
          <div class="filt">
            <For each={tabs()}>
              {(p) => (
                <button
                  data-p={p.id}
                  aria-pressed={p.id === shown()?.id ? 'true' : 'false'}
                  data-unsaved={isChanged(p.id) ? '' : undefined}
                  title={isChanged(p.id) ? 'Unsaved changes' : undefined}
                  onClick={() => {
                    setCurrent(p.id);
                    setPicking(null);
                    setStatus('');
                  }}
                >
                  {E.nameOf(p)}
                  {p.archived ? ' (archived)' : ''}
                </button>
              )}
            </For>
            <Show when={archived()}>
              <button
                class="quiet"
                data-a="archived"
                aria-expanded={showArchived() ? 'true' : 'false'}
                onClick={() => setShowArchived((s) => !s)}
              >
                {showArchived() ? 'Hide archived' : `Archived (${archived()})`}
              </button>
            </Show>
            <button data-a="suggest" onClick={() => ctx.navigate('suggest')}>
              Get a suggestion
            </button>
            <button
              data-a="newprog"
              onClick={() =>
                change((ps) => {
                  setCurrent(E.addProgram(ps));
                })
              }
            >
              + New program
            </button>
          </div>
        </div>
        <div id="predit">
          <Show
            when={shown()}
            fallback={
              <p class="empty">
                No programs in use. Tap “Get a suggestion”, or “+ New program” to make your own.
              </p>
            }
          >
            {(p) => (
              <>
                <label class="lab">
                  Program name
                  <input
                    id="prname"
                    placeholder={E.NO_NAME}
                    value={p().name}
                    onInput={(e) => {
                      const v = e.currentTarget.value;
                      changeProgram(p().id, (x) => {
                        x.name = v;
                      });
                    }}
                  />
                </label>
                <div class="acts">
                  <button
                    class="btn"
                    data-a="muscles"
                    aria-expanded={showMuscles() ? 'true' : 'false'}
                    onClick={() => setShowMuscles((s) => !s)}
                  >
                    {showMuscles() ? 'Hide muscles' : 'Show muscles'}
                  </button>
                  <Show when={!p().archived && p().slots.length}>
                    <button
                      class="btn"
                      data-a="change"
                      disabled={changed()}
                      onClick={() => ctx.navigate('change', { program: p().id })}
                    >
                      Ask for a change
                    </button>
                    <Show when={changed()}>
                      <span class="stat">Save or discard first</span>
                    </Show>
                  </Show>
                </div>
                <Show when={p().previous}>
                  {(old) => (
                    <div class="panel" id="prprev">
                      <p>
                        Changed {dateLabel(ymd(new Date(old().at)))}: “{old().wish}”
                      </p>
                      <div class="acts">
                        <button
                          class="btn"
                          data-a="goback"
                          disabled={changed()}
                          onClick={() => settle(p().id, true)}
                        >
                          Go back to how it was
                        </button>
                        <button
                          class="btn"
                          data-a="keep"
                          disabled={changed()}
                          onClick={() => settle(p().id, false)}
                        >
                          Keep it like this
                        </button>
                      </div>
                    </div>
                  )}
                </Show>
                {/* Follows the draft, so a change shows before it's saved. */}
                <Show when={showMuscles()}>
                  <div class="panel" id="prmuscles">
                    <MuscleMap
                      loads={muscleLoads(
                        data(),
                        plannedWork(
                          data(),
                          p().slots.map((s) => ({
                            exercise: s.exercise,
                            sets: E.parseSets(s.sets),
                          })),
                        ),
                      )}
                    />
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
                      onSwap={(id) =>
                        changeProgram(p().id, (x) => {
                          const s = x.slots[i()];
                          if (s) s.exercise = id;
                        })
                      }
                      onPicking={() => pick(slot)}
                      picker={
                        picking() === slot.id ? (
                          <ExerciseFinder
                            exercises={data().exercises}
                            limits={data().limits}
                            current={slot.exercise}
                            query={query()}
                            onQuery={setQuery}
                            onPick={(id) => {
                              changeProgram(p().id, (x) => {
                                const s = x.slots[i()];
                                if (s) s.exercise = id;
                              });
                              setPicking(null);
                            }}
                          />
                        ) : null
                      }
                      onField={(field, value) =>
                        changeProgram(p().id, (x) => {
                          const s = x.slots[i()];
                          if (s) s[field] = value;
                        })
                      }
                      onMove={(step) => changeProgram(p().id, (x) => E.moveSlot(x, i(), step))}
                      onRemove={() => changeProgram(p().id, (x) => E.removeSlot(x, i()))}
                    />
                  )}
                </For>
                <div class="acts">
                  <button class="btn" data-a="newslot" onClick={() => addSlot(p().id)}>
                    + Add exercise
                  </button>
                  <Show when={p().archived}>
                    <button
                      class="btn"
                      data-a="unarchive"
                      onClick={() => putAway(p().id, 'restore')}
                    >
                      Restore program
                    </button>
                  </Show>
                  <Show
                    when={!hasSessions(p().id)}
                    fallback={
                      <Show when={!p().archived}>
                        <button
                          class="btn"
                          data-a="archive"
                          onClick={() => putAway(p().id, 'archive')}
                        >
                          Archive program
                        </button>
                      </Show>
                    }
                  >
                    <button class="btn" data-a="delete" onClick={() => putAway(p().id, 'delete')}>
                      Delete program
                    </button>
                  </Show>
                </div>
              </>
            )}
          </Show>
        </div>
        <Show when={shown()}>
          {(p) => (
            <div class="acts savebar">
              <button
                class="btn pri"
                id="prsave"
                disabled={!changed()}
                onClick={() => save([p().id])}
              >
                Save changes
              </button>
              <button class="btn" id="prundo" disabled={!changed()} onClick={() => discard(p().id)}>
                Discard
              </button>
              <span class="stat" id="prstat" role="status">
                {status() || (changed() ? 'Unsaved changes' : '')}
              </span>
            </div>
          )}
        </Show>
      </>
    );
  }

  return {
    View: ProgramsView,
    reset(o) {
      if (!o?.external)
        setForm((f) => {
          f.programs = {};
          f.saved = {};
        }); // an import: start over
      catchUp();
    },
  };
}
