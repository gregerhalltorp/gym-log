// How an exercise has developed over time: one point per session, and the numbers the
// graph is drawn from. Pure functions only.

import { sessionsNewestFirst } from '@trana/core/data';
import { doneSets, summarize, unitLabel, weightLabel } from '@trana/core/format';
import type { Data } from '@trana/core/types';

export interface Point {
  sessionId: string;
  /** YYYY-MM-DD */
  date: string;
  /** The heaviest set, or the longest/most reps for exercises without weight. */
  value: number;
  /** Everything done: "45 kg × 10 / 9 / 8". */
  sets: string;
}
export interface Progress {
  /** What the values are: "Heaviest set", "Most reps", "Longest set". */
  title: string;
  /** "kg", "kg/hand", "reps", "s", "m". */
  unit: string;
  /** Oldest first. */
  points: Point[];
}

export function progress(data: Pick<Data, 'exercises' | 'sessions'>, exerciseId: string): Progress {
  const x = data.exercises[exerciseId];
  const weighted = x?.weighted !== false;
  const points: Point[] = [];
  for (const s of sessionsNewestFirst(data).reverse()) {
    // The same exercise can be in a session twice, in different slots.
    const entries = s.entries.filter((e) => e.exercise === exerciseId && !e.skipped);
    const values = entries
      .flatMap((e) => doneSets(e.sets))
      .map((set) => (weighted ? set.w : set.r))
      .filter((v) => v != null);
    if (values.length)
      points.push({
        sessionId: s.id,
        date: s.date,
        value: Math.max(...values),
        sets: entries
          .map((e) => summarize(e, x))
          .filter(Boolean)
          .join(', '),
      });
  }
  const title = weighted ? 'Heaviest set' : x?.measure === 'reps' ? 'Most reps' : 'Longest set';
  return { title, unit: weighted ? weightLabel(x) : unitLabel(x), points };
}

/** Days since 1970, counted from the date itself, so the phone's time zone doesn't matter. */
function dayNumber(date: string): number {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Round numbers for the vertical axis, from just below the lowest value to just above the highest. */
export function ticks(values: readonly number[]): number[] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const range = hi - lo || Math.max(1, hi * 0.2);
  const rough = range / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? 10 * power;
  const from = Math.floor(lo / size);
  const to = Math.max(Math.ceil(hi / size), from + 1);
  return Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * size).toFixed(6)));
}

/** Where each point goes, 0–1 from left to right and from the lowest tick to the highest. */
export function layout(points: readonly Point[]): {
  ticks: number[];
  at: { x: number; y: number }[];
} {
  const t = ticks(points.map((p) => p.value));
  const low = t[0] ?? 0;
  const high = t.at(-1) ?? 1;
  // Several sessions on a day are set a little apart.
  const days = points.map(
    (p, i) => dayNumber(p.date) + 0.4 * points.slice(0, i).filter((q) => q.date === p.date).length,
  );
  const first = days[0] ?? 0;
  const span = (days[days.length - 1] ?? 0) - first;
  return {
    ticks: t,
    at: points.map((p, i) => ({
      x: span ? ((days[i] ?? first) - first) / span : 0.5,
      y: (p.value - low) / (high - low),
    })),
  };
}
