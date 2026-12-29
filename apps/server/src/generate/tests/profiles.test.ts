import { describe, expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import type { Generated, ProgramRequest } from '@trana/core/programs';
import { request, runner, slot } from '@trana/core/testing';
import { check, least, wanted } from '../check';
import { offer } from '../offer';
import { message } from '../prompt';

const winter = (more: Partial<ProgramRequest> = {}) =>
  request({ days: 2, minutes: 45, purpose: { activity: 'running', phase: 'build' }, ...more });
const run = (a: Generated, r = winter()) => {
  const d = newData();
  return check(d, r, offer(d, r), a);
};

describe('a runner in winter', () => {
  test('a fitting week passes, and nothing it calls for is missing', () => {
    const r = run(runner());
    expect(r.errors).toEqual([]);
    expect(r.warnings.filter((w) => /lacks|legs|reps/.test(w))).toEqual([]);
  });
  test('too much for the legs, or too many landings, is sent back', () => {
    const a = runner();
    a.programs[0]!.slots[1]!.sets = 5;
    a.programs[0]!.slots[0] = slot('pogo-jumps', 4, 20, 20, 30);
    const { errors } = run(a, winter({ minutes: 60 }));
    expect(errors).toEqual([
      '19 sets for the legs in the week, calves included; at most 18 next to running.',
      'Hinge and spring: 80 landings from jumps; at most 60.',
    ]);
  });
  test('says what the week lacks, and when the first lift is too light', () => {
    const a = runner();
    a.programs[0]!.slots = [slot('hack-squat', 3, 10, 12), slot('plank', 3, 40)];
    a.programs[1]!.slots = [slot('bench-press', 3, 6)];
    const { warnings } = run(a);
    expect(warnings).toContain('The week lacks a calf raise, which running calls for.');
    expect(warnings).toContain('The week lacks a jump, which running calls for.');
    expect(warnings).toContain(
      'Hinge and spring: the first lift, Hack squat, has 10–12 reps; heavy work with 3–8 is better for running.',
    );
  });
  test('while competing, jumps and one-leg work aren’t asked for', () => {
    const a = {
      ...runner(),
      programs: [
        {
          name: 'Keep',
          slots: [
            slot('leg-press', 2, 5),
            slot('romanian-deadlift', 2, 6),
            slot('seated-calf-raise', 2, 8),
          ],
        },
      ],
    };
    const { errors, warnings } = run(
      a,
      winter({ days: 1, minutes: 40, purpose: { activity: 'running', phase: 'keep' } }),
    );
    expect([errors, warnings.filter((w) => w.includes('lacks'))]).toEqual([[], []]);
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
    const r = winter({ focus: ['chest'] });
    const m = message(r, offer(newData(), r));
    expect(m).toContain("Purpose: to support the person's running, building up before the season.");
    expect(m).not.toContain('Goal:');
    expect(m).not.toContain('little training time'); // two workouts is what a runner should do
    expect(m).toContain(
      'Sets for the legs in the whole week, calves included, jumps not: 12–18, never more',
    );
    expect(m).toContain('Also some work for: chest');
  });
});
