import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as U from './upgrade.js';
import { programList } from './data.js';
import { summarize } from './format.js';
import { v1Fixture } from '../../test/fixtures/v1.js';

describe('upgrading version 1', () => {
  const d = U.upgradeV1(v1Fixture());

  test('days become programs with slots s1, s2…', () => {
    assert.deepEqual(programList(d).map(p => [p.id, p.name, p.order]),
      [['squat-focus', 'Squat focus', 0], ['hinge-focus', 'Hinge focus', 1], ['strength-and-carries', 'Strength and carries', 2]]);
    const a = d.programs['squat-focus'];
    assert.deepEqual(a.slots.map(s => [s.id, s.exercise, s.sets, s.reps, s.rest]),
      [['s1', 'hack-squat', 4, '6–8', '2–3 min'], ['s2', 'captains-chair-knee-raises', 3, '12', 'Straight into plank'], ['s3', 'sled-push', 3, '20 m', '90 s']]);
  });
  test('"X or Y" slots get the first exercise; past logs get the one actually done', () => {
    assert.equal(d.programs['hinge-focus'].slots[0].exercise, 'pull-ups');
    assert.equal(d.sessions['2026-12-10_hinge-focus'].entries[0].exercise, 'lat-pulldown');
    assert.equal(d.programs['strength-and-carries'].slots[0].exercise, 'leg-press');
    assert.equal(d.sessions['2026-12-13_strength-and-carries'].entries[0].exercise, 'goblet-squat');
  });
  test('past entries keep their own names', () => {
    const e = d.sessions['2026-12-10_hinge-focus'].entries[0];
    assert.equal(e.name, 'Pull-ups or lat pulldown');
    assert.equal(e.note, 'Höj');
  });
  test('names only found in history become archived exercises', () => {
    const e = d.sessions['2026-12-07_squat-focus'].entries[0];
    assert.equal(e.exercise, 'front-squat');
    assert.equal(e.slot, 's1');
    assert.equal(d.exercises['front-squat'].archived, true);
    assert.equal(d.exercises['front-squat'].pattern, null);
  });
  test('"Skipped" notes become skipped entries', () => {
    const e = d.sessions['2026-12-07_squat-focus'].entries[1];
    assert.equal(e.exercise, 'hanging-knee-raises');
    assert.equal(e.skipped, true);
    assert.equal(e.note, '');
    assert.equal(d.exercises['hanging-knee-raises'].archived, true);
  });
  test('unknown program exercises are added to the bank, not archived', () => {
    const x = d.exercises['sled-push'];
    assert.equal(x.name, 'Sled push'); assert.equal(x.measure, 'distance'); assert.equal(x.archived, false);
    assert.equal(d.sessions['2026-12-17_squat-focus'].entries[2].exercise, 'sled-push');
  });
  test('sessions are keyed by date and program, finished, and in slot order', () => {
    assert.deepEqual(Object.keys(d.sessions).sort(),
      ['2026-12-07_squat-focus', '2026-12-10_hinge-focus', '2026-12-13_strength-and-carries', '2026-12-17_squat-focus']);
    const s = d.sessions['2026-12-17_squat-focus'];
    assert.equal(s.program, 'squat-focus'); assert.equal(s.programName, 'Squat focus');
    assert.deepEqual(s.entries.map(e => e.slot), ['s1', 's2', 's3']);
    assert.ok(s.finished > 0);
    assert.equal(d.sessions['2026-12-07_squat-focus'].finished, 1797100000000);
  });
  test('settings are copied', () => {
    assert.equal(d.settings.lastBackup, 1797000000000);
  });
  test('farmer’s carry keeps its per-hand weight', () => {
    assert.equal(d.exercises['farmers-carry'].load, 'per-hand');
    assert.equal(summarize(d.sessions['2026-12-13_strength-and-carries'].entries[1], d.exercises['farmers-carry']), '24 kg/hand');
  });
});
