// App page: export and import backups, the note about the pre-upgrade copy, and the version line.
// File format rules live in backup-file.ts.

import './backup.css';
import { $, esc, appVersion } from '@shared/dom';
import { ymd, today, dateLabel } from '@shared/format';
import * as store from '@shared/store';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import { backupOf, readBackup, mergeData } from './backup-file';

export function mount(ctx: AppContext): SliceView {
  let pending: Data | null = null;
  $('ver').textContent = `Gym log · Version ${appVersion()}`;

  function render(): void {
    const data = ctx.data(), n = Object.keys(data.sessions).length, lb = data.settings?.lastBackup;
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
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); done = true; }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') { $('bstat').textContent = 'Export cancelled.'; return; }
    }
    if (!done) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    ctx.update(d => { d.settings = d.settings || {}; d.settings.lastBackup = Date.now(); }); store.dropV1Copy();
    render(); $('bstat').textContent = 'Backup exported.';
  });

  $('bfile').addEventListener('change', async ev => {
    const input = ev.target as HTMLInputElement, f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const incoming = readBackup(JSON.parse(await f.text()));
      pending = incoming;
      const ss = Object.values(incoming.sessions), dates = ss.map(s => s.date).sort();
      const range = dates.length ? ` (${esc(dateLabel(dates[0]!))} – ${esc(dateLabel(dates[dates.length - 1]!))})` : '';
      $('bconfirm').innerHTML = `<p>This file has <b>${ss.length} session${ss.length === 1 ? '' : 's'}</b>${range}, ${Object.keys(incoming.programs).length} programs and ${Object.keys(incoming.exercises).length} exercises. Importing adds them to this device; anything with the same date and program, or the same name, is replaced.</p><div class="acts"><button class="btn pri" id="bdo">Import</button><button class="btn" id="bno">Cancel</button></div>`;
      $('bstat').textContent = '';
    } catch {
      pending = null; $('bconfirm').innerHTML = ''; $('bstat').textContent = 'That file isn’t a Gym log backup.';
    }
  });

  $('bconfirm').addEventListener('click', ev => {
    const id = (ev.target as Element).id;
    if (id !== 'bdo' && id !== 'bno') return;
    if (id === 'bdo' && pending) {
      const ok = ctx.replaceData(mergeData(ctx.data(), pending));
      $('bstat').textContent = ok ? 'Import done.' : 'Couldn’t save on this device.';
    }
    pending = null; $('bconfirm').innerHTML = '';
    if (id === 'bdo') render();
  });

  return { show: render };
}
