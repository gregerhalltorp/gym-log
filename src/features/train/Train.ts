// Train screen: program tiles, the session for the chosen program and date, set inputs,
// exercise picker, skip, rest button. Rules live in session.ts.

import './train.css';
import { $, esc } from '@shared/dom';
import { clone, orderedEntries, sessionHasData, sessionsNewestFirst, programList } from '@shared/data';
import { fmtNum, parseNum, unitLabel, weightLabel, summarize, restSeconds, today, dateLabel, mmss } from '@shared/format';
import * as store from '@shared/store';
import type { AppContext, SliceView, ViewParams } from '@shared/context';
import type { Entry, Exercise, LoggedSet, Session, Slot } from '@shared/types';
import { alternatives } from '@features/exercises';
import { start as startTimer } from '@features/timer';
import { upNext, lastFor, openSession, pickExercise, type LastTime } from './session';

export function mount(ctx: AppContext): SliceView {
  let progId: string | null = null, date = today(), touched = false;
  let draft: Session | null = null;
  let saveT: ReturnType<typeof setTimeout> | undefined;
  const status = (t: string) => { $('status').textContent = t; };

  function renderProgs(): void {
    const data = ctx.data(), next = upNext(data), sessions = sessionsNewestFirst(data);
    $('progs').innerHTML = programList(data).map(p => {
      const last = sessions.find(s => s.program === p.id);
      const sub = p.id === next ? '<span class="nx">Up next</span>' : `<span>${last ? 'Last ' + esc(dateLabel(last.date)) : 'Not done yet'}</span>`;
      return `<button class="prog" data-p="${esc(p.id)}" aria-pressed="${p.id === progId}"><b>${esc(p.name)}</b>${sub}</button>`;
    }).join('') || '<p class="empty">No programs yet. Add one under Program.</p>';
    $<HTMLInputElement>('date').value = date;
  }

  function setRow(ex: Exercise | undefined, ei: number, s: LoggedSet, i: number, last: LastTime | null): string {
    const q = last?.entry.sets[i];
    const lw = q?.w != null ? fmtNum(q.w) : '', lr = q?.r != null ? fmtNum(q.r) : '', u = unitLabel(ex);
    const r = `<label class="f"><input inputmode="decimal" data-k="r" id="r-${ei}-${i}" aria-label="Set ${i + 1} ${u}" placeholder="${esc(lr)}" value="${esc(fmtNum(s.r))}"><i>${u}</i></label>`;
    if (ex && ex.weighted === false) return `<div class="set nw" data-i="${i}"><span class="n">${i + 1}</span>${r}</div>`;
    return `<div class="set" data-i="${i}"><span class="n">${i + 1}</span><label class="f"><input inputmode="decimal" data-k="w" id="w-${ei}-${i}" aria-label="Set ${i + 1} weight" placeholder="${esc(lw)}" value="${esc(fmtNum(s.w))}"><i>${weightLabel(ex)}</i></label><span class="x">×</span>${r}</div>`;
  }

  function exercisePicker(e: Entry, ei: number, slot: Slot | undefined): string {
    const data = ctx.data(), planned = slot ? slot.exercise : e.exercise;
    const alts = alternatives(data, planned);
    const ids = [planned, ...alts.map(a => a.id)];
    if (!ids.includes(e.exercise)) ids.push(e.exercise);
    if (ids.length < 2) return '';
    const label = (id: string) => {
      const ex = data.exercises[id], a = alts.find(x => x.id === id);
      return esc(ex ? ex.name : id) + (id === planned ? ' (planned)' : a && a.direction !== 'similar' ? ` · ${a.direction}` : '');
    };
    return `<label class="pick"><span>Exercise</span><select data-k="exercise" id="x-${ei}">${ids.map(id => `<option value="${esc(id)}"${id === e.exercise ? ' selected' : ''}>${label(id)}</option>`).join('')}</select></label>`;
  }

  function card(d: Session, e: Entry): string {
    const data = ctx.data(), ei = d.entries.indexOf(e), p = data.programs[d.program];
    const slot = p?.slots.find(s => s.id === e.slot), ex = data.exercises[e.exercise];
    const name = ex ? ex.name : e.name;
    const target = slot ? `${esc(slot.sets)} × ${esc(slot.reps)}${slot.rest ? ' · rest ' + esc(slot.rest) : ''}` : 'Not in the program';
    if (e.skipped) {
      return `<div class="card skipped" data-e="${ei}"><h3>${esc(name)}</h3><div class="tgt">${target}</div><div class="acts"><span class="mute">Skipped</span><button class="btn" data-a="unskip">Undo</button></div></div>`;
    }
    const last = lastFor(data, e.exercise, d.id), rest = slot ? restSeconds(slot.rest) : 0;
    const lastTxt = last
      ? `Last time, ${esc(dateLabel(last.session.date))}: <strong>${esc(summarize(last.entry, ex))}</strong>${last.entry.note ? ` · <em>${esc(last.entry.note)}</em>` : ''}`
      : 'No earlier sessions logged';
    return `<div class="card" data-e="${ei}"><h3>${esc(name)}</h3>
<div class="tgt">${target}</div>${slot?.hint ? `<div class="hint">${esc(slot.hint)}</div>` : ''}
${exercisePicker(e, ei, slot)}
<div class="last">${lastTxt}</div>
<div class="sets">${e.sets.map((s, i) => setRow(ex, ei, s, i, last)).join('')}</div>
<input class="note" data-k="note" id="n-${ei}" aria-label="Note for ${esc(name)}" placeholder="Note" value="${esc(e.note)}">
<div class="acts">${last && (!ex || ex.weighted !== false) ? '<button class="btn" data-a="copy">Use last weights</button>' : ''}<button class="btn" data-a="add">+ Set</button>${e.sets.length > 1 ? '<button class="btn" data-a="del">− Set</button>' : ''}${rest ? `<button class="btn pri" data-a="rest" data-s="${rest}">Rest ${mmss(rest)}</button>` : ''}<button class="btn" data-a="skip">Skip</button></div></div>`;
  }

  function renderCards(): void {
    const data = ctx.data();
    if (!progId || !data.programs[progId]) { progId = upNext(data); renderProgs(); }
    if (!progId) { $('cards').innerHTML = ''; return; }
    const d = draft ??= openSession(data, date, progId);
    let html = orderedEntries(data, d).map(e => card(d, e)).join('') || '<p class="empty">This program has no exercises yet. Add some under Program.</p>';
    if (!Object.keys(data.sessions).length) html = '<div class="panel notice"><p>New here? If you have a backup file, import it on the App page (the gear icon) to bring in your history.</p></div>' + html;
    if (!store.available) html = '<div class="panel notice"><p>This browser won’t let the app save data. Open it from your Home Screen, or turn off private browsing.</p></div>' + html;
    $('cards').innerHTML = html;
    if (!touched) status(data.sessions[d.id] ? 'Saved' : '');
  }

  /** The card an element is in, and its entry in the draft. */
  function entryOf(el: Element): { c: HTMLElement; e: Entry } | null {
    const c = el.closest<HTMLElement>('.card'), e = c && draft ? draft.entries[Number(c.dataset.e)] : undefined;
    return c && e ? { c, e } : null;
  }

  function queueSave(): void { clearTimeout(saveT); const d = draft; saveT = setTimeout(() => { saveT = undefined; save(d); }, 300); }
  function flush(): void { if (saveT) { clearTimeout(saveT); saveT = undefined; save(draft); } }
  function save(d: Session | null): void {
    if (!d) return;
    const data = ctx.data();
    if (!sessionHasData(d) && !data.sessions[d.id]) { if (d === draft) status(''); return; }
    data.sessions[d.id] = clone({ ...d, updated: Date.now() });
    const ok = ctx.save();
    if (d === draft) status(ok ? 'Saved' : 'Couldn’t save on this device');
  }

  $('cards').addEventListener('input', ev => {
    const t = ev.target as HTMLInputElement, k = t.dataset.k, hit = entryOf(t);
    if (!hit || !k || k === 'exercise') return;
    if (k === 'note') hit.e.note = t.value;
    else {
      const set = hit.e.sets[Number(t.closest<HTMLElement>('.set')?.dataset.i)];
      if (set && (k === 'w' || k === 'r')) set[k] = parseNum(t.value);
    }
    touched = true; queueSave();
  });
  $('cards').addEventListener('change', ev => {
    const t = ev.target as HTMLSelectElement, hit = entryOf(t);
    if (!hit || !draft || t.dataset.k !== 'exercise') return;
    pickExercise(ctx.data(), hit.e, t.value);
    hit.c.outerHTML = card(draft, hit.e); touched = true; queueSave();
    document.getElementById('x-' + draft.entries.indexOf(hit.e))?.focus();
  });
  $('cards').addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLButtonElement>('button[data-a]'); if (!b) return;
    const hit = entryOf(b); if (!hit || !draft) return;
    const { c, e } = hit, a = b.dataset.a;
    if (a === 'rest') { startTimer(Number(b.dataset.s)); return; }
    if (a === 'add') e.sets.push({ w: e.sets.length ? e.sets[e.sets.length - 1]!.w : null, r: null });
    if (a === 'del' && e.sets.length > 1) e.sets.pop();
    if (a === 'skip') e.skipped = true;
    if (a === 'unskip') e.skipped = false;
    if (a === 'copy') {
      const last = lastFor(ctx.data(), e.exercise, draft.id);
      if (last) {
        const ws = last.entry.sets.filter(q => q.w != null);
        e.sets.forEach((s, i) => { const q = last.entry.sets[i]; const v = q?.w != null ? q.w : ws.length ? ws[ws.length - 1]!.w : null; if (s.w == null) s.w = v; });
      }
    }
    c.outerHTML = card(draft, e); touched = true; queueSave();
  });
  $('progs').addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('.prog'); if (!b) return;
    flush(); progId = b.dataset.p ?? null; draft = null; touched = false; renderProgs(); renderCards();
  });
  $('date').addEventListener('change', ev => {
    flush(); date = (ev.target as HTMLInputElement).value || today(); draft = null; touched = false; renderProgs(); renderCards();
  });
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  return {
    /** params: { program, date } to open a specific session (from History). */
    show(params: ViewParams = {}) {
      if (params.program) { flush(); progId = params.program; date = params.date || today(); draft = null; touched = false; }
      else if (!touched) draft = null; // pick up program changes made elsewhere
      renderProgs(); renderCards();
    },
    hide: flush,
    reset({ external = false } = {}) {
      if (external && touched) return;
      draft = null; touched = false; if (!external) progId = null;
    },
  };
}
