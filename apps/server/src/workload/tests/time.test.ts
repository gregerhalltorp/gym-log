import { describe, expect, test } from 'bun:test';
import { asAnswer, exampleData } from '@trana/core/testing';
import { programMinutes, slotSeconds, warmupMinutes } from '../time';

describe('time', () => {
  test('reps, seconds and metres, both sides, rest and setting up', () => {
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', unilateral: false })).toBe(
      120 + 3 * (40 + 60),
    );
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', unilateral: true })).toBe(
      120 + 3 * (80 + 60),
    );
    expect(slotSeconds({ sets: 2, to: 45, rest: 0 }, { measure: 'time' })).toBe(120 + 90);
    expect(slotSeconds({ sets: 3, to: 10, rest: 60 }, { measure: 'reps', pattern: 'jump' })).toBe(
      120 + 3 * (20 + 60),
    );
  });
  test('warming up is part of the time asked for, and shorter in a short workout', () => {
    expect([20, 30, 45, 60, 90].map(warmupMinutes)).toEqual([4, 6, 8, 8, 8]);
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
