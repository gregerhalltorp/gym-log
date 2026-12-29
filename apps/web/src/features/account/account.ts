// Who's logged in. Kept on this device next to the log but not in it, so it never ends up in
// a backup. Everything from the browser comes in as `Browser`, for the tests.

import { createSignal } from 'solid-js';
import { FIREBASE_KEY, GOOGLE_CLIENT, SERVER } from './config';
import { type Login, LoginOver, type Pass, renew, swap } from './firebase';
import { loginPage, nonceOf, type Question, readAnswer, returnAddress } from './google';

const LOGIN_KEY = 'trana.login';
const QUESTION_KEY = 'trana.login-question';

export interface Browser {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  address: () => { origin: string; pathname: string; hash: string };
  /** Leave for another page. */
  go: (url: string) => void;
  /** Change the part after the # without leaving a trace in the history. */
  setHash: (hash: string) => void;
  random: () => string;
  now: () => number;
}

/** 'unknown': not asked, or no answer (offline, say). */
export type Invited = 'unknown' | 'yes' | 'no';

export function createAccount(b: Browser) {
  const [email, setEmail] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [problem, setProblem] = createSignal('');
  const [invited, setInvited] = createSignal<Invited>('unknown');
  /** Plain variables: nothing on screen reads them. */
  let login: Login | null = null;
  let pass: Pass | null = null;
  let renewing: Promise<string | null> | null = null;

  const read = <T>(key: string): T | null => {
    try {
      return JSON.parse(b.storage.getItem(key) ?? 'null') as T | null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown): void => {
    try {
      if (value === null) b.storage.removeItem(key);
      else b.storage.setItem(key, JSON.stringify(value));
    } catch {
      /* this visit only */
    }
  };

  function keep(next: Login | null, nextPass: Pass | null): void {
    login = next;
    pass = nextPass;
    write(LOGIN_KEY, next && { email: next.email, refresh: next.refresh });
    setEmail(next?.email ?? null);
    if (!next) setInvited('unknown');
  }

  /** Call before the router starts: Google's answer is where the router looks for our address. */
  async function start(): Promise<void> {
    const kept = read<Login>(LOGIN_KEY);
    if (kept?.refresh) {
      login = kept;
      setEmail(kept.email);
    }
    const answer = readAnswer(b.address().hash);
    if (!answer) return;
    const question = read<Question>(QUESTION_KEY);
    b.setHash(question?.back ?? '#/app');
    write(QUESTION_KEY, null);
    if ('error' in answer) {
      if (answer.error !== 'access_denied') setProblem('Google couldn’t log you in. Try again.');
      return;
    }
    // An answer to a question we didn't ask: someone else's link, or an old one.
    if (
      !question ||
      question.state !== answer.state ||
      nonceOf(answer.idToken) !== question.nonce
    ) {
      setProblem('That login didn’t start here. Try again.');
      return;
    }
    setBusy(true);
    try {
      const { pass: p, ...l } = await swap(b.fetch, FIREBASE_KEY, answer.idToken, b.now());
      keep(l, p);
      void checkInvited(); // the panel is already on screen, and only asks when it opens
    } catch (e) {
      setProblem(
        e instanceof LoginOver
          ? 'Couldn’t log you in. Try again.'
          : 'Couldn’t reach the login service. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  /** Leaves the app for Google's page, and comes back to `back`. */
  function logIn(back = '#/app'): void {
    setProblem('');
    const question = { state: b.random(), nonce: b.random(), back };
    const { origin, pathname } = b.address();
    write(QUESTION_KEY, question);
    b.go(loginPage(GOOGLE_CLIENT, returnAddress(origin, pathname), question));
  }

  function logOut(): void {
    setProblem('');
    keep(null, null);
  }

  /** Proof for the server of who this is; null if nobody is logged in. Throws if offline. */
  function token(): Promise<string | null> {
    if (!login) return Promise.resolve(null);
    if (pass && pass.expires - b.now() > 60_000) return Promise.resolve(pass.token);
    const was = login;
    renewing ??= renew(b.fetch, FIREBASE_KEY, was.refresh, b.now())
      .then(
        (r) => {
          if (login !== was) return null; // logged out meanwhile
          keep({ email: was.email, refresh: r.refresh }, r.pass);
          return r.pass.token;
        },
        (e) => {
          if (!(e instanceof LoginOver)) throw e;
          if (login === was) {
            keep(null, null);
            setProblem('You’ve been logged out. Log in again.');
          }
          return null;
        },
      )
      .finally(() => {
        renewing = null;
      });
    return renewing;
  }

  /** Ask our server something. null: nobody is logged in. Throws if it can't be reached. */
  async function send(
    path: string,
    body?: unknown,
  ): Promise<{ status: number; answer: unknown } | null> {
    const t = await token();
    if (!t) return null;
    const res = await b.fetch(SERVER + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        authorization: `Bearer ${t}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, answer: await res.json() };
  }

  /** Ask the server whether this account is let in. */
  async function checkInvited(): Promise<void> {
    try {
      const r = await send('/v1/me');
      if (r && login) setInvited(r.status === 200 ? 'yes' : r.status === 403 ? 'no' : 'unknown');
    } catch {
      setInvited('unknown');
    }
  }

  return { email, busy, problem, invited, start, logIn, logOut, token, send, checkInvited };
}
export type Account = ReturnType<typeof createAccount>;

export const account = createAccount({
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  },
  fetch: (url, init) => fetch(url, init),
  address: () => location,
  go: (url) => location.assign(url),
  setHash: (hash) => history.replaceState(null, '', hash),
  random: () => crypto.randomUUID(),
  now: Date.now,
});
