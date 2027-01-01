import { describe, expect, test } from 'bun:test';
import assert from 'node:assert/strict';
import { catalogue, newData } from '../catalogue';
import * as D from '../data';
import { exampleData } from '../testing';
import type { Session } from '../types';

describe('the exercises that come with the app', () => {
  test('every exercise is valid', () => {
    const ids = new Set();
    for (const e of catalogue()) {
      assert.ok(!ids.has(e.id), `duplicate id ${e.id}`);
      ids.add(e.id);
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
  test('programs are listed in order', () => {
    const d = exampleData();
    assert.deepEqual(
      D.programList(d).map((p) => p.id),
      ['squat-focus', 'hinge-focus', 'strength-and-carries'],
    );
    assert.deepEqual(
      d.programs['squat-focus']!.slots.map((s) => s.exercise),
      [
        'hack-squat',
        'bench-press',
        'barbell-row',
        'walking-lunges',
        'captains-chair-knee-raises',
        'plank',
      ],
    );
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
    const s: { program: string; entries: { slot: string | null }[] } = {
      program: 'squat-focus',
      entries: d.programs['squat-focus']!.slots.map((sl) => ({ slot: sl.id })).reverse(),
    };
    s.entries.push({ slot: null });
    assert.deepEqual(
      D.orderedEntries(d.programs[s.program]!.slots, s).map((e) => e.slot),
      ['s1', 's2', 's3', 's4', 's5', 's6', null],
    );
  });
});

describe('sessions', () => {
  const old = (id: string) =>
    ({
      id,
      date: id.slice(0, 10),
      program: 'legs',
      programName: 'Legs',
      entries: [],
    }) as unknown as Session;
  const from = (...ids: string[]) => ({
    sessions: Object.fromEntries(ids.map((i) => [i, old(i)])),
  });

  test('old ones get a new id and a start time, the same every time', () => {
    const was = from('2026-12-01_legs', '2026-12-01_legs_2', '2026-12-08_legs');
    const now = D.renewSessions(was);
    const ids = Object.keys(now.sessions);
    expect(new Set(ids).size).toBe(3);
    for (const id of ids)
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(D.renewSessions(from('2026-12-01_legs_2')).sessions).toHaveProperty(ids[1]!);
    expect(D.sessionsOn(now, '2026-12-01', 'legs').map((s) => s.id)).toEqual(ids.slice(0, 2));
    expect(D.renewSessions(now)).toBe(now);
  });
  test('many old ids don’t get the same new one', () => {
    const ids = Array.from({ length: 5000 }, (_, i) => `2026-12-01_p${i}`);
    expect(Object.keys(D.renewSessions(from(...ids)).sessions)).toHaveLength(5000);
  });
  test('numbered by program and date, in the order they were begun', () => {
    const s = (id: string, started: number, program = 'legs') => ({
      ...old('2026-12-01_x'),
      id,
      started,
      program,
    });
    const sessions = { b: s('b', 2), a: s('a', 1), c: s('c', 3, 'arms') };
    expect(Object.fromEntries(D.sessionNumbers({ sessions }))).toEqual({ a: 1, b: 2, c: 1 });
    expect(D.sessionsNewestFirst({ sessions }).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });
});
