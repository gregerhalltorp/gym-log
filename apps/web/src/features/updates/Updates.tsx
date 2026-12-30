// New-version notices: registers the service worker, says when an update is downloading
// and ready (with Restart), and once after restarting into a new version (version.ts).
// No screen of its own: it speaks through the shared toast.

import { account } from '@features/account';
import type { AppContext } from '@shared/context';
import { appVersion } from '@shared/dom';
import { hideToast } from '@shared/toast';
import { startNotice } from './version';

const VERSION_KEY = 'gymlog.version';

export function mount(ctx: AppContext, whenOutdated = account.whenOutdated): void {
  let worker: ServiceWorkerRegistration | undefined;
  const sayRestart = (why: string) =>
    ctx.toast(
      <>
        <span>{why}</span>
        <button
          class="btn pri"
          id="upd-restart"
          onClick={() => {
            ctx.flush();
            location.reload();
          }}
        >
          Restart
        </button>
      </>,
    );

  // The server doesn't answer this version any more (docs/api-versions.md). A notice and not
  // a closed door: a workout can always be logged.
  whenOutdated(async () => {
    await worker?.update().catch(() => {});
    if (!worker?.installing) sayRestart('This version is too old for the server.');
  });

  // After a restart into a new version, say so once.
  try {
    const v = appVersion();
    const { notice, remember } = startNotice(localStorage.getItem(VERSION_KEY), v);
    if (notice) ctx.toast(notice, 5000);
    if (remember) localStorage.setItem(VERSION_KEY, v);
  } catch {
    /* no storage */
  }

  // No service worker in the dev server: it would cache files that change on every save.
  if (import.meta.env.DEV || !('serviceWorker' in navigator) || location.protocol === 'file:')
    return;
  addEventListener('load', async () => {
    try {
      const hadController = !!navigator.serviceWorker.controller; // false on the very first install: nothing to announce
      const reg = await navigator.serviceWorker.register('sw.js');
      worker = reg;
      const watch = (w: ServiceWorker | null) => {
        if (!w || !hadController) return;
        ctx.toast('Downloading a new version…');
        w.addEventListener('statechange', () => {
          if (w.state === 'activated') {
            sayRestart('New version ready.');
          } else if (w.state === 'redundant') hideToast();
        });
      };
      if (reg.installing) watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // Look for a new version whenever the app comes back to the screen.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    } catch {
      /* no service worker */
    }
  });
}
