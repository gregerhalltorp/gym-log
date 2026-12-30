import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Data, LoggedSet } from '@trana/core/types';
import { layout, type Point, progress, ticks } from '../progress';

function add(
  d: Data,
  date: string,
  exercise: string,
  sets: [number | null, number | null][],
  more: { n?: number; skipped?: boolean } = {},
): void {
  const id = `${date}_x${more.n ? `_${more.n}` : ''}`;
  d.sessions[id] = {
    id,
    date,
    started: 0,
    program: 'x',
    programName: 'X',
    entries: [
      {
        slot: null,
        exercise,
        name: exercise,
        note: '',
        skipped: !!more.skipped,
        sets: sets.map(([w, r]): LoggedSet => ({ w, r })),
      },
    ],
  };
}
const point = (date: string, value: number): Point => ({ sessionId: date, date, value, sets: '' });

describe('progress', () => {
  test('the heaviest set of each session, oldest first', () => {
    const d = exampleData();
    add(d, '2026-12-08', 'bench-press', [
      [45, 8],
      [47.5, 6],
    ]);
    add(d, '2026-12-01', 'bench-press', [
      [45, 8],
      [45, 7],
      [50, null],
    ]); // the last set wasn't done
    add(d, '2026-12-10', 'bench-press', [[60, 8]], { skipped: true });
    add(d, '2026-12-11', 'hack-squat', [[60, 8]]);
    const p = progress(d, 'bench-press');
    expect([p.title, p.unit]).toEqual(['Heaviest set', 'kg']);
    expect(p.points.map((x) => [x.date, x.value, x.sets])).toEqual([
      ['2026-12-01', 45, '45 kg × 8 / 7'],
      ['2026-12-08', 47.5, '45 / 47,5 kg × 8 / 6'],
    ]);
  });
  test('time and reps for exercises without weight', () => {
    const d = exampleData();
    add(d, '2026-12-01', 'plank', [
      [null, 40],
      [null, 45],
    ]);
    expect(progress(d, 'plank')).toMatchObject({
      title: 'Longest set',
      unit: 's',
      points: [{ value: 45 }],
    });
    expect(progress(d, 'push-ups')).toEqual({ title: 'Most reps', unit: 'reps', points: [] });
  });
  test('the axis has a few round numbers around the values', () => {
    expect(ticks([40, 57.5])).toEqual([40, 50, 60]);
    expect(ticks([15, 20])).toEqual([14, 16, 18, 20]);
    expect(ticks([45, 45])).toEqual([45, 50]);
    expect(ticks([0, 0])).toEqual([0, 0.5]);
    for (const v of [
      [2, 3],
      [7.5, 120],
      [59, 61],
    ]) {
      const t = ticks(v);
      expect(t[0]!).toBeLessThanOrEqual(v[0]!);
      expect(t.at(-1)!).toBeGreaterThanOrEqual(v[1]!);
      expect(t.length).toBeLessThanOrEqual(6);
    }
  });
  test('points are spaced by date, and sessions on the same day are kept apart', () => {
    const l = layout([point('2026-12-01', 40), point('2026-12-02', 40), point('2026-12-11', 60)]);
    expect(l.at.map((p) => p.x)).toEqual([0, 0.1, 1]);
    expect(l.at.map((p) => p.y)).toEqual([0, 0, 1]);
    const same = layout([point('2026-12-01', 40), point('2026-12-01', 45)]);
    expect(same.at[1]!.x).toBeGreaterThan(same.at[0]!.x);
  });
});
