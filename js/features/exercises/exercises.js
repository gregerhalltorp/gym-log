// Exercise bank screen (Program → Exercises): name, movement pattern, how it's logged,
// muscles and activation, with live alternatives. Changes are kept as a draft until Save.

import { $, esc } from '../../shared/dom.js';
import { clone, uniqueId, exerciseList, MUSCLES, PATTERNS } from '../../shared/data.js';
import { alternatives } from './alternatives.js';

const nice = s => String(s).replace(/-/g, ' ');

export function mount(ctx) {
  let edit = null, dirty = false, current = null;

  const ensure = () => { if (!edit) edit = clone(ctx.data().exercises); };
  const mark = () => { dirty = true; $('exstat').textContent = 'Unsaved changes'; };
  const inUse = id => Object.values(ctx.data().sessions).some(s => s.entries.some(e => e.exercise === id))
    || Object.values(ctx.data().programs).some(p => p.slots.some(s => s.exercise === id));

  function render() {
    ensure();
    $('exstat').textContent = dirty ? 'Unsaved changes' : '';
    const exs = exerciseList({ exercises: edit }, { includeArchived: true });
    if (!current || !edit[current]) current = exs.length ? exs[0].id : null;
    $('expick').innerHTML = `<div class="acts pickrow"><label class="lab grow">Exercise<select id="exsel">${exs.map(x => `<option value="${esc(x.id)}"${x.id === current ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('')}</select></label><button class="btn" data-a="newex">+ New</button></div>`;
    const x = current && edit[current];
    if (!x) { $('exedit').innerHTML = '<p class="empty">No exercises yet.</p>'; return; }
    const sel = (k, cur, list, none) => `<select data-k="${k}" id="ex-${k}">${none ? `<option value=""${!cur ? ' selected' : ''}>${none}</option>` : ''}${list.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const alts = alternatives({ exercises: edit }, x.id);
    const muscleOpts = cur => MUSCLES.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${nice(m)}</option>`).join('');
    const free = MUSCLES.filter(m => !(x.muscles || []).some(q => q.muscle === m));
    $('exedit').innerHTML = `<div class="pex">
<label class="lab">Name<input data-k="name" id="ex-name" value="${esc(x.name)}"></label>
<div class="pg"><label class="lab">Movement pattern${sel('pattern', x.pattern || '', PATTERNS.map(p => [p, nice(p)]), '— not set —')}</label>
<label class="lab">Log as${sel('measure', x.measure, [['reps', 'Reps'], ['time', 'Seconds'], ['distance', 'Metres']])}</label>
<label class="lab">Weight is${sel('load', x.load, [['total', 'Total'], ['per-hand', 'Per hand']])}</label></div>
<label class="chk"><input type="checkbox" data-k="weighted" id="ex-weighted"${x.weighted !== false ? ' checked' : ''}>Log weight</label>
<h3 class="sub">Muscles <span class="mute">activation 1–5</span></h3>
${(x.muscles || []).map((m, i) => `<div class="mrow" data-m="${i}"><select data-k="muscle" id="exm-${i}" aria-label="Muscle">${muscleOpts(m.muscle)}</select><select data-k="activation" id="exa-${i}" aria-label="Activation">${[1, 2, 3, 4, 5].map(v => `<option${v === +m.activation ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn" data-a="rmmuscle" aria-label="Remove ${esc(nice(m.muscle))}">Remove</button></div>`).join('') || '<p class="mute">No muscles yet.</p>'}
${free.length ? '<div class="acts"><button class="btn" data-a="addmuscle">+ Add muscle</button></div>' : ''}
<p class="alts"><b>Alternatives:</b> ${alts.length ? alts.map(a => `${esc(edit[a.id].name)} <span class="mute">(${a.direction})</span>`).join(', ') : '<span class="mute">none with this pattern and muscle profile</span>'}</p>
<label class="lab">Notes<input data-k="notes" id="ex-notes" value="${esc(x.notes || '')}" placeholder="Optional: setup, cues"></label>
<label class="chk"><input type="checkbox" data-k="archived" id="ex-archived"${x.archived ? ' checked' : ''}>Archived (hidden from pickers, kept in history)</label>
${!inUse(x.id) ? '<div class="acts"><button class="btn" data-a="delex">Delete exercise</button></div>' : ''}
</div>`;
  }

  function rerenderKeepingFocus() { const keep = document.activeElement && document.activeElement.id; render(); if (keep && $(keep)) $(keep).focus(); }

  $('expick').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a="newex"]'); if (!b) return;
    const id = 'new-' + Date.now().toString(36);
    edit[id] = { id, name: 'New exercise', measure: 'reps', weighted: true, load: 'total', pattern: null, muscles: [], notes: '', archived: false, _new: true };
    current = id; mark(); render(); const n = $('ex-name'); if (n) n.select();
  });
  $('expick').addEventListener('change', ev => { if (ev.target.id === 'exsel') { current = ev.target.value; render(); } });
  $('exedit').addEventListener('input', ev => {
    const t = ev.target, k = t.dataset.k; if (!k) return;
    const x = edit[current], row = t.closest('.mrow');
    if (row) { const m = x.muscles[+row.dataset.m]; if (k === 'muscle') m.muscle = t.value; else m.activation = +t.value; mark(); rerenderKeepingFocus(); return; }
    if (k === 'weighted' || k === 'archived') x[k] = t.checked;
    else if (k === 'pattern') { x.pattern = t.value || null; mark(); rerenderKeepingFocus(); return; }
    else x[k] = t.value;
    mark();
  });
  $('exedit').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, x = edit[current];
    if (a === 'addmuscle') { const free = MUSCLES.find(m => !x.muscles.some(q => q.muscle === m)); if (free) x.muscles.push({ muscle: free, activation: 3 }); }
    if (a === 'rmmuscle') x.muscles.splice(+b.closest('.mrow').dataset.m, 1);
    if (a === 'delex') { delete edit[x.id]; current = null; }
    mark(); render();
  });
  $('exsave').addEventListener('click', () => {
    if (!edit) return;
    // New exercises get an id from their final name.
    for (const x of Object.values(edit).filter(x => x._new)) {
      const others = { ...edit }; delete others[x.id];
      const id = uniqueId(x.name || 'exercise', others);
      delete x._new; delete edit[x.id];
      if (current === x.id) current = id;
      x.id = id; edit[id] = x;
    }
    const data = ctx.data();
    data.exercises = clone(edit);
    const ok = ctx.save();
    dirty = !ok; edit = null;
    render();
    $('exstat').textContent = ok ? 'Saved' : 'Couldn’t save on this device';
  });
  $('exundo').addEventListener('click', () => { edit = null; dirty = false; render(); });

  return {
    show: render,
    reset() { edit = null; dirty = false; },
  };
}
