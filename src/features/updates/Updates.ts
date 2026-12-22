// New-version notices: registers the service worker, says when an update is downloading
// and ready (with Restart), and once after restarting into a new version.

import { $, esc, toast, hideToast, appVersion } from '@shared/dom';
import type { AppContext } from '@shared/context';

export function mount(ctx: AppContext): void {
  $('toast').addEventListener('click', ev => {
    if ((ev.target as Element).id === 'upd-restart') { ctx.flush(); location.reload(); }
  });

  // After a restart into a new version, say so once.
  const v = appVersion();
  try {
    const seen = localStorage.getItem('gymlog.version');
    if (v !== 'dev') {
      if (seen && seen !== v) toast(`<span>Updated to version ${esc(v)}</span>`, 5000);
      localStorage.setItem('gymlog.version', v);
    }
  } catch { /* no storage */ }

  // No service worker in the dev server: it would cache files that change on every save.
  if (import.meta.env.DEV || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  addEventListener('load', async () => {
    try {
      const hadController = !!navigator.serviceWorker.controller; // false on the very first install: nothing to announce
      const reg = await navigator.serviceWorker.register('sw.js');
      const watch = (w: ServiceWorker | null) => {
        if (!w || !hadController) return;
        toast('<span>Downloading a new version…</span>');
        w.addEventListener('statechange', () => {
          if (w.state === 'activated') toast('<span>New version ready.</span><button class="btn pri" id="upd-restart">Restart</button>');
          else if (w.state === 'redundant') hideToast();
        });
      };
      if (reg.installing) watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // Look for a new version whenever the app comes back to the screen.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    } catch { /* no service worker */ }
  });
}
