// Program → Get a suggestion: the form, the privacy question, waiting, and the suggestion.
// Which one shows follows from the state in asking.ts. Rules in form.ts, asking.ts and use.ts.

import './suggest.css';
import { createSignal, Match, onSettled, Show, Switch } from 'solid-js';
import { hideToast } from '@shared/toast';
import type { AppContext, Slice } from '@shared/context';
import { PRIVACY, personOf } from '@features/generate';
import { account as theAccount, PrivacyNotice, type Account } from '@features/account';
import { createAsking, type Asking } from './asking';
import { formProblem, inShort, START, toRequest, type Form } from './form';
import { FormView } from './FormView';
import { SuggestionView } from './SuggestionView';
import { useSuggestion } from './use';

/** `parts`: others than the real ones, for tests. */
export function create(ctx: AppContext, parts: { account?: Account; asking?: Asking } = {}): Slice {
  const account = parts.account ?? theAccount;
  let shown = false;
  const asking = parts.asking ?? createAsking({
    storage: { getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
    send: account.send, person: () => personOf(ctx.data()), now: Date.now, newId: () => crypto.randomUUID(), wait: ms => new Promise(r => setTimeout(r, ms)),
    onAnswer: () => {
      if (shown) window.scrollTo(0, 0);
      else ctx.toast(<><span>Your suggestion is ready.</span><button class="x look" onClick={() => { hideToast(); ctx.navigate('suggest'); }}>Look</button></>);
    },
  });
  void asking.resume();

  const [form, setForm] = createSignal<Form>({ ...START, ...asking.form() });
  /** The privacy question is on screen. */
  const [consent, setConsent] = createSignal(false);
  const [wrong, setWrong] = createSignal('');
  const change = (part: Partial<Form>): void => { setWrong(''); const next = { ...form(), ...part }; setForm(() => next); asking.keepForm(next); };
  const accepted = () => ctx.data().settings.privacy?.version === PRIVACY;

  function submit(): void {
    const problem = formProblem(form());
    setWrong(problem);
    if (problem) return;
    if (!account.email()) { ctx.flush(); account.logIn('#/program/suggest'); return; }
    if (!accepted()) { setConsent(true); window.scrollTo(0, 0); return; }
    window.scrollTo(0, 0);
    void asking.ask(toRequest(form()));
  }
  function accept(): void {
    ctx.update(d => { d.settings.privacy = { version: PRIVACY, at: Date.now() }; });
    setConsent(false);
    void asking.ask(toRequest(form()));
  }
  function use(keepOld: boolean): void {
    const s = asking.suggestion();
    if (!s) return;
    if (!ctx.update(d => { useSuggestion(d, s.answer, keepOld); })) { ctx.toast('Couldn’t save on this device.'); return; }
    asking.discard();
    ctx.toast(s.answer.programs.length === 1 ? 'Your new program is ready.' : 'Your new programs are ready.', 5000);
    ctx.navigate('train');
  }

  function SuggestView() {
    onSettled(() => { shown = true; return () => { shown = false; setConsent(false); }; });
    return (
      <Switch fallback={
        <FormView form={form()} onChange={change} onSubmit={submit} loggedIn={!!account.email()} busy={account.busy()} limits={ctx.data().limits?.length ?? 0}
          onLimits={() => ctx.navigate('limits')} problem={wrong() || asking.problem() || account.problem()} />
      }>
        <Match when={asking.waiting()}>
          {request => (
            <div class="waiting" id="swaiting" role="status">
              <h2>Putting your week together</h2>
              <div class="bar"><i /></div>
              <p>{inShort(request())}</p>
              <p class="mute">Usually takes about 20 seconds. You can leave this screen or lock the phone: the suggestion is here when you come back.</p>
              <button class="btn" id="scancel" onClick={() => asking.cancel()}>Cancel</button>
            </div>
          )}
        </Match>
        <Match when={asking.suggestion()}>
          {s => (
            <SuggestionView data={ctx.data()} suggestion={s()} problem={asking.problem()} onUse={use} onAgain={comment => { window.scrollTo(0, 0); void asking.askAgain(comment); }}
              onDiscard={() => { asking.discard(); window.scrollTo(0, 0); }} />
          )}
        </Match>
        <Match when={consent()}>
          <div class="consent" id="sconsent">
            <h2>Before anything is sent</h2>
            <div class="panel"><PrivacyNotice /></div>
            <p class="mute">You’re asked once. You can change your mind at any time, under Account on the App page.</p>
            <Show when={ctx.data().settings.privacy}><p class="mute">This has changed since you last said yes.</p></Show>
            <button class="btn pri big" id="syes" onClick={accept}>OK, send it</button>
            <button class="btn" id="sno" onClick={() => setConsent(false)}>Not now</button>
          </div>
        </Match>
      </Switch>
    );
  }

  return { View: SuggestView };
}
