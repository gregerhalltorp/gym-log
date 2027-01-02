// The account part of the App page: log in and out, whether the log is saved, what happens to
// your information, and deleting it all.

import './saving.css';
import { type Account, PrivacyNotice, account as theAccount } from '@features/account';
import { Fold } from '@shared/Fold';
import { createSignal, Match, Show, Switch } from 'solid-js';
import { saving as theSaving, status as theStatus } from './mount';
import { isNothing } from './records';
import type { Saving, Status } from './saving';
import { countText, savedText } from './text';

/** `flush`: save what's being typed before leaving for Google. The rest: others, for tests. */
export function AccountPanel(props: {
  flush: () => void;
  /** Where to go after logging in. */
  back?: string;
  account?: Account;
  saving?: Saving;
  status?: () => Status;
  restart?: () => void;
}) {
  const account = props.account ?? theAccount;
  const saving = () => props.saving ?? theSaving;
  const status = () => (props.status ?? theStatus)();
  /** The status, if it's of this kind. */
  const as = <K extends Status['is']>(is: K) => {
    const s = status();
    return s.is === is ? (s as Extract<Status, { is: K }>) : null;
  };
  /** The line that's open. */
  const [opened, setOpened] = createSignal<'notice' | 'out' | 'delete' | null>(null);
  const fold = (which: 'notice' | 'out' | 'delete') => ({
    open: opened() === which,
    onToggle: () => {
      setOpened((o) => (o === which ? null : which));
      setUnsent(0);
    },
  });
  /** How much would be lost by logging out now; asked about first. */
  const [unsent, setUnsent] = createSignal(0);
  const [working, setWorking] = createSignal('');
  const [problem, setProblem] = createSignal('');

  /** The log goes too, and everything the screens remember: start over. */
  function leave(): void {
    saving()?.clear();
    account.logOut();
    (props.restart ?? (() => location.reload()))();
  }
  async function logOut(): Promise<void> {
    if (status().is !== 'on') return account.logOut(); // the log was never saved: it stays
    props.flush();
    setWorking('Sending the last changes…');
    const left = (await saving()?.unsent()) ?? 0;
    setWorking('');
    if (left) setUnsent(left);
    else leave();
  }
  async function remove(): Promise<void> {
    setOpened(null);
    setProblem('');
    setWorking('Deleting…');
    const done = await saving()?.deleteAccount();
    setWorking('');
    if (done) account.logOut();
    else setProblem('Not everything could be deleted. Check your connection and try again.');
  }

  const LogOut = () => (
    <button class="btn wide" id="alogout" disabled={!!working()} onClick={() => void logOut()}>
      Log out
    </button>
  );
  const Yes = (p: { children: string }) => (
    <>
      <button class="btn wide pri" id="ayes" onClick={() => void saving()?.yes()}>
        {p.children}
      </button>
      <LogOut />
    </>
  );
  /** Logged in, with nothing to decide: everything else is a line to open. */
  const settled = () => account.email() && !as('ask') && !as('other');

  return (
    <div id="account">
      <div class="ghead inset">
        <h2>Account</h2>
        <Show when={account.email()}>{(email) => <p id="awho">{email()}</p>}</Show>
        <Show when={settled()}>
          <p class="mute" id="asaved" role="status">
            <Switch
              fallback={
                as('off')?.offline ? 'Can’t reach your account right now.' : 'Looking it up…'
              }
            >
              <Match when={as('uninvited')}>
                This account isn’t invited yet, so your log stays on this phone only.
              </Match>
              <Match when={as('on')}>{(s) => savedText(s())}</Match>
            </Switch>
          </p>
        </Show>
        <Show when={as('on')?.refused}>
          {(n) => (
            <p class="mute" id="arefused">
              {n() === 1 ? 'One thing' : `${n()} things`} can’t be saved with your account, and{' '}
              {n() === 1 ? 'is' : 'are'} on this phone only. A name or a note may be too long.
            </p>
          )}
        </Show>
        <p class="mute" id="astat" role="status">
          {working() || problem() || account.problem()}
        </p>
      </div>
      <div class="list">
        <Show when={!account.email()}>
          <div class="fold under">
            <p>
              With an account your log is the same on every phone, and isn’t lost with one. You can
              also get help with making programs.
            </p>
            <button
              class="btn wide pri"
              id="alogin"
              disabled={account.busy()}
              onClick={() => {
                props.flush();
                account.logIn(props.back);
              }}
            >
              {account.busy() ? 'Logging in…' : 'Log in with Google'}
            </button>
          </div>
        </Show>
        <Show when={account.email() ? as('ask') : null}>
          {(s) => (
            <div class="fold under">
              <Show
                when={s().theirs}
                fallback={
                  <>
                    <h3>Save your log with your account?</h3>
                    <p id="amine">
                      {isNothing(s().mine)
                        ? 'What you log from now on is then the same on every phone you log in on.'
                        : `You have ${countText(s().mine)} on this phone. Saved with your account, they’re the same on every phone you log in on.`}
                    </p>
                    <PrivacyNotice />
                    <Yes>Yes, save it</Yes>
                  </>
                }
              >
                {(theirs) => (
                  <>
                    <h3>Put two logs together?</h3>
                    <p id="amine">
                      Your account has {countText(theirs())}. This phone has {countText(s().mine)}.
                    </p>
                    <p>
                      All sessions are kept. Where both have the same program, exercise or limit,
                      the one in your account is used.
                    </p>
                    <Yes>Put them together</Yes>
                  </>
                )}
              </Show>
            </div>
          )}
        </Show>
        <Show when={account.email() ? as('other') : null}>
          {(s) => (
            <div class="fold under">
              <p id="asaved">
                The log on this phone belongs to <b>{s().email}</b>. Log out and in again as them,
                or take it off this phone to use your own.
              </p>
              <button class="btn wide" onClick={() => account.logOut()}>
                Log out
              </button>
              <button
                class="btn wide"
                id="aclear"
                onClick={() => {
                  saving()?.clear();
                  (props.restart ?? (() => location.reload()))();
                }}
              >
                Take it off
              </button>
            </div>
          )}
        </Show>
        {/* While it's asked about, it's there to read already. */}
        <Show when={!(as('ask') && !as('ask')?.theirs)}>
          <Fold id="anotice" label="What happens to my information?" {...fold('notice')}>
            <PrivacyNotice />
          </Fold>
        </Show>
        <Show when={settled()}>
          <Fold id="aout" label="Log out" {...fold('out')}>
            <Show
              when={unsent()}
              fallback={
                <>
                  <p>
                    {as('on')
                      ? 'Your log is taken off this phone. It comes back when you log in.'
                      : 'Your log stays on this phone.'}
                  </p>
                  <LogOut />
                </>
              }
            >
              <p id="asure">
                {unsent() === 1 ? 'One change hasn’t' : `${unsent()} changes haven’t`} been sent,
                and will be lost if you log out now.
              </p>
              <button class="btn wide danger" id="asureyes" onClick={leave}>
                Log out anyway
              </button>
              <button
                class="btn wide"
                id="asureno"
                onClick={() => {
                  setUnsent(0);
                  setOpened(null);
                }}
              >
                Stay logged in
              </button>
            </Show>
          </Fold>
        </Show>
        <Show when={account.email() && as('on')}>
          <Fold id="adelete" label="Delete my account" danger {...fold('delete')}>
            <p>
              Everything saved with your account is deleted, and so is your login. The log on this
              phone stays here. Other phones are logged out, and keep what’s on them.
            </p>
            <button class="btn wide danger" id="adeleteyes" onClick={() => void remove()}>
              Delete my account
            </button>
          </Fold>
        </Show>
      </div>
    </div>
  );
}
