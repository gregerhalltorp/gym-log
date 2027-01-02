// History screen: past sessions, newest first, filtered by program. They come from the server,
// some at a time; until they do, what was there last time is shown. Open shows the session in
// Train; Delete asks once more. The words on a card are in list.ts.

import './history.css';
import { type Latest, theLatest, useLatest } from '@features/latest';
import type { AppContext, Slice } from '@shared/context';
import type { History } from '@trana/api';
import { createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import { card, type PastSession } from './list';

/** 'all', or a program id. */
type Filter = string;
const keyFor = (f: Filter) => `history ${f}`;

/** `latest`: another, for tests. */
export function create(ctx: AppContext, latest: Latest = theLatest): Slice {
  const [filter, setFilter] = createSignal<Filter>('all');
  /** The session whose Delete was pressed once and now asks "Delete for good?". */
  const [armed, setArmed] = createSignal<string | null>(null);

  /** Deleted here: not shown again while the server gets to know. */
  const [gone, setGone] = createSignal<readonly string[]>([]);

  function remove(id: string): void {
    setArmed(null);
    setGone((g) => [...g, id]);
    ctx.update((d) => {
      delete d.sessions[id];
    });
  }

  function SessionCard(props: { session: PastSession }) {
    const words = () => card(props.session);
    return (
      <article class="ses" data-id={props.session.id}>
        <div class="sh">
          <h3>{words().title}</h3>
          <span>{words().programName}</span>
        </div>
        <table class="rows">
          <tbody>
            <For each={words().rows}>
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
                program: props.session.program,
                date: props.session.date,
                n: props.session.n,
              })
            }
          >
            Open
          </button>
          <Show
            when={armed() === props.session.id}
            fallback={
              <button class="btn" data-a="del" onClick={() => setArmed(props.session.id)}>
                Delete
              </button>
            }
          >
            <button class="btn danger" data-a="del2" onClick={() => remove(props.session.id)}>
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
    const query = () => (filter() === 'all' ? {} : { program: filter() });
    const shown = useLatest<History>(
      () => keyFor(filter()),
      (api, headers) => api.GET('/v1/history', { params: { query: query() }, headers }),
      { source: latest },
    );
    /** Older ones, fetched with the button, and which list they go on from. */
    const [older, setOlder] = createSignal<{
      after: History | null;
      sessions: PastSession[];
      more: boolean;
    }>({ after: null, sessions: [], more: false });
    const [fetching, setFetching] = createSignal(false);
    const [failed, setFailed] = createSignal(false);
    const added = () => (older().after === shown().data ? older() : null);

    const list = createMemo(() =>
      [...(shown().data?.sessions ?? []), ...(added()?.sessions ?? [])].filter(
        (s) => !gone().includes(s.id),
      ),
    );
    const more = () => added()?.more ?? shown().data?.more ?? false;
    async function fetchOlder(): Promise<void> {
      const after = shown().data;
      const before = [...(after?.sessions ?? []), ...(added()?.sessions ?? [])].at(-1)?.id;
      if (!after || !before) return;
      setFetching(true);
      setFailed(false);
      const was = added()?.sessions ?? [];
      const next = await latest.once<History>((api) =>
        api.GET('/v1/history', { params: { query: { ...query(), before } } }),
      );
      setFetching(false);
      if (next) setOlder({ after, sessions: [...was, ...next.sessions], more: next.more });
      else setFailed(true);
    }
    /** From the list on screen, or the whole one while another is on its way. */
    const programs = () => (shown().data ?? latest.seen<History>(keyFor('all')))?.programs ?? [];

    return (
      <>
        <div class="filt" id="hfilt">
          <For each={[{ id: 'all', name: 'All' }, ...programs()]} keyed={(o) => o.id}>
            {(o) => (
              <button
                data-f={o().id}
                aria-pressed={o().id === filter() ? 'true' : 'false'}
                onClick={() => setFilter(o().id)}
              >
                {o().name}
              </button>
            )}
          </For>
        </div>
        <div id="hlist">
          <For
            each={list()}
            keyed={(s) => s.id}
            fallback={
              <p class="empty">
                <Switch fallback="Couldn’t fetch your workouts. Try again in a while.">
                  <Match when={shown().data}>No sessions logged yet.</Match>
                  <Match when={shown().loading}>Fetching your workouts…</Match>
                  <Match when={shown().why === 'offline'}>
                    No connection. Your workouts show here when there is one.
                  </Match>
                  <Match when={shown().why === 'login'}>Log in again to see your workouts.</Match>
                </Switch>
              </p>
            }
          >
            {(s) => <SessionCard session={s()} />}
          </For>
          <Show when={more()}>
            <div class="acts">
              <button
                class="btn"
                id="hmore"
                disabled={fetching()}
                onClick={() => void fetchOlder()}
              >
                {fetching() ? 'Fetching…' : 'Show older'}
              </button>
              <Show when={failed()}>
                <span class="stat" role="status">
                  Couldn’t fetch them. Is there a connection?
                </span>
              </Show>
            </div>
          </Show>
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
