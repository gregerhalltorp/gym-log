// Program → Programs → Ask for a change: say what should be different, see what would be
// changed and why, and say yes or no. The program remembers how it was (use.ts), and can go
// back to that on the Programs screen.

import { getPrograms, PROGRAMS } from '@features/programs';
import './suggest.css';
import type { Slice } from '@shared/context';
import { describeChanges } from '@trana/core/programs';
import { createSignal, For, Match, onSettled, Show, Switch } from 'solid-js';
import type { SuggestedChange } from './asking';
import { Consent } from './Consent';
import { Kit, Pick } from './FormView';
import { formProblem, KIT, LEVELS, labelOf } from './form';
import type { Parts } from './parts';
import { changed, changeQuestion, stillFits } from './use';
import { Waiting } from './Waiting';

/** The router passes the URL's parts. */
export interface ChangeProps extends Record<string, unknown> {
  params?: { program?: string };
}

/** To tap instead of typing. */
const EXAMPLES = [
  'Make it shorter',
  'Easier on my lower back',
  'My knees hurt',
  'More for my chest',
  'I’m bored with it, vary it a little',
];
const MOST_WORDS = 1000;

export function createChange(parts: Parts): Slice<ChangeProps> {
  const { ctx, account, changing, form, consent } = parts;
  const [wish, setWishText] = createSignal(changing.form() ?? { program: '', wish: '' });
  const [wrong, setWrong] = createSignal('');
  const setWish = (program: string, text: string): void => {
    setWrong('');
    const next = { program, wish: text };
    setWishText(() => next);
    changing.keepForm(next);
  };

  function ChangeView(props: ChangeProps) {
    const id = () => props.params?.program ?? '';
    const program = () => ctx.data().programs[id()];
    const text = () => (wish().program === id() ? wish().wish : '');
    const [kit, setKit] = createSignal(false);
    /** It's being saved. */
    const [making, setMaking] = createSignal(false);
    onSettled(() => {
      parts.shown.change = true;
      // A suggestion for another program that was never answered: this is a new question.
      const s = changing.suggestion();
      if (s && s.request.request.program !== id()) changing.discard();
      return () => {
        parts.shown.change = false;
        consent.no();
      };
    });

    function submit(): void {
      const was = program();
      const problem = !text().trim() ? 'Say what you want to change.' : formProblem(form());
      setWrong(problem);
      if (problem || !was) return;
      const { kit: k, equipment, level } = form();
      const suits = {
        equipment: k === 'gym' ? ('gym' as const) : k === 'none' ? [] : [...equipment],
        level,
      };
      parts.go(
        `#/program/change/${encodeURIComponent(id())}`,
        () => void changing.ask(changeQuestion(was, text(), suits)),
      );
    }
    async function make(s: SuggestedChange): Promise<void> {
      if (making()) return;
      setMaking(true);
      const program = s.request.request.program;
      const { latest } = parts;
      // Which version it is now; that it still fits has been checked.
      const now = await latest.ask(PROGRAMS, getPrograms);
      const version =
        now.is === 'there' ? now.data.programs.find((p) => p.id === program)?.version : undefined;
      const a =
        now.is === 'there' && version && stillFits(ctx.data(), s)
          ? await latest.change((api) =>
              api.PUT('/v1/programs/{program}', {
                params: { path: { program } },
                body: changed(s, version),
              }),
            )
          : now;
      setMaking(false);
      // If it no longer fits, the screen says so.
      if (a.is !== 'there' || a === now) {
        const why = parts.notUsed(a);
        if (why) ctx.toast(why);
        return;
      }
      changing.discard();
      setWish('', '');
      ctx.toast(`“${s.answer.after.name}” is changed. You can go back to how it was here.`, 8000);
      ctx.navigate('programs');
    }
    const done = (): void => {
      changing.discard();
      setWish('', '');
      ctx.navigate('programs');
    };

    return (
      <Switch
        fallback={
          <Show when={program()} fallback={<p class="empty">This program is gone.</p>}>
            {(p) => (
              <div class="ask" id="cform">
                <div>
                  <h2>Change {p().name}</h2>
                  <p class="mute">
                    You’ll see what would change first. Nothing changes until you say so.
                  </p>
                </div>
                <div class="q">
                  <h3>What should be different?</h3>
                  <textarea
                    id="cwish"
                    rows={3}
                    maxlength={MOST_WORDS}
                    aria-label="What should be different?"
                    value={text()}
                    onInput={(e) => setWish(id(), e.currentTarget.value)}
                  />
                  <div class="pick" id="cexamples">
                    <For each={EXAMPLES}>
                      {(x) => <button onClick={() => setWish(id(), x)}>{x}</button>}
                    </For>
                  </div>
                  <p class="mute">
                    Does something hurt every time?{' '}
                    <button class="inl" onClick={() => ctx.navigate('limits')}>
                      Add it under Limits
                    </button>
                    , and it counts from then on.
                  </p>
                </div>
                <div class="panel more">
                  <button
                    id="ckit"
                    aria-expanded={kit() ? 'true' : 'false'}
                    onClick={() => setKit((k) => !k)}
                  >
                    What you have to train with <i>{kit() ? '−' : '+'}</i>
                  </button>
                  <Show
                    when={kit()}
                    fallback={
                      <p class="mute">
                        {labelOf(KIT, form().kit)}. Experience:{' '}
                        {labelOf(LEVELS, form().level).toLowerCase()}.
                      </p>
                    }
                  >
                    <div class="q">
                      <h3>Equipment</h3>
                      <Kit
                        form={form()}
                        onChange={(part) => {
                          setWrong('');
                          parts.change(part);
                        }}
                      />
                    </div>
                    <div class="q">
                      <h3>Your experience</h3>
                      <Pick
                        id="slevel"
                        label="Your experience of strength training"
                        choices={LEVELS}
                        value={form().level}
                        onPick={(level) => parts.change({ level })}
                      />
                    </div>
                  </Show>
                </div>
                <div class="q">
                  <Show when={wrong() || changing.problem() || account.problem()}>
                    {(t) => (
                      <p class="warn" id="sproblem" role="alert">
                        {t()}
                      </p>
                    )}
                  </Show>
                  <button
                    class="btn pri big"
                    id="csubmit"
                    disabled={account.busy()}
                    onClick={submit}
                  >
                    {account.busy()
                      ? 'Logging in…'
                      : account.email()
                        ? 'Suggest a change'
                        : 'Log in with Google to go on'}
                  </button>
                  <button class="btn" id="cnever" onClick={done}>
                    Never mind
                  </button>
                </div>
              </div>
            )}
          </Show>
        }
      >
        <Match when={changing.waiting()}>
          {(w) => (
            <Waiting
              quick
              title="Looking at your program"
              about={`“${w().request.request.wish}”`}
              usually="10 seconds"
              onCancel={() => changing.cancel()}
            />
          )}
        </Match>
        <Match when={changing.suggestion()}>
          {(s) => {
            const after = () => s().answer.after;
            const was = () => s().request.was ?? after();
            const answer = () => s().answer.answer;
            const list = () => describeChanges(ctx.data(), was(), after(), answer());
            const fits = () => stillFits(ctx.data(), s());
            return (
              <div class="ask" id="csuggestion">
                <div>
                  <h2>{list().length ? `A change to ${was().name}` : 'No change this time'}</h2>
                  <p class="mute">You asked for: “{s().request.request.wish}”</p>
                  <p id="csummary">{answer().summary}</p>
                </div>
                <Show when={list().length}>
                  <div class="panel changes" id="clist">
                    <ul>
                      <For each={list()}>
                        {(c) => (
                          <li>
                            <b>{c.text}</b>
                            <Show when={c.why}>
                              <small>{c.why}</small>
                            </Show>
                          </li>
                        )}
                      </For>
                    </ul>
                    <p class="mute">
                      <Show when={s().answer.minutes}>
                        {(m) => (
                          <>
                            About {m().after} min with warm-up
                            {m().after === m().before ? ', as before' : `, ${m().before} before`}.{' '}
                          </>
                        )}
                      </Show>
                      Everything else stays the same.
                    </p>
                  </div>
                </Show>
                <Show when={answer().missing.length}>
                  <div class="panel" id="smissing">
                    <b>Couldn’t do everything</b>
                    <ul>
                      <For each={answer().missing}>{(m) => <li>{m}</li>}</For>
                    </ul>
                  </div>
                </Show>
                <div class="q">
                  <Show when={list().length}>
                    <Show
                      when={fits()}
                      fallback={
                        <p class="warn" id="cstale">
                          The program has been changed since you asked, so this no longer fits. Ask
                          again.
                        </p>
                      }
                    >
                      <button
                        class="btn pri big"
                        id="cmake"
                        disabled={making()}
                        onClick={() => void make(s())}
                      >
                        Make the change
                      </button>
                      <p class="mute">
                        You can go back to how it was afterwards, also after trying it.
                      </p>
                    </Show>
                  </Show>
                  <div class="two">
                    <button
                      class="btn"
                      id="cother"
                      onClick={() => {
                        changing.discard();
                        window.scrollTo(0, 0);
                      }}
                    >
                      Ask for something else
                    </button>
                    <button class="btn" id="cnever" onClick={done}>
                      Never mind
                    </button>
                  </div>
                </div>
              </div>
            );
          }}
        </Match>
        <Match when={consent.shown()}>
          <Consent parts={parts} />
        </Match>
      </Switch>
    );
  }

  return { View: ChangeView };
}
