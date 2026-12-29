import { describe, expect, test } from 'bun:test';
import { catalogue, newData } from '../../catalogue';
import { landings, PROFILES } from '../profiles';

describe('profiles', () => {
  test('each hangs together, and the bank has something for every need', () => {
    for (const [id, p] of Object.entries(PROFILES)) {
      expect(
        p.more.filter((m) => p.less.includes(m)),
        id,
      ).toEqual([]);
      for (const n of p.needs) expect(catalogue().some(n.fits), `${id}: ${n.what}`).toBe(true);
      for (const ph of Object.values(p.phases))
        for (const [lo, hi] of [ph.sets, ph.reps, ph.rest, ph.legSets, ph.landings])
          expect(lo).toBeLessThanOrEqual(hi);
      expect(p.phases.keep.legSets[1]).toBeLessThan(p.phases.build.legSets[1]);
    }
  });
  test('close-grip push-ups count as triceps work for a skier, bench press doesn’t', () => {
    const b = newData().exercises;
    const need = PROFILES['cross-country-skiing'].needs.find((n) => n.what.includes('triceps'))!;
    expect([
      need.fits(b['close-grip-push-ups']!),
      need.fits(b['triceps-pushdown']!),
      need.fits(b['bench-press']!),
    ]).toEqual([true, true, false]);
  });
  test('landings: both feet once, one-sided twice, metres by the leap', () => {
    const b = newData().exercises;
    expect([
      landings(b['pogo-jumps']!, 3, 15),
      landings(b['single-leg-hops']!, 2, 8),
      landings(b['bounding']!, 3, 20),
      landings(b['hack-squat']!, 3, 8),
    ]).toEqual([45, 32, 30, 0]);
  });
});
