// The muscle map: the body from the front and back, coloured by how much each muscle is
// worked. Tapping a muscle (or its name) shows the exercises behind it. What to show is
// worked out in load.ts; the shapes are in body.ts.

import './muscles.css';
import { fmtNum } from '@trana/core/format';
import type { Loads } from '@trana/core/muscle-load';
import type { Muscle } from '@trana/core/types';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { BACK, FRONT, HEIGHT, OUTLINE, type Shape, WIDTH } from './body';
import { mainly, step, WEEK, WORKOUT } from './load';

const nice = (m: Muscle) => (m[0]!.toUpperCase() + m.slice(1)).replace(/-/g, ' ');
const sets = (score: number) => fmtNum(Math.round(score * 10) / 10);

/** `week`: the loads are for a whole week, which has its own scale. */
export function MuscleMap(props: { loads: Loads; week?: boolean }) {
  const scale = () => (props.week ? WEEK : WORKOUT);
  const [picked, setPicked] = createSignal<Muscle | null>(null);
  const load = (m: Muscle) => props.loads.muscles.find((x) => x.muscle === m);
  const pick = (m: Muscle) => setPicked((p) => (p === m ? null : m));
  const names = createMemo(() => mainly(props.loads, scale()));

  /** One side of the body, drawn once and mirrored. */
  function Half(p: { shapes: readonly Shape[] }) {
    return (
      <>
        <path class="body" d={OUTLINE} />
        <For each={p.shapes}>
          {([muscle, d]) => (
            <path
              d={d}
              data-muscle={muscle}
              class={[
                'm',
                `m${step(load(muscle)?.score ?? 0, scale())}`,
                { on: picked() === muscle },
              ]}
              onClick={() => pick(muscle)}
            />
          )}
        </For>
      </>
    );
  }
  function Figure(p: { label: string; shapes: readonly Shape[] }) {
    return (
      <figure>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Muscles worked, ${p.label.toLowerCase()} of the body`}
        >
          <Half shapes={p.shapes} />
          <g transform={`translate(${WIDTH},0) scale(-1,1)`}>
            <Half shapes={p.shapes} />
          </g>
          <path class="mid" d="M100,15.5V226" />
        </svg>
        <figcaption>{p.label}</figcaption>
      </figure>
    );
  }

  return (
    <div class="musclemap">
      <Show when={names().length} fallback={<p class="mute">No muscles to show yet.</p>}>
        <div class="mainly">
          <b>Mainly</b>
          <For each={names()} keyed={(m) => m.muscle}>
            {(m) => (
              <button
                data-m={m().muscle}
                aria-pressed={picked() === m().muscle ? 'true' : 'false'}
                onClick={() => pick(m().muscle)}
              >
                {nice(m().muscle)}
              </button>
            )}
          </For>
        </div>
      </Show>
      <div class="figures">
        <Figure label="Front" shapes={FRONT} />
        <Figure label="Back" shapes={BACK} />
      </div>
      <p class="detail" role="status">
        <Show when={picked()} fallback="Tap a muscle to see what works it.">
          {(m) => (
            <>
              <b>
                {nice(m())}: {sets(load(m())?.score ?? 0)} hard sets
              </b>
              <Show when={load(m())}>
                {(l) => (
                  <>
                    {' '}
                    ·{' '}
                    {l()
                      .from.map((f) => `${f.name} ${sets(f.score)}`)
                      .join(', ')}
                  </>
                )}
              </Show>
            </>
          )}
        </Show>
      </p>
      <div class="scale">
        <span>{scale().title}</span>
        <For each={scale().labels}>
          {(label, i) => (
            <span>
              <i class={`m${i() + 1}`} />
              {label}
            </span>
          )}
        </For>
      </div>
      <Show when={props.loads.unknown.length}>
        <p class="mute unknown">Not on the map, no muscles set: {props.loads.unknown.join(', ')}</p>
      </Show>
    </div>
  );
}
