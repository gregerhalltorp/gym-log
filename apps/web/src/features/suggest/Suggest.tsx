// Program → Get a suggestion: the form, the privacy question, waiting, and the suggestion.
// Which one shows follows from the state in asking.ts. Rules in form.ts, asking.ts and use.ts.

import './suggest.css';
import type { Slice } from '@shared/context';
import { createSignal, Match, onSettled, Switch } from 'solid-js';
import { again } from './asking';
import { Consent } from './Consent';
import { FormView } from './FormView';
import { type Form, formProblem, inShort, toRequest } from './form';
import type { Parts } from './parts';
import { SuggestionView } from './SuggestionView';
import { suggested } from './use';
import { Waiting } from './Waiting';

export function createSuggest(parts: Parts): Slice {
  const { ctx, account, asking, form, consent } = parts;
  const [wrong, setWrong] = createSignal('');
  /** They're being saved. */
  const [using, setUsing] = createSignal(false);
  const change = (part: Partial<Form>): void => {
    setWrong('');
    parts.change(part);
  };

  function submit(): void {
    const problem = formProblem(form());
    setWrong(problem);
    if (!problem) parts.go('#/program/suggest', () => void asking.ask(toRequest(form())));
  }
  async function use(keepOld: boolean): Promise<void> {
    const s = asking.suggestion();
    if (!s || using()) return;
    setUsing(true);
    const programs = suggested(ctx.data(), s.answer);
    const a = await parts.latest.change((api) =>
      api.POST('/v1/programs', { body: { programs, archiveOthers: !keepOld } }),
    );
    setUsing(false);
    if (a.is !== 'there') {
      ctx.toast(parts.notUsed(a));
      return;
    }
    asking.discard();
    ctx.toast(
      s.answer.programs.length === 1
        ? 'Your new program is ready.'
        : 'Your new programs are ready.',
      5000,
    );
    ctx.navigate('train');
  }

  function SuggestView() {
    onSettled(() => {
      parts.shown.suggest = true;
      return () => {
        parts.shown.suggest = false;
        consent.no();
      };
    });
    return (
      <Switch
        fallback={
          <FormView
            form={form()}
            onChange={change}
            onSubmit={submit}
            loggedIn={!!account.email()}
            busy={account.busy()}
            limits={ctx.data().limits?.length ?? 0}
            onLimits={() => ctx.navigate('limits')}
            problem={wrong() || asking.problem() || account.problem()}
          />
        }
      >
        <Match when={asking.waiting()}>
          {(w) => (
            <Waiting
              title="Putting your week together"
              about={inShort(w().request)}
              usually="20 seconds"
              onCancel={() => asking.cancel()}
            />
          )}
        </Match>
        <Match when={asking.suggestion()}>
          {(s) => (
            <SuggestionView
              data={ctx.data()}
              suggestion={s()}
              problem={asking.problem()}
              onUse={(keepOld) => void use(keepOld)}
              using={using()}
              onAgain={(comment) => {
                window.scrollTo(0, 0);
                void asking.ask(again(s(), comment));
              }}
              onDiscard={() => {
                asking.discard();
                window.scrollTo(0, 0);
              }}
            />
          )}
        </Match>
        <Match when={consent.shown()}>
          <Consent parts={parts} />
        </Match>
      </Switch>
    );
  }

  return { View: SuggestView };
}
