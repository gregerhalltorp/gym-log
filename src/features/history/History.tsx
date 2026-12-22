// History screen: past sessions, newest first, filtered by program. Edit opens the session
// in Train; Delete asks once more. What each card shows is worked out in list.ts.

import './history.css';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { render } from '@solidjs/web';
import { $ } from '@shared/dom';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import { cards, filterOptions, type Card, type Filter } from './list';

export function mount(ctx: AppContext): SliceView {
  /** Bumped when the data may have changed, so the lists are worked out again. */
  const [rev, setRev] = createSignal(0);
  const data = (): Data => { rev(); return ctx.data(); };
  const [filter, setFilter] = createSignal<Filter>('all');
  /** The session whose Delete was pressed once and now asks "Delete for good?". */
  const [armed, setArmed] = createSignal<string | null>(null);

  function remove(id: string): void {
    setArmed(null);
    delete ctx.data().sessions[id];
    ctx.save();
    setRev(r => r + 1);
  }

  function SessionCard(props: { card: Card }) {
    return (
      <article class="ses" data-id={props.card.id}>
        <div class="sh"><h3>{props.card.title}</h3><span>{props.card.programName}</span></div>
        <table class="rows">
          <tbody>
            <For each={props.card.rows}>
              {row => (
                <tr>
                  <td>{row.name}<Show when={row.note}><small>{row.note}</small></Show></td>
                  <td>{row.result}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <div class="acts">
          <button class="btn" data-a="open" onClick={() => ctx.navigate('train', { program: props.card.program, date: props.card.date })}>Edit</button>
          <Show
            when={armed() === props.card.id}
            fallback={<button class="btn" data-a="del" onClick={() => setArmed(props.card.id)}>Delete</button>}
          >
            <button class="btn pri" data-a="del2" onClick={() => remove(props.card.id)}>Delete for good</button>
            <button class="btn" data-a="cancel" onClick={() => setArmed(null)}>Keep</button>
          </Show>
        </div>
      </article>
    );
  }

  function HistoryView() {
    const options = createMemo(() => filterOptions(data()));
    const list = createMemo(() => cards(data(), filter()));
    return (
      <>
        <div class="filt" id="hfilt">
          <For each={options()}>
            {o => (
              <button data-f={o.id} aria-pressed={o.id === filter() ? 'true' : 'false'} onClick={() => setFilter(o.id)}>
                {o.label}
              </button>
            )}
          </For>
        </div>
        <div id="hlist">
          {/* Keyed by session id, so a card is only rebuilt when its session is new. */}
          <For each={list()} keyed={c => c.id} fallback={<p class="empty">No sessions logged yet.</p>}>
            {card => <SessionCard card={card()} />}
          </For>
        </div>
      </>
    );
  }

  render(() => <HistoryView />, $('history'));

  return {
    show() { setRev(r => r + 1); },
    reset() { setArmed(null); setRev(r => r + 1); },
  };
}
