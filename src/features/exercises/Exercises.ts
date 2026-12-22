// Exercise bank screen (Program → Exercises): name, movement pattern, how it's logged,
// muscles and activation, with live alternatives. Changes are kept as a draft until Save.

import './exercises.css';
import { $, maybe, esc } from '@shared/dom';
import { clone, uniqueId, exerciseList, MUSCLES, PATTERNS } from '@shared/data';
import type { AppContext, SliceView } from '@shared/context';
import type { Exercise, Load, Measure, Muscle, Pattern } from '@shared/types';
import { alternatives } from './alternatives';

const nice = (s: string) => s.replace(/-/g, ' ');

/** An exercise not saved yet: it gets its id from its name on Save. */
type Draft = Exercise & { _new?: true };

export function mount(ctx: AppContext): SliceView {
  let edit: Record<string, Draft> | null = null, dirty = false, current: string | null = null;

  const ensure = (): Record<string, Draft> => (edit ??= clone(ctx.data().exercises));
  const mark = () => { dirty = true; $('exstat').textContent = 'Unsaved changes'; };
  const inUse = (id: string) => Object.values(ctx.data().sessions).some(s => s.entries.some(e => e.exercise === id))
    || Object.values(ctx.data().programs).some(p => p.slots.some(s => s.exercise === id));

  function render(): void {
    const exs = ensure();
    $('exstat').textContent = dirty ? 'Unsaved changes' : '';
    const list = exerciseList({ exercises: exs }, { includeArchived: true });
    if (!current || !exs[current]) current = list[0]?.id ?? null;
    $('expick').innerHTML = `<div class="acts pickrow"><label class="lab grow">Exercise<select id="exsel">${list.map(x => `<option value="${esc(x.id)}"${x.id === current ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('')}</select></label><button class="btn" data-a="newex">+ New</button></div>`;
    const x = current ? exs[current] : undefined;
    if (!x) { $('exedit').innerHTML = '<p class="empty">No exercises yet.</p>'; return; }
    const sel = (k: string, cur: string, options: readonly (readonly [string, string])[], none?: string) =>
      `<select data-k="${k}" id="ex-${k}">${none ? `<option value=""${!cur ? ' selected' : ''}>${none}</option>` : ''}${options.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const alts = alternatives({ exercises: exs }, x.id);
    const muscleOpts = (cur: Muscle) => MUSCLES.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${nice(m)}</option>`).join('');
    const free = MUSCLES.filter(m => !x.muscles.some(q => q.muscle === m));
    $('exedit').innerHTML = `<div class="pex">
<label class="lab">Name<input data-k="name" id="ex-name" value="${esc(x.name)}"></label>
<div class="pg"><label class="lab">Movement pattern${sel('pattern', x.pattern || '', PATTERNS.map(p => [p, nice(p)] as const), '— not set —')}</label>
<label class="lab">Log as${sel('measure', x.measure, [['reps', 'Reps'], ['time', 'Seconds'], ['distance', 'Metres']])}</label>
<label class="lab">Weight is${sel('load', x.load, [['total', 'Total'], ['per-hand', 'Per hand']])}</label></div>
<label class="chk"><input type="checkbox" data-k="weighted" id="ex-weighted"${x.weighted !== false ? ' checked' : ''}>Log weight</label>
<h3 class="sub">Muscles <span class="mute">activation 1–5</span></h3>
${x.muscles.map((m, i) => `<div class="mrow" data-m="${i}"><select data-k="muscle" id="exm-${i}" aria-label="Muscle">${muscleOpts(m.muscle)}</select><select data-k="activation" id="exa-${i}" aria-label="Activation">${[1, 2, 3, 4, 5].map(v => `<option${v === +m.activation ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn" data-a="rmmuscle" aria-label="Remove ${esc(nice(m.muscle))}">Remove</button></div>`).join('') || '<p class="mute">No muscles yet.</p>'}
${free.length ? '<div class="acts"><button class="btn" data-a="addmuscle">+ Add muscle</button></div>' : ''}
<p class="alts"><b>Alternatives:</b> ${alts.length ? alts.map(a => `${esc(exs[a.id]?.name ?? a.id)} <span class="mute">(${a.direction})</span>`).join(', ') : '<span class="mute">none with this pattern and muscle profile</span>'}</p>
<label class="lab">Notes<input data-k="notes" id="ex-notes" value="${esc(x.notes || '')}" placeholder="Optional: setup, cues"></label>
<label class="chk"><input type="checkbox" data-k="archived" id="ex-archived"${x.archived ? ' checked' : ''}>Archived (hidden from pickers, kept in history)</label>
${!inUse(x.id) ? '<div class="acts"><button class="btn" data-a="delex">Delete exercise</button></div>' : ''}
</div>`;
  }

  function rerenderKeepingFocus(): void {
    const keep = document.activeElement?.id;
    render();
    if (keep) maybe(keep)?.focus();
  }

  $('expick').addEventListener('click', ev => {
    if (!(ev.target as Element).closest('button[data-a="newex"]')) return;
    const exs = ensure(), id = 'new-' + Date.now().toString(36);
    exs[id] = { id, name: 'New exercise', measure: 'reps', weighted: true, load: 'total', pattern: null, muscles: [], notes: '', archived: false, _new: true };
    current = id; mark(); render();
    maybe<HTMLInputElement>('ex-name')?.select();
  });
  $('expick').addEventListener('change', ev => {
    const t = ev.target as HTMLSelectElement;
    if (t.id === 'exsel') { current = t.value; render(); }
  });
  $('exedit').addEventListener('input', ev => {
    const t = ev.target as HTMLInputElement, k = t.dataset.k, x = current ? edit?.[current] : undefined;
    if (!k || !x) return;
    const row = t.closest<HTMLElement>('.mrow');
    if (row) {
      const m = x.muscles[Number(row.dataset.m)];
      if (m) { if (k === 'muscle') m.muscle = t.value as Muscle; else m.activation = Number(t.value); }
      mark(); rerenderKeepingFocus(); return;
    }
    switch (k) {
      case 'weighted': x.weighted = t.checked; break;
      case 'archived': x.archived = t.checked; break;
      case 'pattern': x.pattern = (t.value || null) as Pattern | null; mark(); rerenderKeepingFocus(); return;
      case 'measure': x.measure = t.value as Measure; break;
      case 'load': x.load = t.value as Load; break;
      case 'name': x.name = t.value; break;
      case 'notes': x.notes = t.value; break;
    }
    mark();
  });
  $('exedit').addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('button[data-a]'), x = current ? edit?.[current] : undefined;
    if (!b || !x || !edit) return;
    const a = b.dataset.a;
    if (a === 'addmuscle') { const free = MUSCLES.find(m => !x.muscles.some(q => q.muscle === m)); if (free) x.muscles.push({ muscle: free, activation: 3 }); }
    if (a === 'rmmuscle') x.muscles.splice(Number(b.closest<HTMLElement>('.mrow')?.dataset.m), 1);
    if (a === 'delex') { delete edit[x.id]; current = null; }
    mark(); render();
  });
  $('exsave').addEventListener('click', () => {
    if (!edit) return;
    // New exercises get an id from their final name.
    for (const x of Object.values(edit).filter(x => x._new)) {
      const others: Record<string, Draft> = { ...edit };
      delete others[x.id];
      const id = uniqueId(x.name || 'exercise', others);
      delete x._new; delete edit[x.id];
      if (current === x.id) current = id;
      x.id = id; edit[id] = x;
    }
    ctx.data().exercises = clone(edit);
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
