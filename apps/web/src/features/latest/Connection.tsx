// The sign in the header: turning while something is being fetched, and a crossed-out cloud when
// there's no connection. Tapping it says what that means. It has its place even when it's empty,
// so nothing moves when it appears.

import './latest.css';
import { account as theAccount } from '@features/account';
import { saveNow, status as theStatus } from '@features/saving';
import type { AppContext } from '@shared/context';
import { createSignal, Match, Show, Switch } from 'solid-js';
import { asking as theAsking } from './use-latest';

type State = 'offline' | 'login' | 'notice' | 'asking' | 'fine';
const LABEL: Partial<Record<State, string>> = {
  offline: 'No connection. What does that mean?',
  login: 'You’ve been logged out. What does that mean?',
  notice: 'What happens to your information has changed. Read more',
};

export function Connection(props: {
  ctx: AppContext;
  /** Others, for tests. */
  status?: typeof theStatus;
  asking?: () => number;
  retry?: () => Promise<void>;
  logIn?: () => void;
}) {
  const status = () => (props.status ?? theStatus)();
  const asking = () => (props.asking ?? theAsking)();
  const state = (): State => {
    const s = status();
    if ((s.is === 'on' || s.is === 'off') && s.offline) return 'offline';
    if (s.is === 'off' && s.was) return 'login';
    if (s.is === 'ask' && s.again) return 'notice';
    return asking() ? 'asking' : 'fine';
  };
  const waiting = () => {
    const s = status();
    return s.is === 'on' ? s.waiting - s.refused : 0;
  };
  const [open, setOpen] = createSignal(false);
  const [trying, setTrying] = createSignal(false);
  const close = () => setOpen(false);
  async function retry(): Promise<void> {
    setTrying(true);
    await (props.retry ?? saveNow)();
    setTrying(false);
  }
  function logIn(): void {
    props.ctx.flush();
    (props.logIn ?? (() => theAccount.logIn('#/train')))();
  }

  return (
    <div class="conn">
      <Show when={state() === 'asking'}>
        <span class="turn" id="asking" role="status" aria-label="Fetching the latest" />
      </Show>
      <Show when={LABEL[state()]}>
        {(label) => (
          <button id="conn" aria-label={label()} onClick={() => setOpen(true)}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                d={
                  state() === 'offline'
                    ? 'M7 18.5 A4.5 4.5 0 0 1 6.6 9.6 A6 6 0 0 1 17.9 9.9 A4.3 4.3 0 0 1 17.5 18.5 Z M4 4 L20 21'
                    : 'M12 3.5 A8.5 8.5 0 1 0 12 20.5 A8.5 8.5 0 1 0 12 3.5 M12 7.5 L12 13 M12 16.4 L12 16.5'
                }
              />
            </svg>
          </button>
        )}
      </Show>
      <Show when={open() && LABEL[state()]}>
        <dialog
          class="panel say"
          id="connsay"
          aria-labelledby="connhead"
          onClose={close}
          ref={(el) => queueMicrotask(() => el.isConnected && el.showModal())}
        >
          <Switch>
            <Match when={state() === 'offline'}>
              <h2 id="connhead">No connection</h2>
              <p>
                Log your workout as usual. It’s saved on this phone, and sent when the connection is
                back. <b>Nothing is lost.</b>
              </p>
              <Show when={waiting()}>
                {(n) => (
                  <p id="connwait">
                    {n() === 1 ? 'One change is' : `${n()} changes are`} waiting to be sent.
                  </p>
                )}
              </Show>
              <p class="mute">
                Until then, History and the graphs show what you saw last time, and asking Claude
                has to wait.
              </p>
            </Match>
            <Match when={state() === 'login'}>
              <h2 id="connhead">You’ve been logged out</h2>
              <p>
                You can go on logging. It’s saved on this phone, and sent when you’ve logged in
                again. <b>Nothing is lost.</b>
              </p>
            </Match>
            <Match when={state() === 'notice'}>
              <h2 id="connhead">What happens to your information has changed</h2>
              <p>
                Read it and say yes on the App page. Until then, what you log is saved on this phone
                only.
              </p>
            </Match>
          </Switch>
          <div class="acts">
            <Show when={state() === 'offline'}>
              <button class="btn pri" id="conntry" disabled={trying()} onClick={() => void retry()}>
                {trying() ? 'Trying…' : 'Try again'}
              </button>
            </Show>
            <Show when={state() === 'login'}>
              <button class="btn pri" id="connlogin" onClick={logIn}>
                Log in
              </button>
            </Show>
            <Show when={state() === 'notice'}>
              <button
                class="btn pri"
                onClick={() => {
                  close();
                  props.ctx.navigate('app');
                }}
              >
                Read it
              </button>
            </Show>
            <button class="btn" id="connok" onClick={close}>
              {state() === 'offline' ? 'OK' : 'Later'}
            </button>
          </div>
        </dialog>
      </Show>
    </div>
  );
}
