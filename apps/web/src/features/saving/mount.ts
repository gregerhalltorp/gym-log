// Connects saving to the app: when to do it, and what the screens show.

import { account } from '@features/account';
import type { AppContext } from '@shared/context';
import * as store from '@shared/store';
import { clone } from '@trana/core/data';
import type { Data } from '@trana/core/types';
import { createSignal, snapshot } from 'solid-js';
import { createSaving, type Saving, type Sent, type Status } from './saving';

/** After the last change: no need to send every set by itself, and
 * comparing everything takes too long to do for every letter that's typed. */
const SOON = 2500;
/** While something is waiting and the connection is gone. */
const RETRY = 30_000;

const [status, setStatus] = createSignal<Status>({ is: 'off' });

export { status };
/** What the screens can do. Set when the app starts. */
export let saving: Saving | null = null;

/**
 * Is there no account on this phone yet? Not when a login has only run out: that must never be
 * in the way of a workout.
 */
export function needsAccount(): boolean {
  const s = status();
  if (s.is === 'off') return !account.email() && !s.was;
  return s.is === 'other' || s.is === 'uninvited' || (s.is === 'ask' && !s.again);
}

/** Send and fetch now, as before an export. */
export const saveNow = (): Promise<void> => saving?.run() ?? Promise.resolve();

/** Send everything, before asking the server for something that builds on it. */
export const sendAll = (): Promise<Sent> =>
  saving?.send() ?? Promise.resolve<Sent>({ is: 'not-now' });

export function mount(ctx: AppContext): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The change came from the account: nothing to send. */
  let ours = false;

  const s = createSaving({
    api: account.api,
    email: account.email,
    data: () => snapshot(ctx.data()) as Data,
    catchUp() {
      const next = store.fromOtherTab();
      if (next) ctx.replaceData(next, { external: true });
    },
    change(change) {
      const next = clone(snapshot(ctx.data()) as Data);
      change(next);
      ours = true;
      const ok = ctx.replaceData(next, { external: true, save: true });
      ours = false;
      return ok;
    },
    replace: (next) => ctx.replaceData(next),
    storage: {
      getItem: (k) => localStorage.getItem(k),
      setItem: (k, v) => localStorage.setItem(k, v),
      removeItem: (k) => localStorage.removeItem(k),
    },
    random: () => crypto.randomUUID(),
    now: Date.now,
    alone: (work) => (navigator.locks ? navigator.locks.request('trana-saving', work) : work()),
    log: (what, e) => console.warn(`Saving with the account: ${what}`, e),
    show: (next) => setStatus(() => next),
    onLoginOver: () => account.logOut(),
    onReplaced: (names) => {
      const some = names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
      ctx.toast(`Changed on another phone too, and that version is used now: ${some}.`);
    },
  });
  saving = s;
  s.start();

  const go = (after: number) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      await s.run();
      const now = status();
      if ((now.is === 'on' || now.is === 'off') && now.offline) go(RETRY);
    }, after);
  };
  ctx.whenChanged(() => {
    if (ours) return;
    // Not "Saved" until it is. How many are waiting is counted when it's sent.
    const now = status();
    if (now.is === 'on') setStatus(() => ({ ...now, busy: true, waiting: now.waiting || 1 }));
    go(SOON);
  });
  account.whenChanged(() => go(0));
  addEventListener('online', () => go(0));
  addEventListener('offline', () => go(0));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') go(0);
  });
  go(0);
}
