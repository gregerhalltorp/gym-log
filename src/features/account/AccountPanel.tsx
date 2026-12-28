// The account part of the App page: log in, log out, and what happens to your information.

import './account.css';
import { createSignal, onSettled, Show } from 'solid-js';
import { account as theAccount, type Account } from './account';
import { PrivacyNotice } from './PrivacyNotice';

/** `flush`: save what's being typed before leaving for Google. `account`: another one, for tests. */
export function AccountPanel(props: { flush: () => void; account?: Account }) {
  const account = props.account ?? theAccount;
  const [notice, setNotice] = createSignal(false);
  onSettled(() => { if (account.email() && account.invited() === 'unknown') void account.checkInvited(); });
  return (
    <div class="panel" id="account">
      <h2>Account</h2>
      <Show when={account.email()} fallback={
        <>
          <p>You only need an account to get help with making programs, which is on its way. Everything else works without one.</p>
          <div class="acts">
            <button class="btn pri" id="alogin" disabled={account.busy()} onClick={() => { props.flush(); account.logIn(); }}>{account.busy() ? 'Logging in…' : 'Log in with Google'}</button>
          </div>
        </>
      }>
        <p id="awho">Logged in as <b>{account.email()}</b>.</p>
        <Show when={account.invited() !== 'unknown'}>
          <p class="mute" id="ainvited">{account.invited() === 'yes' ? 'You’re invited to try making programs when it’s ready.' : 'This account isn’t invited to make programs yet.'}</p>
        </Show>
        <div class="acts"><button class="btn" id="alogout" onClick={() => account.logOut()}>Log out</button></div>
      </Show>
      <span class="stat" id="astat" role="status">{account.problem()}</span>
      <button class="linkbtn" id="anotice" aria-expanded={notice() ? 'true' : 'false'} onClick={() => setNotice(n => !n)}>What happens to my information?</button>
      <Show when={notice()}><PrivacyNotice /></Show>
    </div>
  );
}
