// What the two screens share: who's logged in, the questions being asked, what's filled in,
// and the way there: log in, say yes to the privacy notice, then ask.

import { type Account, account as theAccount } from '@features/account';
import { type Answer, type Latest, theLatest } from '@features/latest';
import { type Sent, sendAll } from '@features/saving';
import type { AppContext, View, ViewParams } from '@shared/context';
import { hideToast } from '@shared/toast';
import { PRIVACY } from '@trana/core/programs';
import { createSignal } from 'solid-js';
import {
  type AskingDeps,
  askForChange,
  askForPrograms,
  type ChangeAsking,
  OTHER,
  PROBLEMS,
  type ProgramAsking,
} from './asking';
import { type Form, START } from './form';

/** Others than the real ones, for tests. */
export interface Replace {
  account?: Account;
  asking?: ProgramAsking;
  changing?: ChangeAsking;
  sendAll?: () => Promise<Sent>;
  latest?: Latest;
}

const NOT_READY: Record<Exclude<Sent['is'], 'sent' | 'not-now'>, string> = {
  login: PROBLEMS.login ?? OTHER,
  uninvited: PROBLEMS['not-invited'] ?? OTHER,
  choose:
    'Claude works from what’s saved with your account, and this phone’s log isn’t there yet. Choose what to do with it on the App page (the gear), and ask again.',
  failed: OTHER,
};

/** Is a screen being looked at? If not, an answer is announced in a notice. */
export interface Shown {
  suggest: boolean;
  change: boolean;
}

export function createParts(ctx: AppContext, replace: Replace = {}) {
  const account = replace.account ?? theAccount;
  const shown: Shown = { suggest: false, change: false };
  /** Is everything with the account? `needed`: what has to be there, not refused: "program legs". */
  async function ready(needed?: string): Promise<boolean | string> {
    const s = await (replace.sendAll ?? sendAll)();
    if (s.is === 'not-now') return false;
    if (s.is !== 'sent') return NOT_READY[s.is];
    return needed && s.refused.includes(needed)
      ? 'This program can’t be saved with your account, so it can’t be changed this way. A name or a hint may be too long.'
      : true;
  }
  const deps: Omit<AskingDeps<never>, 'onAnswer' | 'ready'> = {
    storage: {
      getItem: (k) => localStorage.getItem(k),
      setItem: (k, v) => localStorage.setItem(k, v),
    },
    api: account.api,
    catalogue: () => ctx.data().catalogue ?? 0,
    now: Date.now,
    newId: () => crypto.randomUUID(),
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
  const announce = (here: boolean, message: string, view: View, params?: ViewParams): void => {
    if (here) window.scrollTo(0, 0);
    else
      ctx.toast(
        <>
          <span>{message}</span>
          <button
            class="x word"
            onClick={() => {
              hideToast();
              ctx.navigate(view, params);
            }}
          >
            Look
          </button>
        </>,
      );
  };
  const asking: ProgramAsking =
    replace.asking ??
    askForPrograms({
      ...deps,
      ready: () => ready(),
      onAnswer: () => announce(shown.suggest, 'Your suggestion is ready.', 'suggest'),
    });
  const changing: ChangeAsking =
    replace.changing ??
    askForChange({
      ...deps,
      ready: (q) => ready(`program ${q.request.program}`),
      onAnswer: (q) =>
        announce(shown.change, 'The change you asked for is ready.', 'change', {
          program: q.request.program,
        }),
    });
  void asking.resume();
  void changing.resume();

  /** Filled in for new programs; equipment and experience count for changes too. */
  const [form, setForm] = createSignal<Form>({ ...START, ...asking.form() });
  const change = (part: Partial<Form>): void => {
    const next = { ...form(), ...part };
    setForm(() => next);
    asking.keepForm(next);
  };

  /** What to do after a yes to the privacy notice; null when the question isn't on screen. */
  const [afterYes, setAfterYes] = createSignal<(() => void) | null>(null);
  /** Ask, or first log in or say yes. `back`: where to return after logging in. */
  function go(back: string, ask: () => void): void {
    if (!account.email()) {
      ctx.flush();
      account.logIn(back);
      return;
    }
    window.scrollTo(0, 0);
    if (ctx.data().settings.privacy?.version === PRIVACY) ask();
    else setAfterYes(() => ask);
  }
  function yes(): void {
    const ask = afterYes();
    ctx.update((d) => {
      d.settings.privacy = { version: PRIVACY, at: Date.now() };
    });
    setAfterYes(null);
    ask?.();
  }
  /** What to say when a suggestion couldn't be used; empty when it went well. */
  const notUsed = (a: Answer<unknown>): string =>
    a.is === 'there'
      ? ''
      : a.is === 'offline'
        ? 'No connection. Try again when there is one.'
        : 'Couldn’t save it. Try again in a while.';
  return {
    ctx,
    account,
    latest: replace.latest ?? theLatest,
    notUsed,
    shown,
    asking,
    changing,
    form,
    change,
    go,
    consent: {
      shown: () => !!afterYes(),
      yes,
      no: () => {
        setAfterYes(null);
      },
    },
  };
}
export type Parts = ReturnType<typeof createParts>;
