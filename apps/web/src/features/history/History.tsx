// History screen: past sessions, newest first, filtered by program. Edit opens the session
// in Train; Delete asks once more. What each card shows is worked out in list.ts.

import './history.css';
import type { AppContext, Slice } from '@shared/context';
import type { Data } from '@trana/core/types';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { type Card, cards, type Filter, filterOptions } from './list';

export function create(ctx: AppContext): Slice {
  const data = (): Data => ctx.data();
  const [filter, setFilter] = createSignal<Filter>('all');
  /** The session whose Delete was pressed once and now asks "Delete for good?". */
  const [armed, setArmed] = createSignal<string | null>(null);

  function remove(id: string): void {
    setArmed(null);
    ctx.update((d) => {
      delete d.sessions[id];
    });
  }

  function SessionCard(props: { card: Card }) {
    return (
      <article class="ses" data-id={props.card.id}>
        <div class="sh">
          <h3>{props.card.title}</h3>
          <span>{props.card.programName}</span>
        </div>
        <table class="rows">
          <tbody>
            <For each={props.card.rows}>
              {(row) => (
                <tr>
                  <td>
                    {row.name}
                    <Show when={row.note}>
                      <small>{row.note}</small>
                    </Show>
                  </td>
                  <td>{row.result}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <div class="acts">
          <button
            class="btn"
            data-a="open"
            onClick={() =>
              ctx.navigate('train', {
                program: props.card.program,
                date: props.card.date,
                n: props.card.n,
              })
            }
          >
            Edit
          </button>
          <Show
            when={armed() === props.card.id}
            fallback={
              <button class="btn" data-a="del" onClick={() => setArmed(props.card.id)}>
                Delete
              </button>
            }
          >
            <button class="btn pri" data-a="del2" onClick={() => remove(props.card.id)}>
              Delete for good
            </button>
            <button class="btn" data-a="cancel" onClick={() => setArmed(null)}>
              Keep
            </button>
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
            {(o) => (
              <button
                data-f={o.id}
                aria-pressed={o.id === filter() ? 'true' : 'false'}
                onClick={() => setFilter(o.id)}
              >
                {o.label}
              </button>
            )}
          </For>
        </div>
        <div id="hlist">
          {/* Keyed by session id, so a card is only rebuilt when its session is new. */}
          <For
            each={list()}
            keyed={(c) => c.id}
            fallback={<p class="empty">No sessions logged yet.</p>}
          >
            {(card) => <SessionCard card={card()} />}
          </For>
        </div>
      </>
    );
  }

  return {
    View: HistoryView,
    reset() {
      setArmed(null);
    },
  };
}
