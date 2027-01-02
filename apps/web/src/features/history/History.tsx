// History screen: past sessions, newest first, filtered by program. They come from the server,
// some at a time; until they do, what was there last time is shown. A line per session, by month;
// tap one to see what was done. Open shows it in Train; Delete asks once more. The words are in
// list.ts.

import './history.css';
import { type Latest, theLatest, useLatest } from '@features/latest';
import type { AppContext, Slice } from '@shared/context';
import type { History } from '@trana/api';
import { createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import { byMonth, type PastSession, words } from './list';

/** 'all', or a program id. */
type Filter = string;
const keyFor = (f: Filter) => `history ${f}`;

/** `latest`: another, for tests. */
export function create(ctx: AppContext, latest: Latest = theLatest): Slice {
  const [filter, setFilter] = createSignal<Filter>('all');
  /** The session that shows what was done. */
  const [opened, setOpened] = createSignal<string | null>(null);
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

  function SessionLine(props: { session: PastSession }) {
    const id = () => props.session.id;
    const open = () => opened() === id();
    const text = createMemo(() => words(props.session));
    return (
      <article class="ses" data-id={id()}>
        <h3>
          <button
            class="line"
            data-a="more"
            aria-expanded={open() ? 'true' : 'false'}
            onClick={() => {
              setOpened(open() ? null : id());
              setArmed(null);
            }}
          >
            <span>
              {text().program}
              <small>{text().day}</small>
            </span>
            <span class="sum">
              <For each={text().short}>{(part) => <small>{part}</small>}</For>
            </span>
          </button>
        </h3>
        <Show when={open()}>
          <dl>
            <For each={text().rows}>
              {(row) => (
                <div>
                  <dt>{row.name}</dt>
                  <dd>{row.result}</dd>
                  <Show when={row.note}>
                    <dd class="snote">{row.note}</dd>
                  </Show>
                </div>
              )}
            </For>
          </dl>
          <div class="sacts">
            <Show
              when={armed() === id()}
              fallback={
                <>
                  <button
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
                  <button class="warn" data-a="del" onClick={() => setArmed(id())}>
                    Delete
                  </button>
                </>
              }
            >
              <button class="warn" data-a="del2" onClick={() => remove(id())}>
                Delete for good
              </button>
              {/* Where Delete was, so tapping twice doesn't delete. */}
              <button data-a="cancel" onClick={() => setArmed(null)}>
                Keep
              </button>
            </Show>
          </div>
        </Show>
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
                onClick={() => {
                  setFilter(o().id);
                  setOpened(null);
                  setArmed(null);
                }}
              >
                {o().name}
              </button>
            )}
          </For>
        </div>
        <div id="hlist">
          <For
            each={byMonth(list())}
            keyed={(m) => m.name}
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
            {(month) => (
              <>
                <h2 class="inset">{month().name}</h2>
                <div class="list">
                  <For each={month().sessions} keyed={(s) => s.id}>
                    {(s) => <SessionLine session={s()} />}
                  </For>
                </div>
              </>
            )}
          </For>
          <Show when={more()}>
            <div class="older inset">
              <button
                class="btn wide"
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
    leave() {
      setOpened(null);
      setArmed(null);
    },
    reset() {
      setOpened(null);
      setArmed(null);
    },
  };
}
