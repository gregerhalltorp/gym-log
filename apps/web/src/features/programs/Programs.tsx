// Programs screen (Program → Programs): edit programs and their exercises, one open at a time.
// The programs are on the server; here's a draft (editor.ts) until Save. Archiving, restoring and
// deleting are done at once and can be undone from the notice. State lives here; SlotEditor and
// ProgramBar only display and report changes.

import './programs.css';
import { ExerciseFinder, emptyQuery, type Query } from '@features/exercises';
import { type Latest, theLatest, useLatest } from '@features/latest';
import type { AppContext, Slice } from '@shared/context';
import { hideToast } from '@shared/toast';
import type { Programs } from '@trana/api';
import { alternatives } from '@trana/core/alternatives';
import { clone } from '@trana/core/data';
import { dateLabel, ymd } from '@trana/core/format';
import { verdict, verdictText } from '@trana/core/limits';
import type { Data, Slot } from '@trana/core/types';
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  For,
  flush,
  Match,
  onSettled,
  Show,
  Switch,
  snapshot,
} from 'solid-js';
import * as E from './editor';
import { ProgramBar } from './ProgramBar';
import { SlotEditor } from './SlotEditor';

/** What to say when something couldn't be saved. */
const PROBLEM: Record<string, string> = {
  offline: 'No connection. Try again when there is one.',
  changed: 'It was changed on another phone. Save again to use yours, or discard.',
  login: 'Log in again to save it.',
};
const problemText = (why: string) => PROBLEM[why] ?? 'Couldn’t save it. Try again in a while.';

/** `latest`: another, for tests. */
export function create(ctx: AppContext, latest: Latest = theLatest): Slice {
  const data = (): Data => ctx.data();
  const [form, setForm] = createStore<E.Draft>({ programs: {}, saved: {} });
  const [current, setCurrent] = createSignal<string | null>(null);
  /** Why the last save didn't work. */
  const [status, setStatus] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [showArchived, setShowArchived] = createSignal(false);
  /** The slot that's open. */
  const [opened, setOpened] = createSignal<string | null>(null);
  /** The slot whose exercise is being changed, or 'add' for a new one. */
  const [picking, setPicking] = createSignal<string | null>(null);
  const [renaming, setRenaming] = createSignal(false);
  const [query, setQuery] = createSignal<Query>(emptyQuery());

  const isChanged = (id: string): boolean => E.isChanged(form, id);
  const unsaved = (): E.OwnProgram[] => Object.values(form.programs).filter((p) => isChanged(p.id));
  /** Put everything that's open away. */
  function close(): void {
    setOpened(null);
    setPicking(null);
    setRenaming(false);
  }

  /** What the server has; unsaved changes are kept. */
  const takeIn = (answer: Programs): void => {
    setForm((f) => {
      E.takeIn(f, answer);
    });
    flush();
  };
  /** Change one program in the draft. */
  function change(id: string, fn: (p: E.OwnProgram) => void): void {
    setForm((f) => {
      const p = f.programs[id];
      if (p) fn(p);
    });
    setStatus('');
  }
  /** As it is on screen; a copy. */
  const draftOf = (id: string) => clone(snapshot(form).programs[id] ?? null) as E.OwnProgram | null;

  /** Do something on the server, and fetch how it became. Gives the ids, or null if it failed. */
  async function carryOut(make: Parameters<typeof latest.change<{ programs: string[] }>>[0]) {
    setBusy(true);
    setStatus('');
    const a = await latest.change(make);
    // Also when somebody else was first: then it's theirs that is compared with.
    if (a.is === 'there' || (a.is === 'no' && a.why === 'changed')) {
      const now = await latest.ask(E.PROGRAMS, E.getPrograms);
      if (now.is === 'there') takeIn(now.data);
    }
    setBusy(false);
    setStatus(a.is === 'there' ? '' : problemText(a.is === 'no' ? a.why : a.is));
    flush();
    return a.is === 'there' ? a.data.programs : null;
  }

  async function save(ids: string[]): Promise<void> {
    setPicking(null);
    setRenaming(false);
    flush(); // apply pending edits before reading the draft
    for (const id of ids) {
      const p = draftOf(id);
      if (!p) continue;
      const done = await carryOut((api) => E.saving(p)(api));
      if (!done) return;
      setForm((f) => {
        // What it was saved as has been fetched: use that, or the one with the real id.
        const saved = f.saved[done[0] ?? id];
        if (E.isNew(id)) delete f.programs[id];
        if (saved && !changedSince(id, p)) f.programs[saved.id] = structuredClone(clone(saved));
      });
      if (current() === id) setCurrent(done[0] ?? id);
      if (opened() && E.isNew(opened() ?? '')) setOpened(null);
      ctx.toast(E.isNew(id) ? 'Your program is ready.' : 'Saved.', 2000);
      flush();
    }
  }
  /** Typed while it was being saved: that's kept. */
  const changedSince = (id: string, was: E.OwnProgram): boolean => {
    const now = draftOf(id);
    return !!now && JSON.stringify([now.name, now.slots]) !== JSON.stringify([was.name, was.slots]);
  };
  function discard(id: string): void {
    close();
    setStatus('');
    setForm((f) => {
      const saved = f.saved[id];
      if (saved) f.programs[id] = clone(saved);
      else delete f.programs[id];
    });
  }

  /** Archive, restore or delete: at once, with an undo that also brings back unsaved changes. */
  async function putAway(id: string, how: 'archive' | 'restore' | 'delete'): Promise<void> {
    const was = clone(snapshot(form).saved[id] ?? null) as E.OwnProgram | null;
    const draft = draftOf(id);
    const name = draft ? E.nameOf(draft) : '';
    close();
    if (was) {
      const make = how === 'delete' ? E.deleting(id) : E.archiving(id, how === 'archive');
      if (!(await carryOut(make))) return;
    } else discard(id);
    if (how !== 'delete')
      setCurrent(id); // stays on screen
    else window.scrollTo(0, 0);
    flush();
    if (how === 'restore') return;
    ctx.toast(
      <>
        <span>
          “{name}” is {how === 'archive' ? 'archived' : 'deleted'}.
        </span>
        <button
          class="x word"
          onClick={async () => {
            hideToast();
            const ids =
              was &&
              (await carryOut(how === 'archive' ? E.archiving(id, false) : E.puttingBack(was)));
            if (was && !ids) return;
            const back = ids?.[0] ?? id;
            setForm((f) => {
              if (!draft) return;
              const now = f.programs[back];
              f.programs[back] = now
                ? { ...clone(now), name: draft.name, slots: draft.slots }
                : draft;
            });
            setCurrent(back);
            flush();
          }}
        >
          Undo
        </button>
      </>,
      10_000,
    );
  }

  /** After trying a change that was asked for: go back to how the program was, or keep it. */
  async function settle(id: string, back: boolean): Promise<void> {
    close();
    if ((await carryOut(E.settling(id, back))) && back) ctx.toast('It’s back to how it was.', 3000);
  }

  function ProgramsView() {
    const shownList = useLatest<Programs>(() => E.PROGRAMS, E.getPrograms, { source: latest });
    createEffect(
      () => shownList().data,
      (answer) => {
        // Not while saving: that fetches by itself, after what was typed has been sent.
        if (answer) queueMicrotask(() => !busy() && takeIn(answer));
      },
    );
    onSettled(() => {
      setStatus('');
      if (form.programs[current() ?? '']?.archived) setCurrent(null);
      return () => {
        close();
        const left = unsaved();
        if (!left.length) return;
        ctx.toast(
          <>
            <span>Unsaved changes in {left.map((p) => `“${E.nameOf(p)}”`).join(', ')}.</span>
            <button
              class="x word"
              onClick={() => {
                hideToast();
                void save(left.map((p) => p.id)).then(() => {
                  if (unsaved().length) ctx.toast(status());
                });
              }}
            >
              Save
            </button>
          </>,
          10_000,
        );
      };
    });
    const all = createMemo(() => E.inOrder(form.programs));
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
    function pick(slot: Slot): void {
      if (picking() === slot.id) {
        setPicking(null);
        return;
      }
      setQuery(emptyQuery(data().exercises[slot.exercise]?.pattern ?? ''));
      setPicking(slot.id);
    }
    const openName = (p: E.OwnProgram) => {
      const slot = p.slots.find((s) => s.id === opened());
      return slot ? (data().exercises[slot.exercise]?.name ?? null) : null;
    };
    const Finder = (p: { current?: string; onPick: (id: string) => void }) => (
      <ExerciseFinder
        exercises={data().exercises}
        limits={data().limits}
        current={p.current}
        query={query()}
        onQuery={setQuery}
        onPick={(id) => {
          p.onPick(id);
          setPicking(null);
        }}
      />
    );

    return (
      <>
        <div id="prpick">
          <div class="filt">
            <For each={tabs()} keyed={(p) => p.id}>
              {(p) => (
                <button
                  data-p={p().id}
                  aria-pressed={p().id === shown()?.id ? 'true' : 'false'}
                  data-unsaved={isChanged(p().id) ? '' : undefined}
                  title={isChanged(p().id) ? 'Unsaved changes' : undefined}
                  onClick={() => {
                    setCurrent(p().id);
                    close();
                    setStatus('');
                  }}
                >
                  {E.nameOf(p())}
                  {p().archived ? ' (archived)' : ''}
                </button>
              )}
            </For>
            <button
              data-a="newprog"
              onClick={() => {
                close();
                setForm((f) => {
                  setCurrent(E.addProgram(f.programs));
                });
                setRenaming(true);
              }}
            >
              + New
            </button>
            <button data-a="suggest" onClick={() => ctx.navigate('suggest')}>
              Get a suggestion
            </button>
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
          </div>
        </div>
        <div id="predit">
          <Show
            when={shown()}
            fallback={
              <p class="empty inset">
                <Switch fallback="Couldn’t fetch your programs. Try again in a while.">
                  <Match when={shownList().data}>
                    No programs in use. Tap “Get a suggestion”, or “+ New” to make your own.
                  </Match>
                  <Match when={shownList().loading}>Fetching your programs…</Match>
                  <Match when={shownList().why === 'offline'}>
                    No connection. Your programs show here when there is one.
                  </Match>
                  <Match when={shownList().why === 'login'}>
                    Log in again to see your programs.
                  </Match>
                </Switch>
              </p>
            }
          >
            {(p) => (
              <>
                <div class="ptitle inset">
                  <Show when={renaming()} fallback={<h2>{E.nameOf(p())}</h2>}>
                    <label class="lab">
                      Program name
                      <input
                        id="prname"
                        placeholder={E.NO_NAME}
                        value={p().name}
                        onInput={(e) => {
                          const v = e.currentTarget.value;
                          change(p().id, (x) => {
                            x.name = v;
                          });
                        }}
                      />
                    </label>
                  </Show>
                  <Show when={!renaming() && !p().archived && p().slots.length}>
                    <button
                      class="btn round"
                      data-a="change"
                      disabled={changed()}
                      onClick={() => ctx.navigate('change', { program: p().id })}
                    >
                      {changed() ? 'Save first' : 'Ask for a change'}
                    </button>
                  </Show>
                </div>
                <Show when={p().previous}>
                  {(old) => (
                    <div class="list" id="prprev">
                      <div class="under">
                        <p>
                          Changed {dateLabel(ymd(new Date(old().at)))}: “{old().wish}”
                        </p>
                        <div class="words">
                          <button
                            data-a="goback"
                            disabled={changed() || busy()}
                            onClick={() => void settle(p().id, true)}
                          >
                            Go back to how it was
                          </button>
                          <button
                            data-a="keep"
                            disabled={changed() || busy()}
                            onClick={() => void settle(p().id, false)}
                          >
                            Keep it
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </Show>
                <div class="list" id="prslots">
                  <For each={p().slots} keyed={(s) => s.id}>
                    {(slot, i) => (
                      <SlotEditor
                        slot={slot()}
                        index={i()}
                        last={i() === p().slots.length - 1}
                        open={opened() === slot().id}
                        onOpen={() => {
                          setOpened((o) => (o === slot().id ? null : slot().id));
                          setPicking(null);
                        }}
                        name={E.exerciseLabel(data(), slot().exercise)}
                        warning={warning(slot().exercise)}
                        swap={swapFor(slot().exercise)}
                        onSwap={(exercise) => changeSlot(p().id, slot().id, { exercise })}
                        onPicking={() => pick(slot())}
                        picker={
                          picking() === slot().id ? (
                            <Finder
                              current={slot().exercise}
                              onPick={(exercise) => changeSlot(p().id, slot().id, { exercise })}
                            />
                          ) : null
                        }
                        onChange={(part) => changeSlot(p().id, slot().id, part)}
                        onMove={(step) => change(p().id, (x) => E.moveSlot(x, i(), step))}
                        onRemove={() => change(p().id, (x) => E.removeSlot(x, i()))}
                      />
                    )}
                  </For>
                </div>
                <div class="pend inset">
                  <button
                    class="btn wide"
                    data-a="newslot"
                    onClick={() => {
                      setOpened(null);
                      setQuery(emptyQuery());
                      setPicking((was) => (was === 'add' ? null : 'add'));
                    }}
                  >
                    {picking() === 'add' ? 'Cancel' : 'Add an exercise'}
                  </button>
                  <Show when={picking() === 'add'}>
                    <Finder
                      onPick={(exercise) =>
                        change(p().id, (x) => {
                          setOpened(E.addSlot(x, exercise));
                        })
                      }
                    />
                  </Show>
                  <div class="words">
                    <button data-a="rename" onClick={() => setRenaming((r) => !r)}>
                      {renaming() ? 'Done with the name' : 'Rename'}
                    </button>
                    <Show when={p().archived}>
                      <button
                        data-a="unarchive"
                        disabled={busy()}
                        onClick={() => void putAway(p().id, 'restore')}
                      >
                        Use it again
                      </button>
                    </Show>
                    <Show when={p().logged && !p().archived}>
                      <button
                        data-a="archive"
                        disabled={busy()}
                        onClick={() => void putAway(p().id, 'archive')}
                      >
                        Archive
                      </button>
                    </Show>
                    <Show when={!p().logged}>
                      <button
                        class="warn"
                        data-a="delete"
                        disabled={busy()}
                        onClick={() => void putAway(p().id, 'delete')}
                      >
                        Delete
                      </button>
                    </Show>
                  </div>
                </div>
                <ProgramBar
                  program={p()}
                  saved={form.saved[p().id]}
                  changed={changed()}
                  open={openName(p())}
                  busy={busy()}
                  status={status()}
                  onSave={() => void save([p().id])}
                  onDiscard={() => discard(p().id)}
                  latest={latest}
                />
              </>
            )}
          </Show>
        </div>
      </>
    );
  }
  const changeSlot = (program: string, slot: string, part: Partial<Slot>) =>
    change(program, (x) => {
      const s = x.slots.find((o) => o.id === slot);
      if (s) Object.assign(s, part);
    });

  return {
    View: ProgramsView,
    reset(o) {
      // Something else altogether: an import, or someone logged out.
      if (!o?.external)
        setForm((f) => {
          f.programs = {};
          f.saved = {};
        });
    },
  };
}
