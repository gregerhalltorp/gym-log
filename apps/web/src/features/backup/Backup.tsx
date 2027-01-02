// App page: the account (its own slice), export and import backups, and the version. File format
// rules live in backup-file.ts, the wording in summary.ts.

import './backup.css';
import { AccountPanel, saveNow, status as saving } from '@features/saving';
import type { AppContext, Slice } from '@shared/context';
import { appVersion } from '@shared/dom';
import { Fold } from '@shared/Fold';
import { today } from '@trana/core/format';
import type { Data } from '@trana/core/types';
import { createSignal, Show } from 'solid-js';
import { backupOf, mergeData, OtherVersion, readBackup } from './backup-file';
import { deviceLine, importSummary } from './summary';

export function create(ctx: AppContext): Slice {
  /** A file read and waiting for "Import" or "Cancel". */
  const [pending, setPending] = createSignal<Data | null>(null);
  const [status, setStatus] = createSignal('');
  /** The line that's open. */
  const [opened, setOpened] = createSignal<'out' | 'in' | null>(null);
  const fold = (which: 'out' | 'in') => ({
    open: opened() === which,
    onToggle: () => {
      setOpened((o) => (o === which ? null : which));
      setPending(null);
      setStatus('');
    },
  });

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
        <AccountPanel flush={() => ctx.flush()} />
        <div id="backup">
          <div class="ghead inset">
            <h2>Backup</h2>
            <p>
              {saving().is === 'on'
                ? 'A file of your own with everything in it.'
                : 'Your log is saved on this phone only. A backup is a file with everything in it.'}
            </p>
            <p class="mute" id="bwhen">
              {deviceLine(ctx.data())}
            </p>
            <p class="mute" id="bstat" role="status">
              {status()}
            </p>
          </div>
          <div class="list">
            <Fold id="bout" label="Export a backup" {...fold('out')}>
              <p>Save the file somewhere that isn’t this phone.</p>
              <button class="btn wide pri" id="bexport" onClick={() => void exportBackup()}>
                Export
              </button>
            </Fold>
            <Fold id="bin" label="Import a backup" {...fold('in')}>
              <Show
                when={pending()}
                fallback={
                  <>
                    <p>
                      What’s in the file is added to what you have. Anything with the same date and
                      program, or the same name, is replaced.
                    </p>
                    <label class="btn wide" for="bfile">
                      Choose a file
                    </label>
                    <input
                      type="file"
                      id="bfile"
                      accept="application/json,.json"
                      hidden
                      onChange={(e) => void readFile(e.currentTarget)}
                    />
                  </>
                }
              >
                {(incoming) => {
                  const sum = () => importSummary(incoming());
                  return (
                    <>
                      <p id="bfound">
                        This file has <b>{sum().sessions}</b>
                        {sum().range}, {sum().rest}. Anything with the same date and program, or the
                        same name, is replaced.
                      </p>
                      <button class="btn wide pri" id="bdo" onClick={importNow}>
                        Import
                      </button>
                      <button class="btn wide" id="bno" onClick={() => setPending(null)}>
                        Cancel
                      </button>
                    </>
                  );
                }}
              </Show>
            </Fold>
          </div>
        </div>
        <p class="ver inset" id="ver">
          Gym log, version {appVersion()}
        </p>
      </>
    );
  }

  return { View: BackupView };
}
