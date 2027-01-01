import { describe, expect, test } from 'bun:test';
import { summaryLine } from '../finish';

describe('session summary', () => {
  test('in words', () => {
    const worked = { scale: [], muscles: [], unknown: [] };
    expect(summaryLine({ exercises: 5, sets: 18, skipped: 1, kg: 3240.4, worked }, 52)).toBe(
      '5 exercises · 18 sets · 3\u00a0240 kg lifted · 1 skipped · 52 min',
    );
    expect(summaryLine({ exercises: 1, sets: 1, skipped: 0, kg: 0, worked }, null)).toBe(
      '1 exercise · 1 set',
    );
  });
  test('only the time until the server has added it up', () => {
    expect(summaryLine(null, 52)).toBe('52 min');
    expect(summaryLine(null, null)).toBe('');
  });
});
