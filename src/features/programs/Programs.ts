// Programs screen (Program → Programs): edit programs and their exercise slots.
// Changes are kept as a draft until Save.

import './programs.css';
import { $, esc } from '@shared/dom';
import { clone, uniqueId, programList, exerciseList } from '@shared/data';
import type { AppContext, SliceView } from '@shared/context';
import type { Program, Slot } from '@shared/types';

type SlotField = 'exercise' | 'sets' | 'reps' | 'rest' | 'hint';

export function mount(ctx: AppContext): SliceView {
  let edit: Record<string, Program> | null = null, dirty = false, current: string | null = null;

  const ensure = (): Record<string, Program> => (edit ??= clone(ctx.data().programs));
  const mark = () => { dirty = true; $('prstat').textContent = 'Unsaved changes'; };
  const hasSessions = (id: string) => Object.values(ctx.data().sessions).some(s => s.program === id);

  function render(): void {
    const progs = ensure();
    $('prstat').textContent = dirty ? 'Unsaved changes' : '';
    const list = programList({ programs: progs }, { includeArchived: true });
    if (!current || !progs[current]) current = list[0]?.id ?? null;
    $('prpick').innerHTML = `<div class="filt">${list.map(p => `<button data-p="${esc(p.id)}" aria-pressed="${p.id === current}">${esc(p.name)}${p.archived ? ' (archived)' : ''}</button>`).join('')}<button data-a="newprog">+ New program</button></div>`;
    const p = current ? progs[current] : undefined;
    if (!p) { $('predit').innerHTML = '<p class="empty">No programs yet.</p>'; return; }
    const exercises = ctx.data().exercises, exs = exerciseList(ctx.data());
    const opts = (cur: string) => {
      const known = exercises[cur];
      const options = exs.some(x => x.id === cur) ? exs : [...exs, known ?? { id: cur, name: cur, archived: true }];
      return options.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('');
    };
    const n = p.slots.length;
    $('predit').innerHTML = `<label class="lab">Program name<input id="prname" data-k="pname" value="${esc(p.name)}"></label>`
      + p.slots.map((s, i) => `<div class="pex" data-i="${i}">
<label class="lab">Exercise<select data-k="exercise" id="pe-${esc(s.id)}">${opts(s.exercise)}</select></label>
<div class="pg"><label class="lab">Sets<input data-k="sets" id="ps-${esc(s.id)}" inputmode="numeric" value="${esc(s.sets)}"></label><label class="lab">Reps or time<input data-k="reps" id="pr-${esc(s.id)}" value="${esc(s.reps)}"></label><label class="lab">Rest<input data-k="rest" id="pt-${esc(s.id)}" value="${esc(s.rest)}"></label></div>
<label class="lab">Hint<input data-k="hint" id="ph-${esc(s.id)}" value="${esc(s.hint)}" placeholder="Optional, e.g. move up when 3 × 12 is easy"></label>
<div class="acts"><button class="btn" data-a="up"${i ? '' : ' disabled'}>Move up</button><button class="btn" data-a="down"${i < n - 1 ? '' : ' disabled'}>Move down</button><button class="btn" data-a="rm">Remove</button></div></div>`).join('')
      + `<div class="acts"><button class="btn" data-a="newslot">+ Add exercise</button>${p.archived ? '<button class="btn" data-a="unarchive">Restore program</button>' : `<button class="btn" data-a="archive">${hasSessions(p.id) ? 'Archive program' : 'Delete program'}</button>`}</div>`;
  }

  $('prpick').addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.p) { current = b.dataset.p; render(); return; }
    if (b.dataset.a === 'newprog') {
      const progs = ensure(), id = uniqueId('New program', progs);
      const order = Math.max(-1, ...Object.values(progs).map(p => p.order ?? 0)) + 1;
      progs[id] = { id, name: 'New program', order, slots: [], archived: false };
      current = id; mark(); render();
    }
  });
  $('predit').addEventListener('input', ev => {
    const t = ev.target as HTMLInputElement, k = t.dataset.k, p = current ? edit?.[current] : undefined;
    if (!k || !p) return;
    if (k === 'pname') p.name = t.value;
    else {
      const s = p.slots[Number(t.closest<HTMLElement>('.pex')?.dataset.i)];
      if (!s) return;
      if (k === 'sets') s.sets = Math.max(1, parseInt(t.value) || 1);
      else s[k as Exclude<SlotField, 'sets'>] = t.value;
    }
    mark();
  });
  $('predit').addEventListener('click', ev => {
    const b = (ev.target as Element).closest<HTMLElement>('button[data-a]'), p = current ? edit?.[current] : undefined;
    if (!b || !p || !edit) return;
    const a = b.dataset.a, i = Number(b.closest<HTMLElement>('.pex')?.dataset.i ?? -1), sl = p.slots;
    const swap = (x: number, y: number) => { const t = sl[x]!; sl[x] = sl[y]!; sl[y] = t; };
    if (a === 'up' && i > 0) swap(i - 1, i);
    if (a === 'down' && i >= 0 && i < sl.length - 1) swap(i, i + 1);
    if (a === 'rm' && i >= 0) sl.splice(i, 1);
    if (a === 'newslot') {
      let n = 1; while (sl.some(s => s.id === 's' + n)) n++;
      const first = exerciseList(ctx.data())[0];
      const slot: Slot = { id: 's' + n, exercise: first ? first.id : '', sets: 3, reps: '10', rest: '60–90 s', hint: '' };
      sl.push(slot);
    }
    if (a === 'archive') { if (hasSessions(p.id)) p.archived = true; else { delete edit[p.id]; current = null; } }
    if (a === 'unarchive') p.archived = false;
    mark(); render();
  });
  $('prsave').addEventListener('click', () => {
    if (!edit) return;
    ctx.data().programs = clone(edit);
    const ok = ctx.save();
    dirty = !ok; edit = null;
    render();
    $('prstat').textContent = ok ? 'Saved' : 'Couldn’t save on this device';
  });
  $('prundo').addEventListener('click', () => { edit = null; dirty = false; render(); });

  return {
    show: render,
    reset() { edit = null; dirty = false; },
  };
}
