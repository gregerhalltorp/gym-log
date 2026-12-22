// App page: export and import backups, and the note about the pre-upgrade copy.
// File format rules live in backup-file.js.

import { $, esc } from '../../shared/dom.js';
import { ymd, today, dateLabel } from '../../shared/format.js';
import * as store from '../../shared/store.js';
import { backupOf, readBackup, mergeData } from './backup-file.js';

export function mount(ctx) {
  let pending = null;

  function render() {
    const data = ctx.data(), n = Object.keys(data.sessions).length, lb = data.settings && data.settings.lastBackup;
    $('bwhen').textContent = `${n} session${n === 1 ? '' : 's'} on this device. ` + (lb ? 'Last export: ' + dateLabel(ymd(new Date(lb))) + '.' : 'Not exported yet.');
    $('bupgrade').hidden = !store.hasV1Copy();
  }

  $('bexport').addEventListener('click', async () => {
    ctx.flush();
    const data = ctx.data(), name = 'gym-log-backup-' + today() + '.json';
    const blob = new Blob([JSON.stringify(backupOf(data), null, 1)], { type: 'application/json' });
    let done = false;
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); done = true; }
    } catch (e) { if (e && e.name === 'AbortError') { $('bstat').textContent = 'Export cancelled.'; return; } }
    if (!done) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    data.settings = data.settings || {}; data.settings.lastBackup = Date.now(); ctx.save(); store.dropV1Copy();
    render(); $('bstat').textContent = 'Backup exported.';
  });

  $('bfile').addEventListener('change', async ev => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      pending = readBackup(JSON.parse(await f.text()));
      const ss = Object.values(pending.sessions), dates = ss.map(s => s.date).sort();
      $('bconfirm').innerHTML = `<p>This file has <b>${ss.length} session${ss.length === 1 ? '' : 's'}</b>${dates.length ? ` (${esc(dateLabel(dates[0]))} – ${esc(dateLabel(dates[dates.length - 1]))})` : ''}, ${Object.keys(pending.programs).length} programs and ${Object.keys(pending.exercises).length} exercises. Importing adds them to this device; anything with the same date and program, or the same name, is replaced.</p><div class="acts"><button class="btn pri" id="bdo">Import</button><button class="btn" id="bno">Cancel</button></div>`;
      $('bstat').textContent = '';
    } catch (e) { pending = null; $('bconfirm').innerHTML = ''; $('bstat').textContent = 'That file isn’t a Gym log backup.'; }
  });

  $('bconfirm').addEventListener('click', ev => {
    const id = ev.target.id; if (id !== 'bdo' && id !== 'bno') return;
    if (id === 'bdo' && pending) {
      const ok = ctx.replaceData(mergeData(ctx.data(), pending));
      $('bstat').textContent = ok ? 'Import done.' : 'Couldn’t save on this device.';
    }
    pending = null; $('bconfirm').innerHTML = '';
    if (id === 'bdo') render();
  });

  return { show: render };
}
