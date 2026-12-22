// History screen: past sessions, newest first, filtered by program; edit opens the
// session in Train, delete asks once more.

import { $, esc } from '../../shared/dom.js';
import { programList, sessionsNewestFirst, orderedEntries, entryHasData } from '../../shared/data.js';
import { summarize, dateLabel } from '../../shared/format.js';

export function mount(ctx) {
  let filter = 'all', delArm = null;

  function render() {
    const data = ctx.data();
    $('hfilt').innerHTML = [['all', 'All'], ...programList(data, { includeArchived: true }).map(p => [p.id, p.name])]
      .map(([k, t]) => `<button data-f="${esc(k)}" aria-pressed="${k === filter}">${esc(t)}</button>`).join('');
    const list = sessionsNewestFirst(data).filter(s => filter === 'all' || s.program === filter);
    $('hlist').innerHTML = list.map(s => {
      const rows = orderedEntries(data, s).map(e => {
        if (!entryHasData(e) && !e.skipped && !e.note) return '';
        const result = e.skipped ? 'Skipped' : esc(summarize(e, data.exercises[e.exercise])) || '–';
        return `<tr><td>${esc(e.name)}${e.note ? `<small>${esc(e.note)}</small>` : ''}</td><td>${result}</td></tr>`;
      }).join('');
      const arm = delArm === s.id, pname = data.programs[s.program] ? data.programs[s.program].name : s.programName;
      return `<article class="ses" data-id="${esc(s.id)}"><div class="sh"><h3>${esc(dateLabel(s.date))}</h3><span>${esc(pname || '')}</span></div><table class="rows">${rows}</table><div class="acts"><button class="btn" data-a="open">Edit</button>${arm ? '<button class="btn pri" data-a="del2">Delete for good</button><button class="btn" data-a="cancel">Keep</button>' : '<button class="btn" data-a="del">Delete</button>'}</div></article>`;
    }).join('') || '<p class="empty">No sessions logged yet.</p>';
  }

  $('hfilt').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; filter = b.dataset.f; render(); });
  $('hlist').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return;
    const data = ctx.data(), id = b.closest('.ses').dataset.id, s = data.sessions[id], a = b.dataset.a;
    if (a === 'open') { ctx.navigate('train', { program: s.program, date: s.date }); return; }
    if (a === 'del') delArm = id;
    if (a === 'cancel') delArm = null;
    if (a === 'del2') { delArm = null; delete data.sessions[id]; ctx.save(); }
    render();
  });

  return { show: render };
}
