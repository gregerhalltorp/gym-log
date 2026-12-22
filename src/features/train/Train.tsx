// Train screen: program tiles, the session for the chosen program and date, and one card
// per exercise. State lives here; ProgramTiles and EntryCard only display and report changes.
// Rules: session.ts (what to show) and form.ts (editing).

import './train.css';
import { createMemo, createSignal, createStore, flush, For, Show, snapshot } from 'solid-js';
import { render } from '@solidjs/web';
import { $ } from '@shared/dom';
import { clone, orderedEntries, programList, sessionHasData, sessionId, sessionsNewestFirst } from '@shared/data';
import { today } from '@shared/format';
import * as store from '@shared/store';
import type { AppContext, SliceView, ViewParams } from '@shared/context';
import type { Data } from '@shared/types';
import { alternatives } from '@features/exercises';
import { start as startTimer } from '@features/timer';
import { upNext, lastFor, openSession, pickExercise } from './session';
import { toForm, fromForm, addSet, removeSet, useLastWeights, type EntryForm, type SessionForm } from './form';
import { ProgramTiles, type Tile } from './ProgramTiles';
import { EntryCard, type PickerOption } from './EntryCard';

const blank = (): SessionForm => ({ id: '', date: '', program: '', programName: '', entries: [] });

export function mount(ctx: AppContext): SliceView {
  /** Bumped when the data changed outside Train, so everything derived from it is recomputed. */
  const [rev, setRev] = createSignal(0);
  const data = (): Data => { rev(); return ctx.data(); };
  const [programId, setProgramId] = createSignal<string | null>(null);
  const [date, setDate] = createSignal(today());
  const [status, setStatus] = createSignal('');
  const [form, setForm] = createStore<SessionForm>(blank());
  let touched = false;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  /** Open the session for a program (or the one up next) on a date. */
  function open(program: string | null, day: string): void {
    const d = ctx.data();
    const pid = program && d.programs[program] ? program : upNext(d);
    setProgramId(pid);
    setDate(day);
    setForm(() => (pid ? toForm(openSession(d, day, pid)) : blank()));
    setStatus(pid && d.sessions[sessionId(day, pid)] ? 'Saved' : '');
    setRev(r => r + 1);
    touched = false;
  }

  /* ---------- Saving ---------- */

  function saveNow(): void {
    clearTimeout(saveTimer); saveTimer = undefined;
    flush(); // apply pending edits before reading the form
    const s = fromForm(snapshot(form) as SessionForm);
    if (!s.id) return;
    const d = ctx.data();
    if (!sessionHasData(s) && !d.sessions[s.id]) { setStatus(''); return; }
    d.sessions[s.id] = clone({ ...s, updated: Date.now() });
    setStatus(ctx.save() ? 'Saved' : 'Couldn’t save on this device');
  }
  function changed(): void {
    touched = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }
  /** Change one entry in the form and schedule a save. */
  function edit(entry: EntryForm, change: (e: EntryForm) => void): void {
    const i = form.entries.indexOf(entry);
    if (i < 0) return;
    setForm(f => { change(f.entries[i]!); });
    changed();
  }
  addEventListener('pagehide', () => { if (saveTimer) saveNow(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) saveNow(); });

  /* ---------- Screen ---------- */

  function TrainView() {
    const tiles = createMemo<Tile[]>(() => {
      const d = data(), next = upNext(d), sessions = sessionsNewestFirst(d);
      return programList(d).map(p => ({ id: p.id, name: p.name, upNext: p.id === next, lastDate: sessions.find(s => s.program === p.id)?.date ?? null }));
    });
    const entries = createMemo(() => orderedEntries(data(), form));
    const slotOf = (e: EntryForm) => data().programs[form.program]?.slots.find(s => s.id === e.slot);
    const options = (e: EntryForm): PickerOption[] => {
      const d = data(), planned = slotOf(e)?.exercise ?? e.exercise, alts = alternatives(d, planned);
      const ids = [planned, ...alts.map(a => a.id)];
      if (!ids.includes(e.exercise)) ids.push(e.exercise);
      return ids.map(id => {
        const a = alts.find(x => x.id === id);
        return { id, label: (d.exercises[id]?.name ?? id) + (id === planned ? ' (planned)' : a && a.direction !== 'similar' ? ` · ${a.direction}` : '') };
      });
    };

    return (
      <>
        <ProgramTiles tiles={tiles()} selected={programId()} onSelect={id => { saveNow(); open(id, date()); }} />
        <div class="bar">
          <input type="date" id="date" aria-label="Session date" value={date()}
            onChange={e => { saveNow(); open(programId(), e.currentTarget.value || today()); }} />
          <span id="status" role="status">{status()}</span>
        </div>
        <div id="cards">
          <Show when={!store.available}>
            <div class="panel notice"><p>This browser won’t let the app save data. Open it from your Home Screen, or turn off private browsing.</p></div>
          </Show>
          <Show when={!Object.keys(data().sessions).length}>
            <div class="panel notice"><p>New here? If you have a backup file, import it on the App page (the gear icon) to bring in your history.</p></div>
          </Show>
          <Show when={programId()}>
            <For each={entries()} fallback={<p class="empty">This program has no exercises yet. Add some under Program.</p>}>
              {e => (
                <EntryCard
                  index={form.entries.indexOf(e)}
                  entry={e}
                  slot={slotOf(e)}
                  exercise={data().exercises[e.exercise]}
                  last={lastFor(data(), e.exercise, form.id)}
                  options={options(e)}
                  onSet={(i, field, text) => edit(e, x => { const s = x.sets[i]; if (s) s[field] = text; })}
                  onNote={text => edit(e, x => { x.note = text; })}
                  onPick={id => edit(e, x => { pickExercise(ctx.data(), x, id); })}
                  onAddSet={() => edit(e, addSet)}
                  onRemoveSet={() => edit(e, removeSet)}
                  onSkip={skipped => edit(e, x => { x.skipped = skipped; })}
                  onUseLast={() => edit(e, x => useLastWeights(x, lastFor(ctx.data(), x.exercise, form.id)))}
                  onRest={startTimer}
                />
              )}
            </For>
          </Show>
        </div>
      </>
    );
  }

  render(() => <TrainView />, $('train'));

  return {
    /** params: { program, date } to open a specific session (from History). */
    show(params: ViewParams = {}) {
      if (params.program) { saveNow(); open(params.program, params.date || today()); }
      else if (!touched) open(programId(), date()); // pick up changes made elsewhere
      else setRev(r => r + 1);
    },
    hide: saveNow,
    reset({ external = false } = {}) {
      if (external && touched) return;
      touched = false;
      if (!external) setProgramId(null);
    },
  };
}
