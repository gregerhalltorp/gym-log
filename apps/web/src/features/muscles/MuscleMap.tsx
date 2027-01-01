// The muscle map: the body from the front and back, coloured by how much each muscle is
// worked. Tapping a muscle (or its name) shows the exercises behind it. The server works out
// the numbers; the shapes are in body.ts. See docs/muscle-map.md.

import './muscles.css';
import type { Worked } from '@trana/api';
import { capital, fmtNum } from '@trana/core/format';
import type { Muscle } from '@trana/core/types';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { BACK, FRONT, HEIGHT, OUTLINE, type Shape, WIDTH } from './body';

const nice = (m: Muscle) => capital(m).replace(/-/g, ' ');
const sets = (n: number) => fmtNum(Math.round(n * 10) / 10);

/** What each step means: "under 2", "2–3", …, "5 or more". */
const labels = (scale: readonly number[]) =>
  scale.map((from, i) => {
    const to = scale[i + 1];
    return to === undefined ? `${from} or more` : i ? `${from}–${to}` : `under ${to}`;
  });

/** `week`: it's for a whole week. */
export function MuscleMap(props: { worked: Worked; week?: boolean }) {
  const [picked, setPicked] = createSignal<Muscle | null>(null);
  const load = (m: Muscle) => props.worked.muscles.find((x) => x.muscle === m);
  const pick = (m: Muscle) => setPicked((p) => (p === m ? null : m));
  const names = createMemo(() => props.worked.muscles.filter((m) => m.main));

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
              class={['m', `m${load(muscle)?.step ?? 0}`, { on: picked() === muscle }]}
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
                {nice(m())}: {sets(load(m())?.sets ?? 0)} hard sets
              </b>
              <Show when={load(m())}>
                {(l) => (
                  <>
                    {' '}
                    ·{' '}
                    {l()
                      .from.map((f) => `${f.name} ${sets(f.sets)}`)
                      .join(', ')}
                  </>
                )}
              </Show>
            </>
          )}
        </Show>
      </p>
      <div class="scale">
        <span>{props.week ? 'Hard sets a week' : 'Hard sets'}</span>
        <For each={labels(props.worked.scale)}>
          {(label, i) => (
            <span>
              <i class={`m${i() + 1}`} />
              {label}
            </span>
          )}
        </For>
      </div>
      <Show when={props.worked.unknown.length}>
        <p class="mute unknown">
          Not on the map, no muscles set: {props.worked.unknown.join(', ')}
        </p>
      </Show>
    </div>
  );
}
