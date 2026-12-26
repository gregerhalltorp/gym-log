import { test, describe, expect } from 'bun:test';
import { plus30, secondsLeft } from '../countdown';

describe('countdown', () => {
  test('seconds left round up and stop at 0', () => {
    expect(secondsLeft(10_000, 0)).toBe(10);
    expect(secondsLeft(10_000, 100)).toBe(10);
    expect(secondsLeft(10_000, 9_001)).toBe(1);
    expect(secondsLeft(10_000, 10_000)).toBe(0);
    expect(secondsLeft(10_000, 15_000)).toBe(0);
  });
  test('+30 s extends a running rest, or starts a fresh one after it ended', () => {
    expect(plus30(60_000, 10_000)).toBe(90_000);
    expect(plus30(60_000, 70_000)).toBe(100_000);
  });
});
