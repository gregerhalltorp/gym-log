// The account part of the App page: log in and out, whether the log is saved, what happens to
// your information, and deleting it all.

import './saving.css';
import { type Account, PrivacyNotice, account as theAccount } from '@features/account';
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
  const [notice, setNotice] = createSignal(false);
  /** A question to answer first: how much would be lost by logging out, or whether to delete. */
  const [sure, setSure] = createSignal<
    { about: 'out'; unsent: number } | { about: 'delete' } | null
  >(null);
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
    const unsent = (await saving()?.unsent()) ?? 0;
    setWorking('');
    if (unsent) setSure({ about: 'out', unsent });
    else leave();
  }
  async function remove(): Promise<void> {
    setSure(null);
    setProblem('');
    setWorking('Deleting…');
    const done = await saving()?.deleteAccount();
    setWorking('');
    if (done) account.logOut();
    else setProblem('Not everything could be deleted. Check your connection and try again.');
  }

  const LogOut = () => (
    <button class="btn" id="alogout" disabled={!!working()} onClick={() => void logOut()}>
      Log out
    </button>
  );
  const Yes = (p: { children: string }) => (
    <div class="acts">
      <button class="btn pri" id="ayes" onClick={() => void saving()?.yes()}>
        {p.children}
      </button>
      <LogOut />
    </div>
  );

  return (
    <div class="panel" id="account">
      <h2>Account</h2>
      <Show
        when={account.email()}
        fallback={
          <>
            <p>
              With an account your log is the same on every phone, and isn’t lost with one. You can
              also get help with making programs.
            </p>
            <div class="acts">
              <button
                class="btn pri"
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
          </>
        }
      >
        <p id="awho">
          Logged in as <b>{account.email()}</b>.
        </p>
        <Switch
          fallback={
            <>
              <p class="mute" id="asaved">
                {as('off')?.offline ? 'Can’t reach your account right now.' : 'Looking it up…'}
              </p>
              <div class="acts">
                <LogOut />
              </div>
            </>
          }
        >
          <Match when={as('uninvited')}>
            <p class="mute" id="asaved">
              This account isn’t invited yet, so your log stays on this phone only.
            </p>
            <div class="acts">
              <LogOut />
            </div>
          </Match>
          <Match when={as('ask')}>
            {(s) => (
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
            )}
          </Match>
          <Match when={as('other')}>
            {(s) => (
              <>
                <p id="asaved">
                  The log on this phone belongs to <b>{s().email}</b>. Log out and in again as them,
                  or take it off this phone to use your own.
                </p>
                <div class="acts">
                  <button class="btn" onClick={() => account.logOut()}>
                    Log out
                  </button>
                  <button
                    class="btn"
                    id="aclear"
                    onClick={() => {
                      saving()?.clear();
                      (props.restart ?? (() => location.reload()))();
                    }}
                  >
                    Take it off
                  </button>
                </div>
              </>
            )}
          </Match>
          <Match when={as('on')}>
            {(s) => (
              <>
                <p id="asaved" role="status">
                  {savedText(s())}
                </p>
                <Show when={s().refused}>
                  <p class="mute" id="arefused">
                    {s().refused === 1 ? 'One thing' : `${s().refused} things`} can’t be saved with
                    your account, and {s().refused === 1 ? 'is' : 'are'} on this phone only. A name
                    or a note may be too long.
                  </p>
                </Show>
                <Show
                  when={sure()}
                  fallback={
                    <>
                      <p class="mute">
                        Logging out takes your log off this phone. It comes back when you log in.
                      </p>
                      <div class="acts">
                        <LogOut />
                      </div>
                    </>
                  }
                >
                  {(q) => {
                    const lost = () => {
                      const about = q();
                      return about.about === 'out' ? about.unsent : 0;
                    };
                    return (
                      <div class="sure" id="asure">
                        <p>
                          {lost()
                            ? `${lost() === 1 ? 'One change hasn’t' : `${lost()} changes haven’t`} been sent, and will be lost if you log out now.`
                            : 'Everything saved with your account is deleted, and so is your login. The log on this phone stays here. Other phones are logged out, and keep what’s on them.'}
                        </p>
                        <div class="acts">
                          <button
                            class="btn danger"
                            id="asureyes"
                            onClick={() => (lost() ? leave() : void remove())}
                          >
                            {lost() ? 'Log out anyway' : 'Delete my account'}
                          </button>
                          <button class="btn" id="asureno" onClick={() => setSure(null)}>
                            {lost() ? 'Stay logged in' : 'Keep it'}
                          </button>
                        </div>
                      </div>
                    );
                  }}
                </Show>
              </>
            )}
          </Match>
        </Switch>
      </Show>
      <span class="stat" id="astat" role="status">
        {working() || problem() || account.problem()}
      </span>
      <Show when={!(as('ask') && !as('ask')?.theirs)}>
        <button
          class="linkbtn"
          id="anotice"
          aria-expanded={notice() ? 'true' : 'false'}
          onClick={() => setNotice((n) => !n)}
        >
          What happens to my information?
        </button>
        <Show when={notice()}>
          <PrivacyNotice />
        </Show>
      </Show>
      <Show when={account.email() && as('on') && !sure()}>
        <button class="linkbtn" id="adelete" onClick={() => setSure({ about: 'delete' })}>
          Delete my account
        </button>
      </Show>
    </div>
  );
}
