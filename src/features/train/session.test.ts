import { test, describe } from 'bun:test';
import assert from 'node:assert/strict';
import * as S from './session';
import { sessionHasData } from '@shared/data';
import { seedData, upgradeV1 } from '@shared/upgrade';
import { v1Fixture } from '../../../test/fixtures/v1';

const seed = () => seedData();
import type { Data, LoggedSet } from '@shared/types';

const set = (w: number | null, r: number | null): LoggedSet => ({ w, r });
interface Pick { ex?: string; sets?: LoggedSet[]; skipped?: boolean }

describe('sessions', () => {
  const log = (d: Data, date: string, program: string, picks: (Pick | undefined)[]) => {
    const s = S.newSession(d, date, program);
    s.entries.forEach((e, i) => { const p = picks[i]; if (p === undefined) return; if (p.ex) S.pickExercise(d, e, p.ex); e.sets = p.sets || e.sets; if (p.skipped) e.skipped = true; });
    d.sessions[s.id] = s;
    return s;
  };

  test('up next: programs never done first, then least recently done', () => {
    const d = seed();
    assert.equal(S.upNext(d), 'squat-focus');
    log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8)] }]);
    assert.equal(S.upNext(d), 'hinge-focus');
    log(d, '2026-12-03', 'hinge-focus', [{ sets: [set(50, 8)] }]);
    log(d, '2026-12-05', 'strength-and-carries', [{ sets: [set(70, 5)] }]);
    assert.equal(S.upNext(d), 'squat-focus');
    log(d, '2026-12-08', 'squat-focus', [{ sets: [set(10, 8)] }]);
    assert.equal(S.upNext(d), 'hinge-focus');
  });
  test('up next skips archived programs and handles none', () => {
    const d = seed();
    d.programs['squat-focus'].archived = true;
    assert.equal(S.upNext(d), 'hinge-focus');
    d.programs = {};
    assert.equal(S.upNext(d), null);
  });
  test('last time follows the exercise across programs and skips empty or skipped entries', () => {
    const d = seed();
    log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8), set(12, 8)] }]);
    const later = log(d, '2026-12-05', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'hack-squat', sets: [set(20, 10)] }]);
    log(d, '2026-12-06', 'squat-focus', [{ skipped: true }]);
    const t = S.lastFor(d, 'hack-squat')!;
    assert.equal(t.session.id, later.id);
    assert.deepEqual(t.entry.sets, [set(20, 10)]);
    assert.equal(S.lastFor(d, 'hack-squat', later.id)!.session.date, '2026-12-01');
    assert.equal(S.lastFor(d, 'deadlift'), null);
  });
  test('default pick is last time’s choice in the slot, if still allowed', () => {
    const d = seed(), slot = d.programs['strength-and-carries'].slots[3];
    assert.equal(slot.exercise, 'leg-press');
    assert.equal(S.defaultPick(d, 'strength-and-carries', slot), 'leg-press');
    log(d, '2026-12-01', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'goblet-squat', sets: [set(16, 12)] }]);
    assert.equal(S.defaultPick(d, 'strength-and-carries', slot), 'goblet-squat');
    d.exercises['goblet-squat'].archived = true;
    assert.equal(S.defaultPick(d, 'strength-and-carries', slot), 'leg-press');
  });
  test('default pick ignores the session being edited and other programs', () => {
    const d = seed(), slot = d.programs['strength-and-carries'].slots[3];
    const s = log(d, '2026-12-01', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'goblet-squat', sets: [set(16, 12)] }]);
    assert.equal(S.defaultPick(d, 'strength-and-carries', slot, s.id), 'leg-press');
  });
  test('a new session has one entry per slot with the planned number of sets', () => {
    const d = seed(), s = S.newSession(d, '2026-12-21', 'squat-focus');
    assert.equal(s.id, '2026-12-21_squat-focus');
    assert.equal(s.programName, 'Squat focus');
    assert.deepEqual(s.entries.map(e => [e.slot, e.exercise, e.sets.length]),
      [['s1', 'hack-squat', 4], ['s2', 'bench-press', 3], ['s3', 'barbell-row', 3], ['s4', 'walking-lunges', 3], ['s5', 'captains-chair-knee-raises', 3], ['s6', 'plank', 3]]);
    assert.ok(!sessionHasData(s));
  });
  test('opening a saved session adds entries for slots added since, and returns a copy', () => {
    const d = seed();
    const s = log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8)] }]);
    d.programs['squat-focus'].slots.push({ id: 's7', exercise: 'calf-raises', sets: 2, reps: '15', rest: '60 s', hint: '' });
    const o = S.openSession(d, '2026-12-01', 'squat-focus');
    assert.equal(o.entries.length, 7);
    assert.equal(o.entries[6].exercise, 'calf-raises');
    o.entries[0].note = 'changed';
    assert.equal(d.sessions[s.id].entries[0].note, '');
  });
  test('switching exercise keeps the typed sets', () => {
    const d = seed(), e = S.newSession(d, '2026-12-01', 'strength-and-carries').entries[3];
    e.sets[0] = set(100, 12);
    S.pickExercise(d, e, 'goblet-squat');
    assert.equal(e.exercise, 'goblet-squat'); assert.equal(e.name, 'Goblet squat');
    assert.deepEqual(e.sets[0], set(100, 12));
  });
});

describe('after upgrading version 1', () => {
  const d = upgradeV1(v1Fixture());
  test('settings and history-driven logic work after the upgrade', () => {
        assert.equal(S.upNext(d), 'hinge-focus');
    assert.equal(S.lastFor(d, 'hack-squat')!.session.date, '2026-12-17');
    assert.equal(S.lastFor(d, 'lat-pulldown')!.session.date, '2026-12-10');
    assert.equal(S.defaultPick(d, 'hinge-focus', d.programs['hinge-focus'].slots[0]), 'lat-pulldown');
    assert.equal(S.defaultPick(d, 'strength-and-carries', d.programs['strength-and-carries'].slots[0]), 'goblet-squat');
  });
});

describe('new day', () => {
  const HOUR = 3_600_000;
  const at = { shown: '2026-12-22', followed: '2026-12-22', today: '2026-12-23', lastEdit: 0, now: 100 * HOUR };
  test('moves on when the date on screen was today and no longer is', () => {
    assert.equal(S.isNewDay(at), true);
    assert.equal(S.isNewDay({ ...at, today: '2026-12-22' }), false);
  });
  test('stays on a date that was picked', () => {
    assert.equal(S.isNewDay({ ...at, shown: '2026-12-10' }), false);
  });
  test('waits while a workout past midnight is still going', () => {
    assert.equal(S.isNewDay({ ...at, lastEdit: at.now - HOUR }), false);
    assert.equal(S.isNewDay({ ...at, lastEdit: at.now - 3 * HOUR }), true);
  });
});
