import { test, describe } from 'bun:test';
import assert from 'node:assert/strict';
import * as D from '../data';
import { newData } from '../upgrade';
import { exampleData } from '../../../test/fixtures/programs';
import { V1_NAMES } from '../v1-names';
import { catalogue } from '../catalogue';

describe('the exercises that come with the app', () => {
  test('every exercise is valid', () => {
    const ids = new Set();
    for (const e of catalogue()) {
      assert.ok(!ids.has(e.id), `duplicate id ${e.id}`); ids.add(e.id);
      assert.equal(e.id, D.slugify(e.name), `${e.id} matches its name`);
      assert.ok(e.pattern !== null && D.PATTERNS.includes(e.pattern), `${e.id} pattern`);
      assert.ok(D.MEASURES.includes(e.measure), `${e.id} measure`);
      assert.ok(e.muscles.length > 0, `${e.id} has muscles`);
      for (const m of e.muscles) {
        assert.ok(D.MUSCLES.includes(m.muscle), `${e.id}: unknown muscle ${m.muscle}`);
        assert.ok(m.activation >= 1 && m.activation <= 5, `${e.id}: activation ${m.activation}`);
      }
    }
  });
  test('version 1 names point at bank exercises', () => {
    const ids = new Set(catalogue().map(e => e.id));
    for (const [name, m] of Object.entries(V1_NAMES)) {
      assert.ok(ids.has(m.slot), `${name} slot`); assert.ok(ids.has(m.log), `${name} log`);
    }
  });
  test('programs are listed in order', () => {
    const d = exampleData();
    assert.deepEqual(D.programList(d).map(p => p.id), ['squat-focus', 'hinge-focus', 'strength-and-carries']);
    assert.deepEqual(d.programs['squat-focus'].slots.map(s => s.exercise),
      ['hack-squat', 'bench-press', 'barbell-row', 'walking-lunges', 'captains-chair-knee-raises', 'plank']);
  });
});

test('a new install has all the exercises and no programs or sessions', () => {
  const d = newData();
  assert.equal(Object.keys(d.exercises).length, catalogue().length);
  assert.deepEqual([d.programs, d.sessions], [{}, {}]);
});

describe('ids', () => {
  test('slugify', () => {
    assert.equal(D.slugify("Farmer's carry (per hand)"), 'farmers-carry-per-hand');
    assert.equal(D.slugify('  Hack   squat '), 'hack-squat');
    assert.equal(D.slugify('Böj & sträck'), 'boj-strack');
    assert.equal(D.slugify('!!!'), 'item');
  });
  test('uniqueId adds a number on a clash', () => {
    assert.equal(D.uniqueId('Plank', { plank: 1 }), 'plank-2');
    assert.equal(D.uniqueId('Plank', new Set(['plank', 'plank-2'])), 'plank-3');
    assert.equal(D.uniqueId('Plank', {}), 'plank');
  });
});

describe('entries', () => {
  test('are shown in slot order, then extras', () => {
    const d = exampleData();
    const s: { program: string; entries: { slot: string | null }[] } = { program: 'squat-focus', entries: d.programs['squat-focus'].slots.map(sl => ({ slot: sl.id })).reverse() };
    s.entries.push({ slot: null });
    assert.deepEqual(D.orderedEntries(d, s).map(e => e.slot), ['s1', 's2', 's3', 's4', 's5', 's6', null]);
  });
});
