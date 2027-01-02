// Starts the app: the data store, the context every slice gets, the screens, and the router
// with the App root around them. main.tsx calls it for the real page; test/app.test.tsx
// calls it with a memory history and made-up data. See docs/architecture.md and docs/routing.md.

import * as backup from '@features/backup';
import * as exercises from '@features/exercises';
import * as history from '@features/history';
import * as latest from '@features/latest';
import * as limits from '@features/limits';
import * as programs from '@features/programs';
import * as saving from '@features/saving';
import * as suggest from '@features/suggest';
import * as train from '@features/train';
import * as updates from '@features/updates';
import { createAppData } from '@shared/app-data';
import type { AppContext } from '@shared/context';
import * as store from '@shared/store';
import { toast } from '@shared/toast';
import { hashHistory, type Navigator, type RouterHistory } from '@solidjs/router';
import { render } from '@solidjs/web';
import type { Data } from '@trana/core/types';
import { App } from './App';
import { createAppRouter, pathFor, type Screens } from './routes';

export interface StartOptions {
  root: HTMLElement;
  /** Default: hash URLs in the address bar. */
  history?: RouterHistory;
  /** Default: the data saved on this device. */
  initial?: Data;
  /** Default: save on this device. */
  save?: (d: Data) => boolean;
  /**
   * Default true: new-version notices, the service worker, and everything about the account:
   * saving, the latest from the server, and the login screen.
   */
  connected?: boolean;
  /** Default: the latest from our server. */
  latest?: latest.Latest;
  /** Default: when there's no account on this phone. */
  needsAccount?: () => boolean;
}

export function startApp(opts: StartOptions): { ctx: AppContext; dispose: () => void } {
  const appData = createAppData(opts.initial ?? store.load(), opts.save ?? store.save);
  /** The router's navigate(), handed over by App once the router is up. */
  let navigate: Navigator | null = null;

  const listeners: (() => void)[] = [];
  const changed = () => {
    for (const tell of listeners) tell();
  };

  const ctx: AppContext = {
    data: () => appData.data,
    update(change) {
      const ok = appData.update(change);
      changed();
      return ok;
    },
    replaceData(next, { external = false, save = !external } = {}) {
      const ok = appData.replace(next, { persist: save });
      for (const s of Object.values(screens)) s.reset?.({ external });
      changed();
      return ok;
    },
    whenChanged: (tell) => {
      listeners.push(tell);
    },
    navigate: (view, params, o) => navigate?.(pathFor(view, params), { replace: o?.replace }),
    toast,
    flush: () => {
      for (const s of Object.values(screens)) s.leave?.();
    },
  };

  const screens: Screens = {
    train: train.create(ctx, opts.latest),
    history: history.create(ctx, opts.latest),
    programs: programs.create(ctx, opts.latest),
    exercises: exercises.create(ctx),
    limits: limits.create(ctx),
    ...suggest.create(ctx, opts.latest),
    app: backup.create(ctx),
  };
  const connected = opts.connected !== false;
  if (connected) {
    updates.mount(ctx);
    saving.mount(ctx);
    latest.mount(ctx);
    train.mount(ctx);
  }

  const Router = createAppRouter(screens, opts.history ?? hashHistory());
  const dispose = render(
    () => (
      <Router>
        {(layout) => (
          <App
            ctx={ctx}
            needsAccount={opts.needsAccount ?? (() => connected && saving.needsAccount())}
            onNavigator={(n) => {
              navigate = n;
            }}
          >
            {layout.children}
          </App>
        )}
      </Router>
    ),
    opts.root,
  );
  return { ctx, dispose };
}
