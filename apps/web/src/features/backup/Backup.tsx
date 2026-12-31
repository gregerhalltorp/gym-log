// App page: export and import backups, the account (its own slice) and the version line. File format rules live in backup-file.ts, the wording in summary.ts.

import './backup.css';
import { AccountPanel, saveNow, status as saving } from '@features/saving';
import type { AppContext, Slice } from '@shared/context';
import { appVersion } from '@shared/dom';
import { today } from '@trana/core/format';
import type { Data } from '@trana/core/types';
import { createSignal, Show } from 'solid-js';
import { backupOf, mergeData, OtherVersion, readBackup } from './backup-file';
import { deviceLine, importSummary } from './summary';

export function create(ctx: AppContext): Slice {
  /** A file read and waiting for "Import" or "Cancel". */
  const [pending, setPending] = createSignal<Data | null>(null);
  const [status, setStatus] = createSignal('');

  async function exportBackup(): Promise<void> {
    ctx.flush();
    if (saving().is === 'on') await saveNow(); // with what other phones have added
    const name = `gym-log-backup-${today()}.json`;
    const blob = new Blob([JSON.stringify(backupOf(ctx.data()), null, 1)], {
      type: 'application/json',
    });
    let done = false;
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        done = true;
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        setStatus('Export cancelled.');
        return;
      }
    }
    if (!done) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    ctx.update((d) => {
      d.settings = d.settings || {};
      d.settings.lastBackup = Date.now();
    });
    setStatus('Backup exported.');
  }

  async function readFile(input: HTMLInputElement): Promise<void> {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const incoming = readBackup(JSON.parse(await f.text()));
      setPending(() => incoming);
      setStatus('');
    } catch (e) {
      setPending(null);
      setStatus(
        e instanceof OtherVersion
          ? 'That backup is from another version of the app and can’t be read.'
          : 'That file isn’t a Gym log backup.',
      );
    }
  }

  function importNow(): void {
    const incoming = pending();
    setPending(null);
    if (!incoming) return;
    const ok = ctx.replaceData(mergeData(ctx.data(), incoming));
    setStatus(ok ? 'Import done.' : 'Couldn’t save on this device.');
  }

  function BackupView() {
    return (
      <>
        <div class="panel" id="backup">
          <h2>Backup</h2>
          <p>
            {saving().is === 'on'
              ? 'Your log is saved with your account. A backup is a file of your own with everything in it.'
              : 'Your log is saved on this device only. Export a backup now and then, and use Import to move your log to another phone or restore it.'}
          </p>
          <p class="mute" id="bwhen">
            {deviceLine(ctx.data())}
          </p>
          <div class="acts">
            <button class="btn pri" id="bexport" onClick={() => void exportBackup()}>
              Export backup
            </button>
            <label class="btn filebtn" for="bfile">
              Import backup
            </label>
            <input
              type="file"
              id="bfile"
              accept="application/json,.json"
              hidden
              onChange={(e) => void readFile(e.currentTarget)}
            />
          </div>
          <div id="bconfirm">
            <Show when={pending()}>
              {(incoming) => {
                const sum = () => importSummary(incoming());
                return (
                  <>
                    <p>
                      This file has <b>{sum().sessions}</b>
                      {sum().range}, {sum().rest}. Importing adds them to this device; anything with
                      the same date and program, or the same name, is replaced.
                    </p>
                    <div class="acts">
                      <button class="btn pri" id="bdo" onClick={importNow}>
                        Import
                      </button>
                      <button class="btn" id="bno" onClick={() => setPending(null)}>
                        Cancel
                      </button>
                    </div>
                  </>
                );
              }}
            </Show>
          </div>
          <span class="stat" id="bstat" role="status">
            {status()}
          </span>
        </div>
        <AccountPanel flush={() => ctx.flush()} />
        <p class="ver" id="ver">
          Gym log · Version {appVersion()}
        </p>
      </>
    );
  }

  return { View: BackupView };
}
