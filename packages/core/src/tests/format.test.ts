import { describe, test } from 'bun:test';
import assert from 'node:assert/strict';
import * as F from '../format';
import { exampleData } from '../testing';

const set = (w: number | null, r: number | null) => ({ w, r });

describe('text', () => {
  const d = exampleData();
  test('summaries', () => {
    assert.equal(
      F.summarize({ sets: [set(55, 9), set(55, 7)] }, d.exercises['romanian-deadlift']),
      '55 kg × 9 / 7',
    );
    assert.equal(
      F.summarize({ sets: [set(17.5, 8), set(20, 8)] }, d.exercises['overhead-press']),
      '17,5 / 20 kg × 8 / 8',
    );
    assert.equal(
      F.summarize({ sets: [set(24, null), set(24, 30)] }, d.exercises['farmers-carry']),
      '24 kg/hand × – / 30 m',
    );
    assert.equal(
      F.summarize({ sets: [set(null, 45), set(null, 40)] }, d.exercises.plank),
      '45 / 40 s',
    );
    assert.equal(F.summarize({ sets: [set(null, null)] }, d.exercises.plank), '');
  });
  test('sets at the end with only a weight are left out, unless no set has reps', () => {
    const d = exampleData();
    assert.equal(
      F.summarize({ sets: [set(40, 8), set(40, 8), set(40, null)] }, d.exercises['hack-squat']),
      '40 kg × 8 / 8',
    );
    assert.equal(
      F.summarize({ sets: [set(40, null), set(40, null)] }, d.exercises['hack-squat']),
      '40 kg',
    );
  });
  test('numbers', () => {
    assert.equal(F.parseNum('17,5'), 17.5);
    assert.equal(F.parseNum(' 20 '), 20);
    assert.equal(F.parseNum(''), null);
    assert.equal(F.parseNum('abc'), null);
    assert.equal(F.fmtNum(12.5), '12,5');
    assert.equal(F.fmtNum(null), '');
  });
  test('rest seconds', () => {
    assert.equal(F.restSeconds('2–3 min'), 120);
    assert.equal(F.restSeconds('60–90 s'), 60);
    assert.equal(F.restSeconds('Straight into plank'), 0);
    assert.equal(F.restSeconds(''), 0);
  });
});

describe('dates', () => {
  test('labels leave out the current year', () => {
    const now = new Date(2026, 11, 22);
    assert.equal(F.dateLabel('2026-12-17', now), '17 Dec');
    assert.equal(F.dateLabel('2025-01-03', now), '3 Jan 2025');
    assert.equal(F.ymd(new Date(2026, 0, 5)), '2026-01-05');
    assert.equal(F.mmss(125), '2:05');
  });
});
