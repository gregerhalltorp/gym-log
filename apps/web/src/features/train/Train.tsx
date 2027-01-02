// Train screen: the session for the chosen program and date, as a list of exercises with one
// open at a time, and a bar with the rest and what comes next. State lives here; the components
// only display and report changes. Rules: session.ts (what to show), form.ts (editing), sets.ts
// (set by set) and finish.ts (the summary).

import './train.css';
import { type Latest, theLatest, useLatest, WORKOUTS } from '@features/latest';
import { start as startTimer, stop as stopTimer } from '@features/timer';
import type { AppContext, Slice } from '@shared/context';
import { minutes, minutesText } from '@shared/duration';
import * as store from '@shared/store';
import type { Workouts } from '@trana/api';
import { clone, inProgress, orderedEntries, sessionHasData, sessionsOn } from '@trana/core/data';
import { dateLabel, restSeconds, today } from '@trana/core/format';
import { verdictText } from '@trana/core/limits';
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
import { getWorkouts, setShown } from './ask';
import { EntryCard, type PickerOption } from './EntryCard';
import { FinishedPanel } from './FinishedPanel';
import {
  addSet,
  type EntryForm,
  follow,
  fromForm,
  removeSet,
  type SessionForm,
  toEntryForm,
  toForm,
} from './form';
import { ProgramTiles, type Tile, when } from './ProgramTiles';
import {
  fromCopy,
  isNewDay,
  lastDates,
  lastFor,
  latestNumber,
  NOTHING,
  newEntries,
  numberOf,
  openSession,
  pickExercise,
  programOf,
  upNext,
} from './session';
import { isDone, isOver, nextEntry, nextSet, shownSet, startFrom } from './sets';
import { WorkoutBar } from './WorkoutBar';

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

/** `latest`: another, for tests. */
export function create(ctx: AppContext, latest: Latest = theLatest): Slice<TrainProps> {
  const data = (): Data => ctx.data();
  /** What the server has prepared; `w` for the rules, `workouts()` for what's on screen. */
  let w = NOTHING;
  const [workouts, setWorkouts] = createSignal<Workouts>(w);
  /** It's from the server, now or earlier, and not put together from the phone's copy. */
  let prepared = false;
  /** The same, for what's on screen. */
  const [isPrepared, setIsPrepared] = createSignal(false);
  function take(next: Workouts): void {
    w = next;
    setIsPrepared(prepared);
    setWorkouts(() => next);
  }
  /** An answer without programs is no help: some may have been made here just now. */
  function use(answer: Workouts): void {
    prepared = answer.programs.length > 0;
    if (prepared) take(answer);
  }
  /** Until the server has answered: what it said last time, or else the phone's own copy. */
  function makeDo(): void {
    if (prepared) return;
    const seen = latest.seen<Workouts>(WORKOUTS);
    if (seen) use(seen);
    if (!prepared) take(fromCopy(snapshot(ctx.data()) as Data));
  }
  const [programId, setProgramId] = createSignal<string | null>(null);
  const [date, setDate] = createSignal(today());
  /** Shows the "Saved" note for a moment. */
  const [saved, setSaved] = createSignal(false);
  let savedTimer: ReturnType<typeof setTimeout> | undefined;
  const [form, setForm] = createStore<SessionForm>(blank());
  /** A finished workout is locked; this opens an older one for changes. */
  const [editing, setEditing] = createSignal(false);
  const locked = () => !!form.finished && !editing();
  /** The exercise that's open, by its place in the form. */
  const [opened, setOpened] = createSignal<number | null>(null);
  /**
   * The set that was tapped or is being changed; null for the first that isn't done. `again`: it
   * was done already, and is being corrected.
   */
  const [at, setAt] = createSignal<{ set: number; again: boolean } | null>(null);
  /** The programs and the date, to choose another. */
  const [choosing, setChoosing] = createSignal(false);
  const inOrder = (f: SessionForm) => orderedEntries(programOf(w, f.program)?.slots ?? [], f);
  /** Open the first exercise with something left to do; none in a finished workout. */
  function openFirst(f: SessionForm): void {
    const first = f.finished ? null : nextEntry(inOrder(f), null);
    setOpened(first ? f.entries.indexOf(first) : null);
    setAt(null);
  }
  /** The time, for how long the workout has been going. */
  const [now, setNow] = createSignal(Date.now());
  /** What "today" was when the date on screen was chosen; see isNewDay. */
  let followed = today();
  let lastEdit = 0;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  /**
   * Something on screen isn't saved: it was typed just now, saving failed, or there's nothing
   * worth saving yet. Only then does the screen have something of its own to keep. Otherwise
   * it shows what's saved; see `refresh`.
   */
  let unsaved = false;
  /** What's on screen has been saved. If it's no longer there, it was deleted. */
  let stored = false;
  const deleted = () => stored && !unsaved && !ctx.data().sessions[form.id];

  /**
   * Open a program's session on a date: number `n`, or the latest that day. Without a program,
   * the workout in progress or the program up next. The draft is a copy of
   * the saved data at this moment, so it reads a plain snapshot, not the live store: what's
   * being typed must not change when the data does.
   */
  function open(program: string | null, sessionDate: string, n?: number): void {
    const d = snapshot(ctx.data()) as Data;
    // An old workout can be of a program that's no longer in use.
    const known = (id: string) => programOf(w, id) || sessionsOn(d, sessionDate, id).length;
    const pid =
      program && known(program)
        ? program
        : (inProgress(d, today())?.program ?? upNext(w, d, today()));
    const session = pid
      ? openSession(w, d, sessionDate, pid, n ?? (latestNumber(d, sessionDate, pid) || 1))
      : null;
    setProgramId(pid);
    setDate(sessionDate);
    const next = session ? toForm(session) : blank();
    // The same workout, or still the one nothing has been logged in: what's open stays open.
    const same =
      form.id === next.id ||
      (!stored &&
        !(session && d.sessions[session.id]) &&
        form.program === next.program &&
        form.date === next.date);
    if (!same) openFirst(next);
    setForm((f) => (follow(f, next) ? undefined : next));
    unsaved = false;
    stored = !!session && !!d.sessions[session.id];
    setNow(Date.now());
  }

  /** Something may have changed: another tab, another phone, or what the server prepared. */
  function refresh(): void {
    makeDo();
    if (!unsaved) {
      open(programId(), date(), deleted() ? undefined : shownNumber());
      return;
    }
    const added = newEntries(w, snapshot(form) as SessionForm);
    if (added.length)
      setForm((f) => {
        f.entries.push(...added.map(toEntryForm));
      });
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
    setEditing(false);
    makeDo();
    if (program) {
      const day = sessionDate || today();
      const number = Math.max(1, Math.floor(Number(n)) || 1);
      followed = today();
      if (form.program !== program || form.date !== day || shownNumber() !== number) {
        saveNow();
        open(program, day, number);
      } else refresh();
    } else if (newDay()) {
      saveNow();
      followed = today();
      open(null, today());
    } else refresh();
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
    // The first thing logged is when it started, not when the screen was opened.
    if (!stored) s.started = Date.now();
    const ok = ctx.update((d) => {
      d.sessions[s.id] = clone({ ...s, updated: Date.now() });
    });
    if (!ok) {
      ctx.toast('Couldn’t save on this device.');
      return;
    }
    if (!stored)
      setForm((f) => {
        f.started = s.started;
      });
    unsaved = false;
    stored = true;
    setNow(Date.now());
    setSaved(true);
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => setSaved(false), 1500);
  }
  function changed(): void {
    unsaved = true;
    lastEdit = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }
  /** Change one entry in the form and schedule a save. */
  function edit(entry: EntryForm, change: (e: EntryForm) => void): void {
    const i = form.entries.indexOf(entry);
    if (i < 0 || locked()) return;
    setForm((f) => {
      const e = f.entries[i];
      if (e) change(e);
    });
    changed();
  }
  /** Mark the session finished and show the summary; "Up next" moves on. */
  function finish(): void {
    stopTimer();
    saveNow(); // so it has a start, also if everything was typed just now
    setForm((f) => {
      f.finished = Date.now();
    });
    changed();
    setOpened(null);
    lastEdit = 0; // the workout is over: a new day may start (isNewDay)
    saveNow();
    window.scrollTo(0, 0);
  }
  function unfinish(): void {
    if (date() !== today()) {
      saveNow();
      setEditing((e) => !e); // an older one stays finished
      return;
    }
    setForm((f) => {
      delete f.finished;
    });
    changed();
    saveNow();
    flush();
    openFirst(form);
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

  /** How much a tap changes the weight of an exercise; remembered with it. */
  function chooseStep(id: string, kg: number): void {
    ctx.update((d) => {
      const x = d.exercises[id];
      if (x) x.step = kg;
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
    const going = createMemo(() => inProgress(data(), today()));
    // Nothing in it changes during a workout, so it isn't asked for after every set.
    const asked = useLatest(() => WORKOUTS, getWorkouts, {
      source: latest,
      hold: () => !!going(),
    });
    createEffect(
      () => asked().data,
      (next) => {
        if (next)
          queueMicrotask(() => {
            use(next);
            refresh();
          });
      },
    );
    /** Picking another program or date here: the URL no longer names what's on screen. */
    function choose(program: string | null, sessionDate: string, n?: number): void {
      saveNow();
      followed = today();
      setEditing(false);
      setChoosing(false);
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
    const openEntry = () => {
      const i = opened();
      return i === null ? null : (form.entries[i] ?? null);
    };
    /** The set being done in the exercise that's open. */
    const currentSet = () => {
      const e = openEntry();
      if (!e || locked()) return null;
      const picked = at();
      return picked && picked.set < e.sets.length ? picked.set : nextSet(e);
    };
    /** Open an exercise, and make sure its top is in view: the one above it just closed. */
    function openOne(i: number | null): void {
      setOpened(i);
      setAt(null);
      flush();
      const el = document.querySelector(`.entry[data-e="${i}"]`);
      const top = el?.getBoundingClientRect().top ?? 100;
      if (top < 60 || top > innerHeight * 0.6) el?.scrollIntoView();
    }
    function changeSet(e: EntryForm, i: number, field: 'w' | 'r', text: string): void {
      // It stays the one being done, also once it has reps.
      const s = e.sets[i];
      if (s && at()?.set !== i) setAt({ set: i, again: isDone(s) });
      edit(e, (x) => {
        const mine = x.sets[i];
        if (mine) mine[field] = text;
      });
    }
    const fromOf = (e: EntryForm, i: number) =>
      startFrom(e, i, lastFor(w, e.exercise, form.id), slotOf(e));
    /** What the button at the bottom does, and says. */
    const next = (): { label: string; can: boolean; go: () => void } => {
      const e = openEntry();
      const i = currentSet();
      const set = e && i !== null ? e.sets[i] : undefined;
      if (e && set && i !== null) {
        if (at()?.again) return { label: 'Done', can: true, go: () => setAt(null) };
        const shown = shownSet(set, fromOf(e, i));
        return {
          label: `Set ${i + 1} done`,
          can: isDone(shown),
          go: () => {
            edit(e, (x) => {
              const mine = x.sets[i];
              if (!mine) return;
              if (exercise(x.exercise)?.weighted !== false) mine.w = shown.w;
              mine.r = shown.r;
            });
            setAt(null);
            const rest = restOf(e);
            if (rest) startTimer(rest);
          },
        };
      }
      const then = nextEntry(entries(), e);
      return then
        ? { label: 'Next exercise', can: true, go: () => openOne(form.entries.indexOf(then)) }
        : { label: 'Finish', can: hasData(), go: finish };
    };
    const restOf = (e: EntryForm) => restSeconds(slotOf(e)?.rest);
    const openRest = () => {
      const e = openEntry();
      return e ? restOf(e) : 0;
    };
    /** "1 of 6 done". */
    const progress = () => {
      const counted = form.entries.filter((e) => !e.skipped);
      return `${counted.filter(isOver).length} of ${counted.length} done`;
    };
    const hasData = createMemo(() => sessionHasData(fromForm(form)));
    /** "42 min", while it's going on. */
    const elapsed = () => {
      if (form.finished || !data().sessions[form.id]) return '';
      const n = minutes(form, now());
      return n === null ? '' : minutesText(n);
    };
    const nextName = () => {
      const id = upNext(workouts(), data(), today());
      return programOf(workouts(), id)?.name ?? null;
    };

    onSettled(() => {
      setShown(true);
      const away = () => {
        if (saveTimer) saveNow();
      };
      // Back in the app on a new day: show today, with the program up next.
      const check = () => {
        if (document.visibilityState === 'hidden') away();
        else {
          setNow(Date.now());
          if (newDay()) choose(null, today());
        }
      };
      const clock = setInterval(() => setNow(Date.now()), 10_000);
      addEventListener('pagehide', away);
      document.addEventListener('visibilitychange', check);
      return () => {
        setShown(false);
        clearInterval(clock);
        removeEventListener('pagehide', away);
        document.removeEventListener('visibilitychange', check);
      };
    });

    const tiles = createMemo<Tile[]>(() => {
      const next = upNext(workouts(), data(), today());
      const last = lastDates(workouts(), data(), today());
      return workouts().programs.map((p) => ({
        id: p.id,
        name: p.name,
        inProgress: p.id === going()?.program,
        upNext: p.id === next,
        lastDate: last.get(p.id) || null,
      }));
    });
    const program = () => programOf(workouts(), form.program);
    /** Before anything is logged: "Up next", or when it was last done. */
    const about = () => {
      const t = tiles().find((x) => x.id === programId());
      return t ? when(t) : '';
    };
    const entries = createMemo(() => orderedEntries(program()?.slots ?? [], form));
    const slotOf = (e: EntryForm) => program()?.slots.find((s) => s.id === e.slot);
    const exercise = (id: string) => workouts().exercises[id];
    /** These two are from the phone's copy, where they're changed, until exercises move too (5e). */
    const stepOf = (id: string) => data().exercises[id]?.step ?? exercise(id)?.step ?? 2.5;
    const hurts = (id: string) => data().exercises[id]?.feels === 'hurts';
    const warning = (id: string) => {
      if (hurts(id)) return verdictText({ level: 'avoid', why: 'hurts' });
      const said = exercise(id)?.warning;
      return said && said.why !== 'hurts' ? verdictText(said) : '';
    };
    const careful = (id: string) => exercise(id)?.warning?.level === 'careful';
    const options = (e: EntryForm): PickerOption[] => {
      const slot = slotOf(e);
      const planned = slot?.exercise ?? e.exercise;
      const others = slot?.options ?? [];
      const ids = [planned, ...others.map((o) => o.exercise)];
      if (!ids.includes(e.exercise)) ids.push(e.exercise);
      return ids.map((id) => {
        const than = others.find((o) => o.exercise === id)?.than;
        return {
          id,
          label:
            (exercise(id)?.name ?? id) +
            (id === planned ? ' (planned)' : than && than !== 'similar' ? ` · ${than}` : '') +
            (careful(id) ? ' · careful' : ''),
        };
      });
    };

    return (
      <>
        <Show when={tiles().length}>
          <div class="thead">
            <div>
              <h2>{program()?.name ?? form.programName}</h2>
              <p class="mute">
                <Show when={date() !== today()}>{dateLabel(date())}, </Show>
                <Show when={data().sessions[form.id]} fallback={about()}>
                  <span id="tdone">{form.finished ? 'finished' : progress()}</span>
                  <Show when={elapsed()}>
                    {(t) => (
                      <>
                        , <span id="elapsed">{t()}</span>
                      </>
                    )}
                  </Show>
                </Show>
              </p>
            </div>
            <button
              class="btn round"
              id="change"
              aria-expanded={choosing() ? 'true' : 'false'}
              onClick={() => setChoosing((c) => !c)}
            >
              {choosing() ? 'Close' : 'Change'}
            </button>
          </div>
          <div id="choose" hidden={!choosing()}>
            <ProgramTiles
              tiles={tiles()}
              selected={programId()}
              onSelect={(id) => choose(id, date())}
            />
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
                  Import a backup
                </button>
              </div>
            </div>
          </Show>
          <Show when={form.finished}>
            <FinishedPanel
              session={form.id}
              took={minutes(form, now())}
              latest={latest}
              next={nextName()}
              againLabel={
                date() === today() ? 'Start a new session' : `Add another on ${dateLabel(date())}`
              }
              canAgain={!!program()}
              onAgain={again}
              undoLabel={date() === today() ? 'Not finished' : editing() ? 'Done' : 'Edit'}
              onUndo={unfinish}
            />
          </Show>
          <Show when={programId()}>
            <div class="list">
              <For
                each={entries()}
                fallback={
                  <p class="empty">This program has no exercises yet. Add some under Program.</p>
                }
              >
                {(e) => (
                  <EntryCard
                    index={form.entries.indexOf(e)}
                    locked={locked()}
                    open={openEntry() === e}
                    onOpen={() => openOne(openEntry() === e ? null : form.entries.indexOf(e))}
                    set={openEntry() === e ? currentSet() : null}
                    onPickSet={(set) => {
                      const s = e.sets[set];
                      if (s) setAt({ set, again: isDone(s) });
                    }}
                    entry={e}
                    slot={slotOf(e)}
                    latest={latest}
                    inUse={!!program()}
                    exercise={exercise(e.exercise)}
                    hurts={hurts(e.exercise)}
                    noAnswer={!isPrepared()}
                    last={lastFor(workouts(), e.exercise, form.id)}
                    options={options(e)}
                    onSet={(i, field, text) => changeSet(e, i, field, text)}
                    step={stepOf(e.exercise)}
                    onStep={(kg) => chooseStep(e.exercise, kg)}
                    warning={warning(e.exercise)}
                    onHurt={(hurts) => markHurt(e.exercise, hurts)}
                    onNote={(text) =>
                      edit(e, (x) => {
                        x.note = text;
                      })
                    }
                    onPick={(id) =>
                      edit(e, (x) => {
                        pickExercise(w, x, id);
                      })
                    }
                    onAddSet={() => {
                      edit(e, addSet);
                      setAt(null);
                    }}
                    onRemoveSet={() => {
                      edit(e, removeSet);
                      setAt(null);
                    }}
                    onSkip={(skipped) => {
                      edit(e, (x) => {
                        x.skipped = skipped;
                      });
                      if (skipped) openOne(null);
                    }}
                  />
                )}
              </For>
            </div>
            <Show when={entries().length && !form.finished}>
              <button class="btn" id="finish" disabled={!hasData()} onClick={finish}>
                Finish session
              </button>
            </Show>
            <Show when={entries().length && !locked()}>
              <WorkoutBar
                rest={openRest()}
                label={next().label}
                disabled={!next().can}
                onNext={() => next().go()}
              />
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
      if (external) {
        refresh();
        return;
      }
      // All of it is something else now: an import, or someone logged out.
      prepared = false;
      makeDo();
      open(null, date());
    },
  };
}
