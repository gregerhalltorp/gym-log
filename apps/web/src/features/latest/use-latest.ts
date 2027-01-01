// The latest from the server, for a component: what was seen last time at once, then the answer.

import { account } from '@features/account';
import { saveNow, sendAll, status } from '@features/saving';
import type { AppContext } from '@shared/context';
import type { Problem } from '@trana/api';
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import { createLatest, type Get, type Latest } from './latest';

export const theLatest = createLatest({
  api: account.api,
  email: account.email,
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  },
  sendAll,
  now: Date.now,
});

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A moment after a change, so that several at once are one question. */
const SOON = 300;
/** Goes up when there may be something new. */
const [news, setNews] = createSignal(0);
/** How many questions are on their way. */
const [asking, setAsking] = createSignal(0);

export { asking };

export function mount(ctx: AppContext): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  ctx.whenChanged(() => {
    clearTimeout(timer);
    timer = setTimeout(() => setNews((n) => n + 1), SOON);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') setNews((n) => n + 1);
  });
}

/** Is there a connection, as far as we know? */
export const offline = (): boolean => {
  const s = status();
  return (s.is === 'on' || s.is === 'off') && !!s.offline;
};

export interface Shown<T> {
  /** The latest there is; null if there's nothing yet. */
  data: T | null;
  /** Waiting for the server. */
  loading: boolean;
  /** Why the latest couldn't be fetched. */
  why: 'offline' | Problem['error'] | null;
}

/** How long typing has to stop before it's asked about. */
const PAUSE = 500;

export interface LatestOptions {
  /** Another, for tests. */
  source?: Latest;
  /**
   * Something in the question that is being typed. What's shown stays until there's an answer
   * about what it was changed to.
   */
  typed?: () => string;
  /** While true, what there is will do: news isn't asked about until it's over. */
  hold?: () => boolean;
}

/** `key` names the question, and is where the answer is kept. Asks again when it changes. */
export function useLatest<T>(
  key: () => string,
  get: Get<T>,
  { source = theLatest, typed = () => '', hold = () => false }: LatestOptions = {},
): () => Shown<T> {
  const [state, setState] = createSignal<Shown<T> & { key: string }>({
    key: '',
    data: null,
    loading: true,
    why: null,
  });
  let turn = 0;
  /** The last time didn't work, so what there is may be from long ago. */
  let failed = false;
  async function load(k: string): Promise<void> {
    const mine = ++turn;
    setState((s) => ({
      key: k,
      data: s.key === k ? s.data : source.seen<T>(k),
      loading: true,
      why: null,
    }));
    setAsking((n) => n + 1);
    const a = await source.ask(k, get).finally(() => setAsking((n) => n - 1));
    if (turn !== mine) return;
    failed = a.is !== 'there';
    setState((s) => ({
      key: k,
      // The same as what's shown stays as it is, so nothing is drawn again.
      data: a.is === 'there' && !isSame(a.data, s.data) ? a.data : s.data,
      loading: false,
      why: a.is === 'offline' ? 'offline' : a.is === 'no' ? a.why : null,
    }));
    if (a.is === 'offline' && !offline()) void saveNow(); // finds out, and tries again
  }
  const connected = createMemo(() => !offline());
  createEffect(
    () => [key(), news(), connected(), hold()] as const,
    ([k, , , held], before) => {
      if (held && before?.[0] === k && !failed) return;
      queueMicrotask(() => void load(k)); // as its own task: it changes what's shown
    },
  );
  let pause: ReturnType<typeof setTimeout> | undefined;
  createEffect(
    () => [key(), typed()] as const,
    ([k, t], before) => {
      clearTimeout(pause);
      // The first time, and for another question, the effect above asks.
      if (!before || before[0] !== k || before[1] === t) return;
      turn++; // an answer on its way is about what it was
      pause = setTimeout(() => void load(k), PAUSE);
    },
  );
  onCleanup(() => {
    clearTimeout(pause);
    turn++;
  });
  return state;
}
