import { describe, expect, test } from 'bun:test';
import type { Progress } from '@trana/api';
import { layout, setsText, ticks, titleOf } from '../progress';

const point = (date: string, value: number) => ({ date, value });

describe('progress', () => {
  test('in words: what the values are, and everything done', () => {
    const p = { measure: 'reps', load: 'total', weighted: true, points: [] } as Progress;
    expect(titleOf(p)).toEqual({ title: 'Heaviest set', unit: 'kg' });
    expect(titleOf({ ...p, load: 'per-hand' }).unit).toBe('kg/hand');
    expect(titleOf({ ...p, weighted: false })).toEqual({ title: 'Most reps', unit: 'reps' });
    const timed = { ...p, weighted: false, measure: 'time' } as Progress;
    expect(titleOf(timed)).toEqual({ title: 'Longest set', unit: 's' });
    const sets = [[{ w: 45, r: 8 }], [{ w: 40, r: 12 }]];
    expect(setsText(p, { session: 'a', date: '2026-12-01', value: 45, sets })).toBe(
      '45 kg × 8, 40 kg × 12',
    );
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
