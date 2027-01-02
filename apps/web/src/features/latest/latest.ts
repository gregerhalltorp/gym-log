// Asking the server for what a screen shows, and keeping the answers. The one from last time is
// shown while asking, and when there's no connection. With it goes its label, so if nothing has
// changed the server only says that. See docs/logic-on-the-server.md.

import type { Api } from '@features/account';
import type { Sent } from '@features/saving';
import type { Problem } from '@trana/api';

export const SEEN_KEY = 'trana.seen';
/** How many answers are kept: the ones asked for last. */
const MOST = 12;
/** And always this one: without it there's no logging in a basement. */
export const WORKOUTS = 'workouts';

export interface LatestDeps {
  api: Api;
  /** Whose answers they are. */
  email: () => string | null;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  /** What's been changed here has to be there first, or it would be missing in the answer. */
  sendAll: () => Promise<Sent>;
  now: () => number;
}

/** What to ask, and with which headers. */
export type Get<T> = (
  api: Api,
  headers: { 'if-none-match'?: string },
) => Promise<{ data?: T; error?: Problem; response: Response }>;

export type Answer<T> =
  /** Also when nothing had changed since last time. */
  | { is: 'there'; data: T }
  | { is: 'offline' }
  /** `why`: what the server said. */
  | { is: 'no'; why: Problem['error'] };

interface Kept {
  label: string;
  data: unknown;
  at: number;
}
interface Box {
  email: string;
  answers: Record<string, Kept>;
}

export function createLatest(d: LatestDeps) {
  /** Read each time: another tab may have kept something, or logging out has cleared it. */
  function box(): Box {
    const email = d.email() ?? '';
    try {
      const b = JSON.parse(d.storage.getItem(SEEN_KEY) ?? 'null') as Box | null;
      // Logged out by the server, the last ones can still be looked at.
      if (b && (b.email === email || !email)) return b;
    } catch {
      /* start over */
    }
    return { email, answers: {} };
  }
  function keep(key: string, k: Kept): void {
    const b = box();
    b.answers[key] = k;
    const latest = Object.entries(b.answers).sort(([, x], [, y]) => y.at - x.at);
    b.answers = Object.fromEntries(latest.filter(([name], i) => i < MOST || name === WORKOUTS));
    try {
      d.storage.setItem(SEEN_KEY, JSON.stringify(b));
    } catch {
      /* no room: this visit only */
    }
  }

  return {
    /** Ask once, without keeping the answer; null if it didn't work. */
    async once<T>(get: Get<T>): Promise<T | null> {
      try {
        return (await get(d.api, {})).data ?? null;
      } catch {
        return null;
      }
    },

    /** What the server answered last time. */
    seen: <T>(key: string): T | null => (box().answers[key]?.data as T | undefined) ?? null,

    /**
     * Change something on the server. First it gets what's been changed here, since this may build
     * on it; afterwards what it led to is fetched, for the log on this phone.
     */
    async change<T>(make: (api: Api) => ReturnType<Get<T>>): Promise<Answer<T>> {
      const sent = await d.sendAll();
      if (sent.is === 'not-now') return { is: 'offline' };
      if (sent.is === 'login') return { is: 'no', why: 'login' };
      let r: Awaited<ReturnType<Get<T>>>;
      try {
        r = await make(d.api);
      } catch {
        return { is: 'offline' };
      }
      if (!r.data) return { is: 'no', why: r.error?.error ?? 'broken' };
      await d.sendAll();
      return { is: 'there', data: r.data };
    },

    async ask<T>(key: string, get: Get<T>): Promise<Answer<T>> {
      const sent = await d.sendAll();
      if (sent.is === 'not-now') return { is: 'offline' };
      if (sent.is === 'login') return { is: 'no', why: 'login' };
      const last = box().answers[key];
      let r: Awaited<ReturnType<Get<T>>>;
      try {
        r = await get(d.api, last ? { 'if-none-match': last.label } : {});
      } catch {
        return { is: 'offline' };
      }
      if (r.response.status === 304 && last) {
        keep(key, { ...last, at: d.now() });
        return { is: 'there', data: last.data as T };
      }
      if (!r.data) return { is: 'no', why: r.error?.error ?? 'broken' };
      keep(key, { label: r.response.headers.get('etag') ?? '', data: r.data, at: d.now() });
      return { is: 'there', data: r.data };
    },
  };
}
export type Latest = ReturnType<typeof createLatest>;
