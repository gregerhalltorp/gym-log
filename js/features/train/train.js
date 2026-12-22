// Train screen: program tiles, the session for the chosen program and date, set inputs,
// exercise picker, skip, rest button. Rules live in session.js.

import { $, esc } from '../../shared/dom.js';
import { clone, orderedEntries, sessionHasData, sessionsNewestFirst, programList } from '../../shared/data.js';
import { fmtNum, parseNum, unitLabel, weightLabel, summarize, restSeconds, today, dateLabel, mmss } from '../../shared/format.js';
import { upNext, lastFor, openSession, pickExercise } from './session.js';
import { alternatives } from '../exercises/index.js';
import { start as startTimer } from '../timer/index.js';
import * as store from '../../shared/store.js';

export function mount(ctx) {
  let progId = null, date = today(), draft = null, touched = false, saveT = null;
  const status = t => { $('status').textContent = t; };

  function renderProgs() {
    const data = ctx.data(), next = upNext(data), sessions = sessionsNewestFirst(data);
    $('progs').innerHTML = programList(data).map(p => {
      const last = sessions.find(s => s.program === p.id);
      const sub = p.id === next ? '<span class="nx">Up next</span>' : `<span>${last ? 'Last ' + esc(dateLabel(last.date)) : 'Not done yet'}</span>`;
      return `<button class="prog" data-p="${esc(p.id)}" aria-pressed="${p.id === progId}"><b>${esc(p.name)}</b>${sub}</button>`;
    }).join('') || '<p class="empty">No programs yet. Add one under Program.</p>';
    $('date').value = date;
  }

  function setRow(ex, ei, s, i, last) {
    const q = last && last.entry.sets[i];
    const lw = q && q.w != null ? fmtNum(q.w) : '', lr = q && q.r != null ? fmtNum(q.r) : '', u = unitLabel(ex);
    const r = `<label class="f"><input inputmode="decimal" data-k="r" id="r-${ei}-${i}" aria-label="Set ${i + 1} ${u}" placeholder="${esc(lr)}" value="${esc(fmtNum(s.r))}"><i>${u}</i></label>`;
    if (ex && ex.weighted === false) return `<div class="set nw" data-i="${i}"><span class="n">${i + 1}</span>${r}</div>`;
    return `<div class="set" data-i="${i}"><span class="n">${i + 1}</span><label class="f"><input inputmode="decimal" data-k="w" id="w-${ei}-${i}" aria-label="Set ${i + 1} weight" placeholder="${esc(lw)}" value="${esc(fmtNum(s.w))}"><i>${weightLabel(ex)}</i></label><span class="x">×</span>${r}</div>`;
  }

  function exercisePicker(e, ei, slot) {
    const data = ctx.data(), planned = slot ? slot.exercise : e.exercise;
    const alts = alternatives(data, planned);
    const ids = [planned, ...alts.map(a => a.id)];
    if (!ids.includes(e.exercise)) ids.push(e.exercise);
    if (ids.length < 2) return '';
    const label = id => {
      const ex = data.exercises[id], a = alts.find(x => x.id === id);
      return esc(ex ? ex.name : id) + (id === planned ? ' (planned)' : a && a.direction !== 'similar' ? ` · ${a.direction}` : '');
    };
    return `<label class="pick"><span>Exercise</span><select data-k="exercise" id="x-${ei}">${ids.map(id => `<option value="${esc(id)}"${id === e.exercise ? ' selected' : ''}>${label(id)}</option>`).join('')}</select></label>`;
  }

  function card(e) {
    const data = ctx.data(), ei = draft.entries.indexOf(e), p = data.programs[draft.program];
    const slot = p && p.slots.find(s => s.id === e.slot), ex = data.exercises[e.exercise];
    const name = ex ? ex.name : e.name;
    const target = slot ? `${esc(slot.sets)} × ${esc(slot.reps)}${slot.rest ? ' · rest ' + esc(slot.rest) : ''}` : 'Not in the program';
    if (e.skipped) {
      return `<div class="card skipped" data-e="${ei}"><h3>${esc(name)}</h3><div class="tgt">${target}</div><div class="acts"><span class="mute">Skipped</span><button class="btn" data-a="unskip">Undo</button></div></div>`;
    }
    const last = lastFor(data, e.exercise, draft.id), rest = slot ? restSeconds(slot.rest) : 0;
    const lastTxt = last
      ? `Last time, ${esc(dateLabel(last.session.date))}: <strong>${esc(summarize(last.entry, ex))}</strong>${last.entry.note ? ` · <em>${esc(last.entry.note)}</em>` : ''}`
      : 'No earlier sessions logged';
    return `<div class="card" data-e="${ei}"><h3>${esc(name)}</h3>
<div class="tgt">${target}</div>${slot && slot.hint ? `<div class="hint">${esc(slot.hint)}</div>` : ''}
${exercisePicker(e, ei, slot)}
<div class="last">${lastTxt}</div>
<div class="sets">${e.sets.map((s, i) => setRow(ex, ei, s, i, last)).join('')}</div>
<input class="note" data-k="note" id="n-${ei}" aria-label="Note for ${esc(name)}" placeholder="Note" value="${esc(e.note)}">
<div class="acts">${last && (!ex || ex.weighted !== false) ? '<button class="btn" data-a="copy">Use last weights</button>' : ''}<button class="btn" data-a="add">+ Set</button>${e.sets.length > 1 ? '<button class="btn" data-a="del">− Set</button>' : ''}${rest ? `<button class="btn pri" data-a="rest" data-s="${rest}">Rest ${mmss(rest)}</button>` : ''}<button class="btn" data-a="skip">Skip</button></div></div>`;
  }

  function renderCards() {
    const data = ctx.data();
    if (!progId || !data.programs[progId]) { progId = upNext(data); renderProgs(); }
    if (!progId) { $('cards').innerHTML = ''; return; }
    if (!draft) draft = openSession(data, date, progId);
    let html = orderedEntries(data, draft).map(card).join('') || '<p class="empty">This program has no exercises yet. Add some under Program.</p>';
    if (!Object.keys(data.sessions).length) html = '<div class="panel notice"><p>New here? If you have a backup file, import it on the App page (the gear icon) to bring in your history.</p></div>' + html;
    if (!store.available) html = '<div class="panel notice"><p>This browser won’t let the app save data. Open it from your Home Screen, or turn off private browsing.</p></div>' + html;
    $('cards').innerHTML = html;
    if (!touched) status(data.sessions[draft.id] ? 'Saved' : '');
  }

  const entryOf = el => { const c = el.closest('.card'); return c ? { c, e: draft.entries[+c.dataset.e] } : {}; };

  function queueSave() { clearTimeout(saveT); const d = draft; saveT = setTimeout(() => { saveT = null; save(d); }, 300); }
  function flush() { if (saveT) { clearTimeout(saveT); saveT = null; save(draft); } }
  function save(d) {
    if (!d) return;
    const data = ctx.data();
    if (!sessionHasData(d) && !data.sessions[d.id]) { if (d === draft) status(''); return; }
    data.sessions[d.id] = clone({ ...d, updated: Date.now() });
    const ok = ctx.save();
    if (d === draft) status(ok ? 'Saved' : 'Couldn’t save on this device');
  }

  $('cards').addEventListener('input', ev => {
    const t = ev.target, k = t.dataset.k, { e } = entryOf(t);
    if (!e || !k || k === 'exercise') return;
    if (k === 'note') e.note = t.value;
    else e.sets[+t.closest('.set').dataset.i][k] = parseNum(t.value);
    touched = true; queueSave();
  });
  $('cards').addEventListener('change', ev => {
    const t = ev.target, { c, e } = entryOf(t);
    if (!e || t.dataset.k !== 'exercise') return;
    pickExercise(ctx.data(), e, t.value);
    c.outerHTML = card(e); touched = true; queueSave();
    const sel = $('x-' + draft.entries.indexOf(e)); if (sel) sel.focus();
  });
  $('cards').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return;
    const { c, e } = entryOf(b); if (!e) return;
    const a = b.dataset.a;
    if (a === 'rest') { startTimer(+b.dataset.s); return; }
    if (a === 'add') e.sets.push({ w: e.sets.length ? e.sets[e.sets.length - 1].w : null, r: null });
    if (a === 'del' && e.sets.length > 1) e.sets.pop();
    if (a === 'skip') e.skipped = true;
    if (a === 'unskip') e.skipped = false;
    if (a === 'copy') {
      const last = lastFor(ctx.data(), e.exercise, draft.id);
      if (last) {
        const ws = last.entry.sets.filter(q => q.w != null);
        e.sets.forEach((s, i) => { const q = last.entry.sets[i]; const v = q && q.w != null ? q.w : ws.length ? ws[ws.length - 1].w : null; if (s.w == null) s.w = v; });
      }
    }
    c.outerHTML = card(e); touched = true; queueSave();
  });
  $('progs').addEventListener('click', ev => { const b = ev.target.closest('.prog'); if (!b) return; flush(); progId = b.dataset.p; draft = null; touched = false; renderProgs(); renderCards(); });
  $('date').addEventListener('change', ev => { flush(); date = ev.target.value || today(); draft = null; touched = false; renderProgs(); renderCards(); });
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  return {
    /** params: { program, date } to open a specific session (from History). */
    show(params = {}) {
      if (params.program) { flush(); progId = params.program; date = params.date || today(); draft = null; touched = false; }
      else if (!touched) draft = null; // pick up program changes made elsewhere
      renderProgs(); renderCards();
    },
    hide: flush,
    /** Data changed outside Train. `external`: another tab saved; keep a session being typed. */
    reset({ external = false } = {}) {
      if (external && touched) return;
      draft = null; touched = false; if (!external) progId = null;
    },
  };
}
