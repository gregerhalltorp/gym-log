// Train screen: program tiles, the session for the chosen program and date, and one card
// per exercise. State lives here; ProgramTiles and EntryCard only display and report changes.
// Rules: session.ts (what to show), form.ts (editing) and finish.ts (the summary).

import './train.css';
import { alternatives } from '@features/exercises';
import { progress } from '@features/progress';
import { start as startTimer } from '@features/timer';
import type { AppContext, Slice } from '@shared/context';
import * as store from '@shared/store';
import {
  clone,
  orderedEntries,
  programList,
  sessionHasData,
  sessionsNewestFirst,
} from '@trana/core/data';
import { dateLabel, today } from '@trana/core/format';
import { verdict, verdictText } from '@trana/core/limits';
import { doneWork, muscleLoads } from '@trana/core/muscle-load';
import type { Data, Exercise } from '@trana/core/types';
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  For,
  flush,
  onSettled,
  Show,
  snapshot,
} from 'solid-js';
import { EntryCard, type PickerOption } from './EntryCard';
import { FinishedPanel } from './FinishedPanel';
import { sessionSummary, summaryLine } from './finish';
import {
  addSet,
  carryWeight,
  type EntryForm,
  follow,
  fromForm,
  removeSet,
  type SessionForm,
  toForm,
  useLastWeights,
} from './form';
import { ProgramTiles, type Tile } from './ProgramTiles';
import {
  inProgress,
  isNewDay,
  lastFor,
  latestNumber,
  numberOf,
  openSession,
  pickExercise,
  upNext,
} from './session';

const blank = (): SessionForm => ({
  id: '',
  date: '',
  started: 0,
  program: '',
  programName: '',
  entries: [],
});

/** Route params: the session to open (from History's Edit), or none for the one in progress or up next. */
export interface TrainProps extends Record<string, unknown> {
  params?: { program?: string; date?: string; n?: string };
}

export function create(ctx: AppContext): Slice<TrainProps> {
  const data = (): Data => ctx.data();
  const [programId, setProgramId] = createSignal<string | null>(null);
  const [date, setDate] = createSignal(today());
  /** Shows the "Saved" note for a moment. */
  const [saved, setSaved] = createSignal(false);
  let savedTimer: ReturnType<typeof setTimeout> | undefined;
  const [form, setForm] = createStore<SessionForm>(blank());
  let touched = false;
  /** What "today" was when the date on screen was chosen; see isNewDay. */
  let followed = today();
  let lastEdit = 0;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** What's on screen has been saved. If it's no longer there, it was deleted. */
  let stored = false;
  const deleted = () => stored && saveTimer === undefined && !ctx.data().sessions[form.id];

  /**
   * Open a program's session on a date: number `n`, or the latest that day. Without a program,
   * the workout in progress or the program up next. The draft is a copy of
   * the saved data at this moment, so it reads a plain snapshot, not the live store: what's
   * being typed must not change when the data does.
   */
  function open(program: string | null, sessionDate: string, n?: number): void {
    const d = snapshot(ctx.data()) as Data;
    const pid =
      program && d.programs[program]
        ? program
        : (inProgress(d, today())?.program ?? upNext(d, today()));
    const session = pid
      ? openSession(d, sessionDate, pid, n ?? (latestNumber(d, sessionDate, pid) || 1))
      : null;
    setProgramId(pid);
    setDate(sessionDate);
    const next = session ? toForm(session) : blank();
    setForm((f) => (follow(f, next) ? undefined : next));
    touched = false;
    stored = !!session && !!d.sessions[session.id];
  }

  /** The number of the session on screen, to open the same one again. */
  const shownNumber = () => (form.id ? numberOf(ctx.data(), form) : undefined);

  /** The app stayed open overnight: the date on screen is no longer today. */
  const newDay = () =>
    isNewDay({ shown: date(), followed, today: today(), lastEdit, now: Date.now() });

  /** What the URL asks Train to show; see TrainView. */
  function openFromUrl(
    program: string | undefined,
    sessionDate: string | undefined,
    n: string | undefined,
  ): void {
    if (program) {
      const day = sessionDate || today();
      const number = Math.max(1, Math.floor(Number(n)) || 1);
      followed = today();
      if (form.program !== program || form.date !== day || shownNumber() !== number || deleted()) {
        saveNow();
        open(program, day, number);
      }
    } else if (newDay()) {
      saveNow();
      followed = today();
      open(null, today());
    } else if (deleted()) open(programId(), date());
    else if (!touched) open(programId(), date(), shownNumber());
  }

  /* ---------- Saving ---------- */

  /** Save the draft if it has unsaved changes. */
  function saveNow(): void {
    if (saveTimer === undefined) return;
    clearTimeout(saveTimer);
    saveTimer = undefined;
    flush(); // apply pending edits before reading the form
    const s = fromForm(snapshot(form) as SessionForm);
    if (!s.id) return;
    if (!sessionHasData(s) && !ctx.data().sessions[s.id]) return;
    const ok = ctx.update((d) => {
      d.sessions[s.id] = clone({ ...s, updated: Date.now() });
    });
    if (!ok) {
      ctx.toast('Couldn’t save on this device.');
      return;
    }
    stored = true;
    setSaved(true);
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => setSaved(false), 1500);
  }
  function changed(): void {
    touched = true;
    lastEdit = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }
  /** Change one entry in the form and schedule a save. */
  function edit(entry: EntryForm, change: (e: EntryForm) => void): void {
    const i = form.entries.indexOf(entry);
    if (i < 0) return;
    setForm((f) => {
      const e = f.entries[i];
      if (e) change(e);
    });
    changed();
  }
  /** Mark the session finished and show the summary; "Up next" moves on. */
  function finish(): void {
    setForm((f) => {
      f.finished = Date.now();
    });
    changed();
    lastEdit = 0; // the workout is over: a new day may start (isNewDay)
    saveNow();
    window.scrollTo(0, 0);
  }
  function unfinish(): void {
    setForm((f) => {
      delete f.finished;
    });
    changed();
    saveNow();
  }
  /** What exercises were marked as before "This hurt", for Undo. */
  const before: Record<string, Exercise['feels']> = {};
  function markHurt(id: string, hurts: boolean): void {
    ctx.update((d) => {
      const x = d.exercises[id];
      if (!x) return;
      if (hurts) {
        before[id] = x.feels;
        x.feels = 'hurts';
      } else if (before[id]) x.feels = before[id];
      else delete x.feels;
    });
  }

  /* ---------- Screen ---------- */

  function TrainView(props: TrainProps) {
    // The URL asks for a session (#/train/:program/:date, and /2 for the second one that day) or, at #/train, for the one on
    // screen again (picking up program changes made elsewhere) unless it's being typed.
    // A change of URL is handled like a tap: the effect only notices it, and opening (which
    // saves, reads the data and fills the draft) runs as its own task just after.
    createEffect(
      () => [props.params?.program, props.params?.date, props.params?.n] as const,
      ([program, sessionDate, n]) => {
        queueMicrotask(() => openFromUrl(program, sessionDate, n));
      },
    );
    /** Picking another program or date here: the URL no longer names what's on screen. */
    function choose(program: string | null, sessionDate: string, n?: number): void {
      saveNow();
      followed = today();
      open(program, sessionDate, n);
      if (props.params?.program) ctx.navigate('train', undefined, { replace: true });
    }

    /** Another session of the same program on the same date. */
    function again(): void {
      const pid = programId();
      if (!pid) return;
      choose(pid, date(), latestNumber(ctx.data(), date(), pid) + 1);
      window.scrollTo(0, 0);
    }
    const hasData = createMemo(() => sessionHasData(fromForm(form)));
    const nextName = () => {
      const d = data();
      const id = upNext(d, today());
      return id ? (d.programs[id]?.name ?? null) : null;
    };

    onSettled(() => {
      const away = () => {
        if (saveTimer) saveNow();
      };
      // Back in the app on a new day: show today, with the program up next.
      const check = () => {
        if (document.visibilityState === 'hidden') away();
        else if (newDay()) choose(null, today());
      };
      addEventListener('pagehide', away);
      document.addEventListener('visibilitychange', check);
      return () => {
        removeEventListener('pagehide', away);
        document.removeEventListener('visibilitychange', check);
      };
    });

    const tiles = createMemo<Tile[]>(() => {
      const d = data();
      const next = upNext(d, today());
      const going = inProgress(d, today())?.program;
      const sessions = sessionsNewestFirst(d);
      return programList(d).map((p) => ({
        id: p.id,
        name: p.name,
        inProgress: p.id === going,
        upNext: p.id === next,
        lastDate: sessions.find((s) => s.program === p.id)?.date ?? null,
      }));
    });
    const entries = createMemo(() => orderedEntries(data(), form));
    const slotOf = (e: EntryForm) =>
      data().programs[form.program]?.slots.find((s) => s.id === e.slot);
    const warning = (id: string) => {
      const x = data().exercises[id];
      return x ? verdictText(verdict(x, data().limits)) : '';
    };
    const careful = (id: string) => {
      const x = data().exercises[id];
      return !!x && verdict(x, data().limits).level === 'careful';
    };
    const options = (e: EntryForm): PickerOption[] => {
      const d = data();
      const planned = slotOf(e)?.exercise ?? e.exercise;
      const alts = alternatives(d, planned);
      const ids = [planned, ...alts.map((a) => a.id)];
      if (!ids.includes(e.exercise)) ids.push(e.exercise);
      return ids.map((id) => {
        const a = alts.find((x) => x.id === id);
        return {
          id,
          label:
            (d.exercises[id]?.name ?? id) +
            (id === planned
              ? ' (planned)'
              : a && a.direction !== 'similar'
                ? ` · ${a.direction}`
                : '') +
            (careful(id) ? ' · careful' : ''),
        };
      });
    };

    return (
      <>
        <Show when={tiles().length}>
          <ProgramTiles
            tiles={tiles()}
            selected={programId()}
            onSelect={(id) => choose(id, date())}
          />
          <div class="bar">
            <input
              type="date"
              id="date"
              aria-label="Session date"
              value={date()}
              onChange={(e) => choose(programId(), e.currentTarget.value || today())}
            />
          </div>
        </Show>
        {/* Always there, so screen readers announce it; visible while it has text. */}
        <div id="saved" role="status">
          {saved() ? 'Saved' : ''}
        </div>
        <div id="cards">
          <Show when={!store.available}>
            <div class="panel notice">
              <p>
                This browser won’t let the app save data. Open it from your Home Screen, or turn off
                private browsing.
              </p>
            </div>
          </Show>
          <Show when={!tiles().length}>
            <div class="panel notice" id="start">
              <h2>No programs yet</h2>
              <p>
                A program is one workout: which exercises, and how many sets. Say how often you want
                to train and what for, and get a suggestion from Claude, an AI. Or pick the
                exercises yourself.
              </p>
              <div class="acts">
                <button class="btn pri" data-a="suggest" onClick={() => ctx.navigate('suggest')}>
                  Get a suggestion
                </button>
                <button class="btn" data-a="programs" onClick={() => ctx.navigate('programs')}>
                  Make my own
                </button>
                <button class="btn" data-a="import" onClick={() => ctx.navigate('app')}>
                  Log in or import a backup
                </button>
              </div>
            </div>
          </Show>
          <Show when={form.finished}>
            <FinishedPanel
              summary={summaryLine(sessionSummary(data(), fromForm(form)))}
              loads={muscleLoads(data(), doneWork(fromForm(form).entries))}
              next={nextName()}
              againLabel={
                date() === today() ? 'Start a new session' : `Add another on ${dateLabel(date())}`
              }
              onAgain={again}
              onUndo={unfinish}
            />
          </Show>
          <Show when={programId()}>
            <For
              each={entries()}
              fallback={
                <p class="empty">This program has no exercises yet. Add some under Program.</p>
              }
            >
              {(e) => (
                <EntryCard
                  index={form.entries.indexOf(e)}
                  entry={e}
                  slot={slotOf(e)}
                  exercise={data().exercises[e.exercise]}
                  last={lastFor(data(), e.exercise, form.id)}
                  progress={() => progress(data(), e.exercise)}
                  options={options(e)}
                  onSet={(i, field, text) =>
                    edit(e, (x) => {
                      const s = x.sets[i];
                      if (s) s[field] = text;
                    })
                  }
                  onWeightDone={(i) => edit(e, (x) => carryWeight(x, i))}
                  warning={warning(e.exercise)}
                  onHurt={(hurts) => markHurt(e.exercise, hurts)}
                  onNote={(text) =>
                    edit(e, (x) => {
                      x.note = text;
                    })
                  }
                  onPick={(id) =>
                    edit(e, (x) => {
                      pickExercise(ctx.data(), x, id);
                    })
                  }
                  onAddSet={() => edit(e, addSet)}
                  onRemoveSet={() => edit(e, removeSet)}
                  onSkip={(skipped) =>
                    edit(e, (x) => {
                      x.skipped = skipped;
                    })
                  }
                  onUseLast={() =>
                    edit(e, (x) => useLastWeights(x, lastFor(ctx.data(), x.exercise, form.id)))
                  }
                  onRest={startTimer}
                />
              )}
            </For>
            <Show when={entries().length && !form.finished}>
              <button class="btn pri" id="finish" disabled={!hasData()} onClick={finish}>
                Finish session
              </button>
            </Show>
          </Show>
        </div>
      </>
    );
  }

  return {
    View: TrainView,
    leave() {
      if (saveTimer) saveNow();
    },
    reset({ external = false } = {}) {
      if (external && deleted()) open(programId(), date());
      else if (external && touched)
        return; // keep what's being typed here
      else if (external) open(programId(), date(), shownNumber());
      else open(null, date());
    },
  };
}
