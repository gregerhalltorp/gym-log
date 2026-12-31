// The numbers and words the graph is drawn from. What there is to draw comes from the server
// (apps/server/src/history/progress.ts). Pure functions only.

import type { Progress } from '@trana/api';
import { summarize, unitLabel, weightLabel } from '@trana/core/format';

export type Point = Progress['points'][number];

/** "Heaviest set" and "kg"; "Longest set" and "s". */
export const titleOf = (p: Progress): { title: string; unit: string } => ({
  title: p.weighted ? 'Heaviest set' : p.measure === 'reps' ? 'Most reps' : 'Longest set',
  unit: p.weighted ? weightLabel(p) : unitLabel(p),
});
/** Everything done in a session: "45 kg × 10 / 9 / 8". */
export const setsText = (p: Progress, { sets }: Point): string =>
  sets.map((s) => summarize({ sets: s }, p)).join(', ');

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
export function layout(points: readonly Pick<Point, 'date' | 'value'>[]): {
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
