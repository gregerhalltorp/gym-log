import { test, describe, expect } from 'bun:test';
import { check, least, wanted } from '../check';
import { offer } from '../offer';
import { landings, PROFILES } from '../profiles';
import { message } from '../prompt';
import { catalogue, newData } from '@shared/catalogue';
import type { Generated, ProgramRequest } from '../request';
import { request, runner, slot } from './answers';

const winter = (more: Partial<ProgramRequest> = {}) => request({ days: 2, minutes: 45, purpose: { activity: 'running', phase: 'build' }, ...more });
const run = (a: Generated, r = winter()) => { const d = newData(); return check(d, r, offer(d, r), a); };

describe('profiles', () => {
  test('each hangs together, and the bank has something for every need', () => {
    for (const [id, p] of Object.entries(PROFILES)) {
      expect(p.more.filter(m => p.less.includes(m)), id).toEqual([]);
      for (const n of p.needs) expect(catalogue().some(n.fits), `${id}: ${n.what}`).toBe(true);
      for (const ph of Object.values(p.phases)) for (const [lo, hi] of [ph.sets, ph.reps, ph.rest, ph.legSets, ph.landings]) expect(lo).toBeLessThanOrEqual(hi);
      expect(p.phases.keep.legSets[1]).toBeLessThan(p.phases.build.legSets[1]);
    }
  });
  test('close-grip push-ups count as triceps work for a skier, bench press doesn’t', () => {
    const b = newData().exercises, need = PROFILES['cross-country-skiing'].needs.find(n => n.what.includes('triceps'))!;
    expect([need.fits(b['close-grip-push-ups']!), need.fits(b['triceps-pushdown']!), need.fits(b['bench-press']!)]).toEqual([true, true, false]);
  });
  test('landings: both feet once, one-sided twice, metres by the leap', () => {
    const b = newData().exercises;
    expect([landings(b['pogo-jumps']!, 3, 15), landings(b['single-leg-hops']!, 2, 8), landings(b['bounding']!, 3, 20), landings(b['hack-squat']!, 3, 8)]).toEqual([45, 32, 30, 0]);
  });
});

describe('a runner in winter', () => {
  test('a fitting week passes, and nothing it calls for is missing', () => {
    const r = run(runner());
    expect(r.errors).toEqual([]);
    expect(r.warnings.filter(w => /lacks|legs|reps/.test(w))).toEqual([]);
  });
  test('too much for the legs, or too many landings, is sent back', () => {
    const a = runner();
    a.programs[0]!.slots[1]!.sets = 5;
    a.programs[0]!.slots[0] = slot('pogo-jumps', 4, 20, 20, 30);
    const { errors } = run(a, winter({ minutes: 60 }));
    expect(errors).toEqual(['19 sets for the legs in the week, calves included; at most 18 next to running.', 'Hinge and spring: 80 landings from jumps; at most 60.']);
  });
  test('says what the week lacks, and when the first lift is too light', () => {
    const a = runner();
    a.programs[0]!.slots = [slot('hack-squat', 3, 10, 12), slot('plank', 3, 40)];
    a.programs[1]!.slots = [slot('bench-press', 3, 6)];
    const { warnings } = run(a);
    expect(warnings).toContain('The week lacks a calf raise, which running calls for.');
    expect(warnings).toContain('The week lacks a jump, which running calls for.');
    expect(warnings).toContain('Hinge and spring: the first lift, Hack squat, has 10–12 reps; heavy work with 3–8 is better for running.');
  });
  test('while competing, jumps and one-leg work aren’t asked for', () => {
    const a = { ...runner(), programs: [{ name: 'Keep', slots: [slot('leg-press', 2, 5), slot('romanian-deadlift', 2, 6), slot('seated-calf-raise', 2, 8)] }] };
    const { errors, warnings } = run(a, winter({ days: 1, minutes: 40, purpose: { activity: 'running', phase: 'keep' } }));
    expect([errors, warnings.filter(w => w.includes('lacks'))]).toEqual([[], []]);
  });
});

describe('wishes on top of a purpose', () => {
  const full = { minutes: 90 };
  test('a muscle the activity gives little gets a normal amount when asked for', () => {
    expect(least(winter(full), 'chest')).toBe(2);
    expect(least(winter({ ...full, focus: ['chest'] }), 'chest')).toBe(4);
    expect(least(winter({ ...full, focus: ['calves'] }), 'calves')).toBe(8); // needed most already
    expect(wanted(winter({ focus: ['side-delts'] }))).toContain('side-delts');
  });
  test('the LLM is told what comes first', () => {
    const r = winter({ focus: ['chest'] }), m = message(r, offer(newData(), r));
    expect(m).toContain('Purpose: to support the person\'s running, building up before the season.');
    expect(m).not.toContain('Goal:');
    expect(m).not.toContain('little training time'); // two workouts is what a runner should do
    expect(m).toContain('Sets for the legs in the whole week, calves included, jumps not: 12–18, never more');
    expect(m).toContain('Also some work for: chest');
  });
});
