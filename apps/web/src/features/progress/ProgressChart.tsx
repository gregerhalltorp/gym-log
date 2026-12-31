// The progress graph for one exercise: a point per session, joined by a line. Tapping (or
// pointing at) a session shows what was done; a table has the same numbers. The numbers
// and positions come from progress.ts.

import './progress.css';
import type { Progress } from '@trana/api';
import { dateLabel, fmtNum } from '@trana/core/format';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { layout, setsText, titleOf } from './progress';

/** The drawing's size, and the plot's edges within it. */
const W = 340;
const H = 190;
const LEFT = 40;
const RIGHT = 326;
const TOP = 14;
const BOTTOM = 160;

export function ProgressChart(props: { progress: Progress }) {
  const points = () => props.progress.points;
  const words = () => titleOf(props.progress);
  const [picked, setPicked] = createSignal<string | null>(null);
  /** The session shown under the graph: the one tapped, or the latest. */
  const shown = createMemo(
    () => points().find((p) => p.session === picked()) ?? points()[points().length - 1] ?? null,
  );
  const drawn = createMemo(() => {
    const l = layout(points());
    const y = (v: number) => BOTTOM - v * (BOTTOM - TOP);
    const at = l.at.map((p) => ({ x: LEFT + 6 + p.x * (RIGHT - LEFT - 12), y: y(p.y) }));
    return {
      at,
      line: at.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(''),
      ticks: l.ticks.map((value, i) => ({ value, y: y(i / (l.ticks.length - 1)) })),
      // Each session answers to taps halfway to its neighbours, over the graph's full height.
      areas: at.map((p, i) => {
        const before = at[i - 1];
        const after = at[i + 1];
        const from = before ? (before.x + p.x) / 2 : 0;
        const to = after ? (p.x + after.x) / 2 : W;
        return { from, width: to - from };
      }),
    };
  });
  /** The date of a point; -1 is the last. */
  const dateOf = (i: number) => {
    const p = points().at(i);
    return p ? dateLabel(p.date) : '';
  };
  const change = () => {
    const by = (points().at(-1)?.value ?? 0) - (points()[0]?.value ?? 0);
    const amount = by
      ? `${by > 0 ? '+' : '−'}${fmtNum(Math.round(Math.abs(by) * 100) / 100)} ${words().unit}`
      : 'same as';
    return `${amount} ${by ? 'since' : 'on'} ${dateOf(0)}`;
  };
  const best = () => Math.max(...points().map((p) => p.value));

  return (
    <div class="progress">
      <Show
        when={points().length}
        fallback={<p class="mute">Nothing logged yet. The graph starts with your first session.</p>}
      >
        <div class="phead">
          <b>
            {words().title}, {words().unit}
          </b>
          <span class="mute">
            Best {fmtNum(best())}
            <Show when={points().length > 1}> · {change()}</Show>
          </span>
        </div>
        <Show when={points().length > 1}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`${words().title} per session: ${change()}. The table below has the numbers.`}
          >
            <For each={drawn().ticks}>
              {(t) => (
                <>
                  <line class="grid" x1={LEFT} x2={RIGHT} y1={t.y} y2={t.y} />
                  <text x={LEFT - 8} y={t.y + 4} text-anchor="end">
                    {fmtNum(t.value)}
                  </text>
                </>
              )}
            </For>
            <text x={LEFT} y={H - 8}>
              {dateOf(0)}
            </text>
            <text x={RIGHT} y={H - 8} text-anchor="end">
              {dateOf(-1)}
            </text>
            <path class="pline" d={drawn().line} />
            <For each={points()} keyed={(p) => p.session}>
              {(p, i) => (
                <circle
                  class={['dot', { on: shown()?.session === p().session }]}
                  cx={drawn().at[i()]?.x}
                  cy={drawn().at[i()]?.y}
                  r={shown()?.session === p().session ? 7 : 4.5}
                />
              )}
            </For>
            <For each={points()} keyed={(p) => p.session}>
              {(p, i) => (
                <rect
                  class="area"
                  data-s={p().session}
                  x={drawn().areas[i()]?.from}
                  width={drawn().areas[i()]?.width}
                  y="0"
                  height={H}
                  onPointerEnter={() => setPicked(p().session)}
                  onClick={() => setPicked(p().session)}
                />
              )}
            </For>
          </svg>
        </Show>
        <Show when={shown()}>
          {(p) => (
            <p class="pdetail" role="status">
              <b>{dateLabel(p().date)}</b> {setsText(props.progress, p())}
            </p>
          )}
        </Show>
        <Show when={points().length > 1}>
          <details>
            <summary>All sessions</summary>
            <table class="rows">
              <tbody>
                <For each={[...points()].reverse()}>
                  {(p) => (
                    <tr>
                      <td>{dateLabel(p.date)}</td>
                      <td>{setsText(props.progress, p)}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </details>
        </Show>
      </Show>
    </div>
  );
}
