// What the two screens share: who's logged in, the questions being asked, what's filled in,
// and the way there: log in, say yes to the privacy notice, then ask.

import { type Account, account as theAccount } from '@features/account';
import type { AppContext, View, ViewParams } from '@shared/context';
import { hideToast } from '@shared/toast';
import { PRIVACY, personOf } from '@trana/core/programs';
import { createSignal } from 'solid-js';
import {
  type AskingDeps,
  askForChange,
  askForPrograms,
  type ChangeAsking,
  type ProgramAsking,
} from './asking';
import { type Form, START } from './form';

/** Others than the real ones, for tests. */
export interface Replace {
  account?: Account;
  asking?: ProgramAsking;
  changing?: ChangeAsking;
}

/** Is a screen being looked at? If not, an answer is announced in a notice. */
export interface Shown {
  suggest: boolean;
  change: boolean;
}

export function createParts(ctx: AppContext, replace: Replace = {}) {
  const account = replace.account ?? theAccount;
  const shown: Shown = { suggest: false, change: false };
  const deps: Omit<AskingDeps<never>, 'onAnswer'> = {
    storage: {
      getItem: (k) => localStorage.getItem(k),
      setItem: (k, v) => localStorage.setItem(k, v),
    },
    send: account.send,
    person: () => personOf(ctx.data()),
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
      onAnswer: () => announce(shown.suggest, 'Your suggestion is ready.', 'suggest'),
    });
  const changing: ChangeAsking =
    replace.changing ??
    askForChange({
      ...deps,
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
  return {
    ctx,
    account,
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
