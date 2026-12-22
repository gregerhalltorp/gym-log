// Gym log screens. Data rules live in model.js, storage in store.js.

import * as M from './model.js';
import * as store from './shared/store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const dlabel = s => { const [y, m, d] = String(s).split('-').map(Number); return d + ' ' + MON[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const nice = s => String(s).replace(/-/g, ' ');

let data = store.load();
let view = 'train', progId = null, date = today(), draft = null, touched = false, saveT = null;
let hfilter = 'all', delArm = null;
let pmode = 'programs', pedit = null, pdirty = false, pprog = null, pex = null;
let pending = null;

function status(t) { $('status').textContent = t; }

/* ---------- Train ---------- */

function renderProgs() {
  const next = M.upNext(data);
  $('progs').innerHTML = M.programList(data).map(p => {
    const last = M.sessionsNewestFirst(data).find(s => s.program === p.id);
    const sub = p.id === next ? '<span class="nx">Up next</span>' : `<span>${last ? 'Last ' + esc(dlabel(last.date)) : 'Not done yet'}</span>`;
    return `<button class="prog" data-p="${esc(p.id)}" aria-pressed="${p.id === progId}"><b>${esc(p.name)}</b>${sub}</button>`;
  }).join('') || '<p class="empty">No programs yet. Add one under Program.</p>';
  $('date').value = date;
}

function setRow(ex, ei, s, i, last) {
  const q = last && last.entry.sets[i];
  const lw = q && q.w != null ? M.fmtNum(q.w) : '', lr = q && q.r != null ? M.fmtNum(q.r) : '', u = M.unitLabel(ex);
  const r = `<label class="f"><input inputmode="decimal" data-k="r" id="r-${ei}-${i}" aria-label="Set ${i + 1} ${u}" placeholder="${esc(lr)}" value="${esc(M.fmtNum(s.r))}"><i>${u}</i></label>`;
  if (ex && ex.weighted === false) return `<div class="set nw" data-i="${i}"><span class="n">${i + 1}</span>${r}</div>`;
  return `<div class="set" data-i="${i}"><span class="n">${i + 1}</span><label class="f"><input inputmode="decimal" data-k="w" id="w-${ei}-${i}" aria-label="Set ${i + 1} weight" placeholder="${esc(lw)}" value="${esc(M.fmtNum(s.w))}"><i>${M.weightLabel(ex)}</i></label><span class="x">×</span>${r}</div>`;
}

function exercisePicker(e, ei, slot) {
  const planned = slot ? slot.exercise : e.exercise;
  const alts = M.alternatives(data, planned);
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
  const ei = draft.entries.indexOf(e), p = data.programs[draft.program];
  const slot = p && p.slots.find(s => s.id === e.slot), ex = data.exercises[e.exercise];
  const name = ex ? ex.name : e.name;
  const target = slot ? `${esc(slot.sets)} × ${esc(slot.reps)}${slot.rest ? ' · rest ' + esc(slot.rest) : ''}` : 'Not in the program';
  if (e.skipped) {
    return `<div class="card skipped" data-e="${ei}"><h3>${esc(name)}</h3><div class="tgt">${target}</div><div class="acts"><span class="mute">Skipped</span><button class="btn" data-a="unskip">Undo</button></div></div>`;
  }
  const last = M.lastFor(data, e.exercise, draft.id), rest = slot ? M.restSeconds(slot.rest) : 0;
  const lastTxt = last
    ? `Last time, ${esc(dlabel(last.session.date))}: <strong>${esc(M.summarize(last.entry, ex))}</strong>${last.entry.note ? ` · <em>${esc(last.entry.note)}</em>` : ''}`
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
  if (!progId || !data.programs[progId]) { progId = M.upNext(data); renderProgs(); }
  if (!progId) { $('cards').innerHTML = ''; return; }
  if (!draft) draft = M.openSession(data, date, progId);
  let html = M.orderedEntries(data, draft).map(card).join('') || '<p class="empty">This program has no exercises yet. Add some under Program.</p>';
  if (!Object.keys(data.sessions).length) html = '<div class="panel notice"><p>New here? If you have a backup file, import it on the App page (the gear icon) to bring in your history.</p></div>' + html;
  if (!store.available) html = '<div class="panel notice"><p>This browser won’t let the app save data. Open it from your Home Screen, or turn off private browsing.</p></div>' + html;
  $('cards').innerHTML = html;
  if (!touched) status(data.sessions[draft.id] ? 'Saved' : '');
}

const entryOf = el => { const c = el.closest('.card'); return c ? { c, e: draft.entries[+c.dataset.e] } : {}; };

$('cards').addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.k, { e } = entryOf(t);
  if (!e || !k || k === 'exercise') return;
  if (k === 'note') e.note = t.value;
  else e.sets[+t.closest('.set').dataset.i][k] = M.parseNum(t.value);
  touched = true; queueSave();
});
$('cards').addEventListener('change', ev => {
  const t = ev.target, { c, e } = entryOf(t);
  if (!e || t.dataset.k !== 'exercise') return;
  M.pickExercise(data, e, t.value);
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
    const last = M.lastFor(data, e.exercise, draft.id);
    if (last) {
      const ws = last.entry.sets.filter(q => q.w != null);
      e.sets.forEach((s, i) => { const q = last.entry.sets[i]; const v = q && q.w != null ? q.w : ws.length ? ws[ws.length - 1].w : null; if (s.w == null) s.w = v; });
    }
  }
  c.outerHTML = card(e); touched = true; queueSave();
});

function queueSave() { clearTimeout(saveT); const d = draft; saveT = setTimeout(() => { saveT = null; save(d); }, 300); }
function flush() { if (saveT) { clearTimeout(saveT); saveT = null; save(draft); } }
function save(d) {
  if (!d) return;
  if (!M.sessionHasData(d) && !data.sessions[d.id]) { if (d === draft) status(''); return; }
  data.sessions[d.id] = clone({ ...d, updated: Date.now() });
  const ok = store.save(data);
  if (d === draft) status(ok ? 'Saved' : 'Couldn’t save on this device');
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
$('progs').addEventListener('click', ev => { const b = ev.target.closest('.prog'); if (!b) return; flush(); progId = b.dataset.p; draft = null; touched = false; renderProgs(); renderCards(); });
$('date').addEventListener('change', ev => { flush(); date = ev.target.value || today(); draft = null; touched = false; renderProgs(); renderCards(); });

/* ---------- Rest timer ---------- */

let tEnd = 0, tInt = null, ac = null;
function startTimer(s) {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* no sound */ }
  tEnd = Date.now() + s * 1000; $('timer').className = 'on'; document.body.classList.add('timing'); clearInterval(tInt); tick(); tInt = setInterval(tick, 250);
}
function tick() {
  const l = Math.ceil((tEnd - Date.now()) / 1000);
  if (l > 0) { $('tleft').textContent = mmss(l); return; }
  clearInterval(tInt); $('tleft').textContent = 'Rest done'; $('timer').className = 'on done';
  try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.4); } catch (e) { /* no sound */ }
  try { if (navigator.vibrate) navigator.vibrate(300); } catch (e) { /* no vibration */ }
}
$('tplus').addEventListener('click', () => { if (Date.now() > tEnd) startTimer(30); else tEnd += 30000; tick(); });
$('tstop').addEventListener('click', () => { clearInterval(tInt); $('timer').className = ''; document.body.classList.remove('timing'); });

/* ---------- History ---------- */

function renderHistory() {
  const progs = M.programList(data, { includeArchived: true });
  $('hfilt').innerHTML = [['all', 'All'], ...progs.map(p => [p.id, p.name])]
    .map(([k, t]) => `<button data-f="${esc(k)}" aria-pressed="${k === hfilter}">${esc(t)}</button>`).join('');
  const list = M.sessionsNewestFirst(data).filter(s => hfilter === 'all' || s.program === hfilter);
  $('hlist').innerHTML = list.map(s => {
    const rows = M.orderedEntries(data, s).map(e => {
      if (!M.entryHasData(e) && !e.skipped && !e.note) return '';
      const ex = data.exercises[e.exercise];
      const result = e.skipped ? 'Skipped' : esc(M.summarize(e, ex)) || '–';
      return `<tr><td>${esc(e.name)}${e.note ? `<small>${esc(e.note)}</small>` : ''}</td><td>${result}</td></tr>`;
    }).join('');
    const arm = delArm === s.id, pname = data.programs[s.program] ? data.programs[s.program].name : s.programName;
    return `<article class="ses" data-id="${esc(s.id)}"><div class="sh"><h3>${esc(dlabel(s.date))}</h3><span>${esc(pname || '')}</span></div><table class="rows">${rows}</table><div class="acts"><button class="btn" data-a="open">Edit</button>${arm ? '<button class="btn pri" data-a="del2">Delete for good</button><button class="btn" data-a="cancel">Keep</button>' : '<button class="btn" data-a="del">Delete</button>'}</div></article>`;
  }).join('') || '<p class="empty">No sessions logged yet.</p>';
}
$('hfilt').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; hfilter = b.dataset.f; renderHistory(); });
$('hlist').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('.ses').dataset.id, s = data.sessions[id], a = b.dataset.a;
  if (a === 'open') { progId = s.program; date = s.date; draft = null; touched = false; show('train'); return; }
  if (a === 'del') { delArm = id; renderHistory(); return; }
  if (a === 'cancel') { delArm = null; renderHistory(); return; }
  if (a === 'del2') { delArm = null; delete data.sessions[id]; store.save(data); if (draft && draft.id === id) { draft = null; touched = false; } renderHistory(); }
});

/* ---------- Program: programs and exercise bank ---------- */

const pdata = () => pedit; // { programs, exercises } being edited
function ensureEdit() { if (!pedit) pedit = clone({ programs: data.programs, exercises: data.exercises }); }
function pmark() { pdirty = true; $('pstat').textContent = 'Unsaved changes'; }
const used = (kind, id) => Object.values(data.sessions).some(s => kind === 'program' ? s.program === id : s.entries.some(e => e.exercise === id));

function renderProgram() {
  ensureEdit();
  for (const b of $('pmode').children) b.setAttribute('aria-pressed', b.dataset.m === pmode);
  $('pstat').textContent = pdirty ? 'Unsaved changes' : '';
  if (pmode === 'programs') renderPrograms(); else renderExercises();
}

function renderPrograms() {
  const progs = M.programList(pdata(), { includeArchived: true });
  if (!pprog || !pedit.programs[pprog]) pprog = progs.length ? progs[0].id : null;
  $('ppick').innerHTML = `<div class="filt">${progs.map(p => `<button data-p="${esc(p.id)}" aria-pressed="${p.id === pprog}">${esc(p.name)}${p.archived ? ' (archived)' : ''}</button>`).join('')}<button data-a="newprog">+ New program</button></div>`;
  const p = pprog && pedit.programs[pprog];
  if (!p) { $('pedit').innerHTML = '<p class="empty">No programs yet.</p>'; return; }
  const exs = M.exerciseList(pdata());
  const opts = cur => {
    const list = exs.some(x => x.id === cur) ? exs : [...exs, pedit.exercises[cur] || { id: cur, name: cur }];
    return list.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('');
  };
  const n = p.slots.length;
  $('pedit').innerHTML = `<label class="lab">Program name<input id="pname" data-k="pname" value="${esc(p.name)}"></label>`
    + p.slots.map((s, i) => `<div class="pex" data-i="${i}">
<label class="lab">Exercise<select data-k="exercise" id="pe-${esc(s.id)}">${opts(s.exercise)}</select></label>
<div class="pg"><label class="lab">Sets<input data-k="sets" id="ps-${esc(s.id)}" inputmode="numeric" value="${esc(s.sets)}"></label><label class="lab">Reps or time<input data-k="reps" id="pr-${esc(s.id)}" value="${esc(s.reps)}"></label><label class="lab">Rest<input data-k="rest" id="pt-${esc(s.id)}" value="${esc(s.rest)}"></label></div>
<label class="lab">Hint<input data-k="hint" id="ph-${esc(s.id)}" value="${esc(s.hint)}" placeholder="Optional, e.g. move up when 3 × 12 is easy"></label>
<div class="acts"><button class="btn" data-a="up"${i ? '' : ' disabled'}>Move up</button><button class="btn" data-a="down"${i < n - 1 ? '' : ' disabled'}>Move down</button><button class="btn" data-a="rm">Remove</button></div></div>`).join('')
    + `<div class="acts"><button class="btn" data-a="newslot">+ Add exercise</button>${p.archived ? '<button class="btn" data-a="unarchive">Restore program</button>' : `<button class="btn" data-a="archive">${used('program', p.id) ? 'Archive program' : 'Delete program'}</button>`}</div>`;
}

function renderExercises() {
  const exs = M.exerciseList(pdata(), { includeArchived: true });
  if (!pex || !pedit.exercises[pex]) pex = exs.length ? exs[0].id : null;
  $('ppick').innerHTML = `<div class="acts pickrow"><label class="lab grow">Exercise<select id="pexsel">${exs.map(x => `<option value="${esc(x.id)}"${x.id === pex ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('')}</select></label><button class="btn" data-a="newex">+ New</button></div>`;
  const x = pex && pedit.exercises[pex];
  if (!x) { $('pedit').innerHTML = '<p class="empty">No exercises yet.</p>'; return; }
  const sel = (k, cur, list, none) => `<select data-k="${k}" id="pex-${k}">${none ? `<option value=""${!cur ? ' selected' : ''}>${none}</option>` : ''}${list.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const alts = M.alternatives(pdata(), x.id);
  const muscleOpts = cur => M.MUSCLES.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${nice(m)}</option>`).join('');
  const free = M.MUSCLES.filter(m => !(x.muscles || []).some(q => q.muscle === m));
  $('pedit').innerHTML = `<div class="pex">
<label class="lab">Name<input data-k="name" id="pex-name" value="${esc(x.name)}"></label>
<div class="pg"><label class="lab">Movement pattern${sel('pattern', x.pattern || '', M.PATTERNS.map(p => [p, nice(p)]), '— not set —')}</label>
<label class="lab">Log as${sel('measure', x.measure, [['reps', 'Reps'], ['time', 'Seconds'], ['distance', 'Metres']])}</label>
<label class="lab">Weight is${sel('load', x.load, [['total', 'Total'], ['per-hand', 'Per hand']])}</label></div>
<label class="chk"><input type="checkbox" data-k="weighted" id="pex-weighted"${x.weighted !== false ? ' checked' : ''}>Log weight</label>
<h3 class="sub">Muscles <span class="mute">activation 1–5</span></h3>
${(x.muscles || []).map((m, i) => `<div class="mrow" data-m="${i}"><select data-k="muscle" id="pm-${i}" aria-label="Muscle">${muscleOpts(m.muscle)}</select><select data-k="activation" id="pa-${i}" aria-label="Activation">${[1, 2, 3, 4, 5].map(v => `<option${v === +m.activation ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn" data-a="rmmuscle" aria-label="Remove ${esc(nice(m.muscle))}">Remove</button></div>`).join('') || '<p class="mute">No muscles yet.</p>'}
${free.length ? `<div class="acts"><button class="btn" data-a="addmuscle">+ Add muscle</button></div>` : ''}
<p class="alts"><b>Alternatives:</b> ${alts.length ? alts.map(a => `${esc(pedit.exercises[a.id].name)} <span class="mute">(${a.direction})</span>`).join(', ') : '<span class="mute">none with this pattern and muscle profile</span>'}</p>
<label class="lab">Notes<input data-k="notes" id="pex-notes" value="${esc(x.notes || '')}" placeholder="Optional: setup, cues"></label>
<label class="chk"><input type="checkbox" data-k="archived" id="pex-archived"${x.archived ? ' checked' : ''}>Archived (hidden from pickers, kept in history)</label>
${!used('exercise', x.id) && !Object.values(pedit.programs).some(p => p.slots.some(s => s.exercise === x.id)) ? '<div class="acts"><button class="btn" data-a="delex">Delete exercise</button></div>' : ''}
</div>`;
}

$('pmode').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; pmode = b.dataset.m; renderProgram(); });
$('ppick').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.p) { pprog = b.dataset.p; renderPrograms(); return; }
  if (b.dataset.a === 'newprog') {
    const id = M.uniqueId('New program', pedit.programs);
    const order = Math.max(-1, ...Object.values(pedit.programs).map(p => p.order ?? 0)) + 1;
    pedit.programs[id] = { id, name: 'New program', order, slots: [], archived: false, _new: true };
    pprog = id; pmark(); renderPrograms(); return;
  }
  if (b.dataset.a === 'newex') {
    const id = 'new-' + Date.now().toString(36);
    pedit.exercises[id] = { id, name: 'New exercise', measure: 'reps', weighted: true, load: 'total', pattern: null, muscles: [], notes: '', archived: false, _new: true };
    pex = id; pmark(); renderExercises(); const n = $('pex-name'); if (n) n.select(); return;
  }
});
$('ppick').addEventListener('change', ev => { if (ev.target.id === 'pexsel') { pex = ev.target.value; renderExercises(); } });

$('pedit').addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.k; if (!k) return;
  if (pmode === 'programs') {
    const p = pedit.programs[pprog];
    if (k === 'pname') { p.name = t.value; pmark(); return; }
    const s = p.slots[+t.closest('.pex').dataset.i];
    s[k] = k === 'sets' ? Math.max(1, parseInt(t.value) || 1) : t.value;
  } else {
    const x = pedit.exercises[pex], row = t.closest('.mrow');
    if (row) { const m = x.muscles[+row.dataset.m]; if (k === 'muscle') m.muscle = t.value; else m.activation = +t.value; refreshAlts(); }
    else if (k === 'weighted' || k === 'archived') x[k] = t.checked;
    else if (k === 'pattern') { x.pattern = t.value || null; refreshAlts(); }
    else x[k] = t.value;
  }
  pmark();
});
function refreshAlts() { const keep = document.activeElement && document.activeElement.id; renderExercises(); if (keep && $(keep)) $(keep).focus(); }

$('pedit').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (pmode === 'programs') {
    const p = pedit.programs[pprog], box = b.closest('.pex'), i = box ? +box.dataset.i : -1, sl = p.slots;
    if (a === 'up' && i > 0) [sl[i - 1], sl[i]] = [sl[i], sl[i - 1]];
    if (a === 'down' && i < sl.length - 1) [sl[i + 1], sl[i]] = [sl[i], sl[i + 1]];
    if (a === 'rm') sl.splice(i, 1);
    if (a === 'newslot') {
      let n = 1; while (sl.some(s => s.id === 's' + n)) n++;
      const first = M.exerciseList(pdata())[0];
      sl.push({ id: 's' + n, exercise: first ? first.id : '', sets: 3, reps: '10', rest: '60–90 s', hint: '' });
    }
    if (a === 'archive') { if (used('program', p.id)) p.archived = true; else { delete pedit.programs[p.id]; pprog = null; } }
    if (a === 'unarchive') p.archived = false;
    pmark(); renderPrograms(); return;
  }
  const x = pedit.exercises[pex];
  if (a === 'addmuscle') { const free = M.MUSCLES.find(m => !x.muscles.some(q => q.muscle === m)); if (free) x.muscles.push({ muscle: free, activation: 3 }); }
  if (a === 'rmmuscle') x.muscles.splice(+b.closest('.mrow').dataset.m, 1);
  if (a === 'delex') { delete pedit.exercises[x.id]; pex = null; }
  pmark(); renderExercises();
});

$('psave').addEventListener('click', () => {
  if (!pedit) return;
  // New exercises get an id from their final name; update slots that point at them.
  for (const x of Object.values(pedit.exercises).filter(x => x._new)) {
    const others = { ...pedit.exercises }; delete others[x.id];
    const id = M.uniqueId(x.name || 'exercise', others);
    delete x._new; delete pedit.exercises[x.id];
    for (const p of Object.values(pedit.programs)) for (const s of p.slots) if (s.exercise === x.id) s.exercise = id;
    if (pex === x.id) pex = id;
    x.id = id; pedit.exercises[id] = x;
  }
  for (const p of Object.values(pedit.programs)) delete p._new;
  data.programs = clone(pedit.programs);
  data.exercises = clone(pedit.exercises);
  const ok = store.save(data);
  pdirty = !ok; $('pstat').textContent = ok ? 'Saved' : 'Couldn’t save on this device';
  pedit = null; if (!touched) draft = null;
  renderProgram();
  $('pstat').textContent = ok ? 'Saved' : 'Couldn’t save on this device';
});
$('pundo').addEventListener('click', () => { pedit = null; pdirty = false; renderProgram(); });

/* ---------- App page: backup ---------- */

function renderBackup() {
  const n = Object.keys(data.sessions).length, lb = data.settings && data.settings.lastBackup;
  $('bwhen').textContent = `${n} session${n === 1 ? '' : 's'} on this device. ` + (lb ? 'Last export: ' + dlabel(ymd(new Date(lb))) + '.' : 'Not exported yet.');
  $('bupgrade').hidden = !store.hasV1Copy();
}
$('bexport').addEventListener('click', async () => {
  flush();
  const name = 'gym-log-backup-' + today() + '.json';
  const blob = new Blob([JSON.stringify(M.backupOf(data), null, 1)], { type: 'application/json' });
  let done = false;
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); done = true; }
  } catch (e) { if (e && e.name === 'AbortError') { $('bstat').textContent = 'Export cancelled.'; return; } }
  if (!done) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  data.settings = data.settings || {}; data.settings.lastBackup = Date.now(); store.save(data); store.dropV1Copy();
  renderBackup(); $('bstat').textContent = 'Backup exported.';
});
$('bfile').addEventListener('change', async ev => {
  const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    pending = M.readBackup(JSON.parse(await f.text()));
    const ss = Object.values(pending.sessions), dates = ss.map(s => s.date).sort();
    $('bconfirm').innerHTML = `<p>This file has <b>${ss.length} session${ss.length === 1 ? '' : 's'}</b>${dates.length ? ` (${esc(dlabel(dates[0]))} – ${esc(dlabel(dates[dates.length - 1]))})` : ''}, ${Object.keys(pending.programs).length} programs and ${Object.keys(pending.exercises).length} exercises. Importing adds them to this device; anything with the same date and program, or the same name, is replaced.</p><div class="acts"><button class="btn pri" id="bdo">Import</button><button class="btn" id="bno">Cancel</button></div>`;
    $('bstat').textContent = '';
  } catch (e) { pending = null; $('bconfirm').innerHTML = ''; $('bstat').textContent = 'That file isn’t a Gym log backup.'; }
});
$('bconfirm').addEventListener('click', ev => {
  const id = ev.target.id; if (id !== 'bdo' && id !== 'bno') return;
  if (id === 'bdo' && pending) {
    data = M.mergeData(data, pending);
    const ok = store.save(data);
    draft = null; touched = false; progId = null; pedit = null; pdirty = false;
    $('bstat').textContent = ok ? 'Import done.' : 'Couldn’t save on this device.';
  }
  pending = null; $('bconfirm').innerHTML = '';
  if (id === 'bdo') renderBackup();
});

/* ---------- Views ---------- */

function show(v) {
  view = v;
  for (const s of ['train', 'history', 'program', 'app']) $(s).hidden = s !== v;
  for (const b of $('nav').children) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  if (v === 'train') { renderProgs(); renderCards(); }
  if (v === 'history') renderHistory();
  if (v === 'program') renderProgram();
  if (v === 'app') renderBackup();
  scrollTo(0, 0);
}
$('nav').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { flush(); show(b.dataset.v); } });
addEventListener('storage', ev => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try { data = JSON.parse(ev.newValue); } catch (e) { return; }
  if (!touched) { draft = null; if (view !== 'program') show(view); }
});
show('train');

/* ---------- Updates ---------- */

const toast = $('toast'); let toastT = null;
function showToast(html, ms) { clearTimeout(toastT); toast.innerHTML = html; toast.hidden = false; if (ms) toastT = setTimeout(() => { toast.hidden = true; }, ms); }
const X = '<button class="x" id="upd-close" aria-label="Dismiss">×</button>';
toast.addEventListener('click', ev => {
  const id = ev.target.id;
  if (id === 'upd-restart') { flush(); location.reload(); }
  if (id === 'upd-close') { clearTimeout(toastT); toast.hidden = true; }
});
// After a restart into a new version, say so once.
{
  const m = $('ver').textContent.match(/Version (\S+)/), v = m && m[1];
  try {
    const seen = localStorage.getItem('gymlog.version');
    if (v && v !== 'dev') { if (seen && seen !== v) showToast(`<span>Updated to version ${esc(v)}</span>${X}`, 5000); localStorage.setItem('gymlog.version', v); }
  } catch (e) { /* no storage */ }
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', async () => {
  try {
    const hadController = !!navigator.serviceWorker.controller; // false on the very first install: nothing to announce
    const reg = await navigator.serviceWorker.register('sw.js');
    const watch = w => {
      if (!w || !hadController) return;
      showToast(`<span>Downloading a new version…</span>${X}`);
      w.addEventListener('statechange', () => {
        if (w.state === 'activated') showToast(`<span>New version ready.</span><button class="btn pri" id="upd-restart">Restart</button>${X}`);
        else if (w.state === 'redundant') toast.hidden = true;
      });
    };
    if (reg.installing) watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // Look for a new version whenever the app comes back to the screen.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  } catch (e) { /* no service worker */ }
});
