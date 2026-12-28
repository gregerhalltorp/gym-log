import { test, describe, expect } from 'bun:test';
import { check } from '../check';
import { offer } from '../offer';
import { programMinutes, slotSeconds, warmupMinutes } from '../time';
import type { Generated, ProgramRequest } from '../request';
import type { Data } from '@shared/types';
import { newData } from '@shared/catalogue';
import { exampleData } from '../../../../test/fixtures/programs';
import { answer, asAnswer, request, slot, upperLower } from './answers';

const run = (a: Generated, r: Partial<ProgramRequest> = {}, d: Data = newData()) => check(d, request(r), offer(d, request(r)), a);

describe('time', () => {
  test('reps, seconds and metres, both sides, rest and setting up', () => {
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', unilateral: false })).toBe(120 + 3 * (40 + 60));
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', unilateral: true })).toBe(120 + 3 * (80 + 60));
    expect(slotSeconds({ sets: 2, to: 45, rest: 0 }, { measure: 'time' })).toBe(120 + 90);
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', pattern: 'jump' })).toBe(120 + 3 * (20 + 60));
  });
  test('warming up is part of the time asked for, and shorter in a short workout', () => {
    expect([20, 30, 45, 60, 90].map(warmupMinutes)).toEqual([4, 6, 8, 8, 8]);
    const a = answer(['A', [slot('hack-squat', 5, 10, 10, 200)]]); // 22 minutes of work
    expect(run(a, { days: 1, minutes: 25 }).errors).toEqual([]); // 27 with warm-up, just within the slack
    expect(run(a, { days: 1, minutes: 20 }).errors).toEqual(['A: about 26 minutes with warm-up; asked for 20.']);
  });
  test('the example programs are made for about an hour', () => {
    const d = exampleData();
    for (const p of asAnswer(d).programs) {
      const m = programMinutes(d.exercises, p.slots);
      expect(m, p.name).toBeGreaterThanOrEqual(45);
      expect(m, p.name).toBeLessThanOrEqual(65);
    }
  });
});

describe('a good answer', () => {
  test('the example programs pass without remarks', () => {
    expect(run(asAnswer(exampleData()))).toEqual({ errors: [], warnings: [] });
  });
  test('four days, two upper and two lower', () => {
    expect(run(upperLower(), { days: 4, split: 'upper-lower' })).toEqual({ errors: [], warnings: [] });
  });
});

describe('errors', () => {
  const one = (...slots: ReturnType<typeof slot>[]) => run(answer(['A', slots]), { days: 1, minutes: 20 }).errors;
  test('wrong number of programs, or an empty one', () => {
    expect(run(answer(['A', []])).errors).toEqual(['1 programs; asked for 3.', 'A: no exercises.']);
  });
  test('exercises that weren’t offered, or are there twice', () => {
    expect(one(slot('muscle-ups'), slot('plank', 2, 30), slot('plank', 2, 30))).toEqual(['A: "muscle-ups" isn\'t in the list of exercises.', 'A: Plank is there twice.']);
  });
  test('sets, reps and rest that make no sense', () => {
    expect(one(slot('hack-squat', 9))).toEqual(['A, Hack squat: 9 sets; use 1–6.']);
    expect(one(slot('hack-squat', 3, 10, 8))).toEqual(['A, Hack squat: 10–8 reps; use 1–30, lowest first.']);
    expect(one(slot('hack-squat', 3, 8, 8, 900))).toEqual(['A, Hack squat: 900 s rest; use 0–300.']);
    expect(one(slot('plank', 2, 60))).toEqual([]); // seconds may be more than reps
  });
  test('too long', () => {
    expect(run(asAnswer(exampleData()), { minutes: 30 }).errors.length).toBe(3);
  });
});

describe('something to be careful with', () => {
  const withLimit = (limit: NonNullable<Data['limits']>[number]) => run(upperLower(), { days: 4 }, { ...newData(), limits: [limit] });
  test('has to come late', () => {
    expect(withLimit({ on: { position: 'deep-knee-bend' }, level: 'careful', note: 'fine once warm' }).errors)
      .toContain('Lower 1: Hack squat needs care (deep knee bend (fine once warm)) and is number 1; put it after the first 2, or use something else.');
  });
  test('but moderate strain can come anywhere', () => {
    expect(newData().exercises['bench-press']!.joints!.shoulder).toBe(2);
    expect(withLimit({ on: { joint: 'shoulder' }, level: 'avoid', note: '' }).errors.filter(e => e.includes('Bench press') || e.includes('bench-press'))).toEqual([]);
  });
});

describe('the split', () => {
  const week = (...order: number[]): Generated => { const w = upperLower(); return { ...w, programs: order.map(i => w.programs[i]!) }; };
  test('a program that mixes upper and lower', () => {
    expect(run(asAnswer(exampleData()), { split: 'upper-lower' }).errors[0]).toContain('mixes upper and lower body');
  });
  test('spread evenly; an odd number of days may have one more', () => {
    expect(run(week(0, 2, 0, 1), { days: 4, split: 'upper-lower' }).errors).toEqual(['The week has 3 upper, 1 lower; spread them evenly.']);
    expect(run(week(0, 2, 1), { split: 'upper-lower' }).errors).toEqual([]);
  });
  test('full body needs legs, push and pull in each', () => {
    expect(run(asAnswer(exampleData()), { split: 'full-body' }).errors).toEqual([]);
    expect(run(week(0, 1, 2), { split: 'full-body' }).errors[0]).toBe('Upper 1: a full-body workout, but nothing for legs.');
  });
  test('push, pull, legs', () => {
    expect(run(week(1, 1, 1), { split: 'push-pull-legs' }).errors).toEqual(['The week has 0 push, 0 pull, 3 legs; spread them evenly.']);
    expect(run(week(0, 1, 1), { split: 'push-pull-legs' }).errors[0]).toContain('mixes push, pull and legs');
  });
  test('doesn’t ask for what the equipment can’t give', () => {
    const d = newData(), r = { days: 1, minutes: 20, equipment: [], split: 'full-body' as const };
    const a = answer(['A', [slot('push-ups', 3, 10), slot('plank', 3, 45)]]);
    expect(run(a, r, d).errors).toEqual(['A: a full-body workout, but nothing for pull or legs.']);
    d.exercises['reverse-snow-angels']!.feels = 'hurts'; // the only pull without equipment
    expect(run(a, r, d).errors).toEqual(['A: a full-body workout, but nothing for legs.']);
  });
});

describe('warnings', () => {
  test('muscles that get too little, more expected of a focus', () => {
    const { warnings } = run(asAnswer(exampleData()), { focus: ['calves'] });
    expect(warnings).toEqual(['calves (focus): 3.0 hard sets a week; aim for at least 8.0.']);
    const muscle = run(asAnswer(exampleData()), { goal: 'muscle' }).warnings;
    expect(muscle).toContain('chest: 5.4 hard sets a week; aim for at least 8.0.');
    expect(muscle).toContain('calves: 3.0 hard sets a week; aim for at least 8.0.'); // only asked for when building muscle
  });
  test('our own terms in the text to the person', () => {
    const warned = (summary: string) => run({ ...upperLower(), summary }, { days: 4 }).warnings.length > 0;
    expect(['Every muscle gets 4 hard sets.', 'All your weekly targets are met.', 'Every muscle you listed is covered.'].map(warned)).toEqual([true, true, true]);
    expect(warned('Two upper and two lower days, in any order.')).toBe(false);
  });
  test('far more pushing than pulling, and well under the time', () => {
    const { warnings } = run(answer(['A', [slot('bench-press', 4), slot('overhead-press', 4)]]), { days: 1 });
    expect(warnings).toContain('8 sets of pushing and 0 of pulling; closer to even is better.');
    expect(warnings[0]).toContain('only about 28 minutes of 60, with warm-up.');
  });
});
