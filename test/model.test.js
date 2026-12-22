import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { v1Fixture } from './fixtures/v1.js';

const seed = () => M.seedData();
const set = (w, r) => ({ w, r });

describe('alternatives', () => {
  test('match the table in docs/data-model.md', () => {
    const d = seed();
    const alt = id => M.alternatives(d, id).map(a => [a.id, a.similarity]);
    assert.deepEqual(alt('hack-squat'), [['leg-press', 1], ['goblet-squat', 0.93]]);
    assert.deepEqual(alt('walking-lunges'), [['bulgarian-split-squat', 0.95]]);
    assert.deepEqual(alt('bench-press'), [['incline-dumbbell-press', 0.98]]);
    assert.deepEqual(alt('barbell-row'), [['dumbbell-row', 0.96], ['seated-cable-row', 0.96]]);
    assert.deepEqual(alt('pull-ups'), [['lat-pulldown', 0.95]]);
    assert.deepEqual(alt('deadlift'), [['trap-bar-deadlift', 0.93]]);
    assert.deepEqual(alt('captains-chair-knee-raises'), [['lying-leg-raises', 0.99], ['reverse-crunch', 0.98]]);
    assert.deepEqual(alt('dead-bug'), [['ab-wheel', 0.92]]);
    for (const id of ['overhead-press', 'romanian-deadlift', 'calf-raises', 'plank', 'side-plank', 'pallof-press', 'farmers-carry'])
      assert.deepEqual(alt(id), [], id);
  });
  test('are mutual', () => {
    const d = seed();
    for (const e of Object.values(d.exercises)) for (const a of M.alternatives(d, e.id))
      assert.ok(M.alternatives(d, a.id).some(b => b.id === e.id), `${e.id} <-> ${a.id}`);
  });
  test('are marked softer or harder', () => {
    const d = seed();
    const dir = Object.fromEntries(M.alternatives(d, 'captains-chair-knee-raises').map(a => [a.id, a.direction]));
    assert.deepEqual(dir, { 'lying-leg-raises': 'harder', 'reverse-crunch': 'softer' });
    assert.equal(M.alternatives(d, 'hack-squat').find(a => a.id === 'leg-press').direction, 'similar');
  });
  test('need the same movement pattern', () => {
    const d = seed();
    assert.ok(M.similarity(d.exercises['lat-pulldown'], d.exercises['dumbbell-row']) >= M.SIMILARITY_THRESHOLD);
    assert.ok(!M.alternatives(d, 'dumbbell-row').some(a => a.id === 'lat-pulldown'));
  });
  test('leave out archived exercises and exercises with no pattern', () => {
    const d = seed();
    assert.ok(!M.alternatives(d, 'captains-chair-knee-raises', 0.5).some(a => a.id === 'hanging-knee-raises'));
    d.exercises['lying-leg-raises'].pattern = null;
    assert.ok(!M.alternatives(d, 'captains-chair-knee-raises').some(a => a.id === 'lying-leg-raises'));
    assert.deepEqual(M.alternatives(d, 'lying-leg-raises'), []);
  });
  test('similarity is symmetric and 1 for identical profiles', () => {
    const d = seed(), a = d.exercises['bench-press'], b = d.exercises['overhead-press'];
    assert.equal(M.similarity(a, b), M.similarity(b, a));
    assert.equal(M.similarity(a, a), 1);
    assert.equal(M.similarity(a, { muscles: [] }), 0);
  });
  test('main muscles are those at 4–5, else the hardest worked', () => {
    const d = seed();
    assert.deepEqual(M.mainMuscles(d.exercises['captains-chair-knee-raises']).sort(), ['abs', 'hip-flexors']);
    assert.deepEqual(M.mainMuscles(d.exercises['reverse-crunch']), ['abs']);
    assert.deepEqual(M.mainMuscles({ muscles: [] }), []);
  });
});

describe('sessions', () => {
  const log = (d, date, program, picks) => {
    const s = M.newSession(d, date, program);
    s.entries.forEach((e, i) => { const p = picks[i]; if (p === undefined) return; if (p.ex) M.pickExercise(d, e, p.ex); e.sets = p.sets || e.sets; if (p.skipped) e.skipped = true; });
    d.sessions[s.id] = s;
    return s;
  };

  test('up next: programs never done first, then least recently done', () => {
    const d = seed();
    assert.equal(M.upNext(d), 'squat-focus');
    log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8)] }]);
    assert.equal(M.upNext(d), 'hinge-focus');
    log(d, '2026-12-03', 'hinge-focus', [{ sets: [set(50, 8)] }]);
    log(d, '2026-12-05', 'strength-and-carries', [{ sets: [set(70, 5)] }]);
    assert.equal(M.upNext(d), 'squat-focus');
    log(d, '2026-12-08', 'squat-focus', [{ sets: [set(10, 8)] }]);
    assert.equal(M.upNext(d), 'hinge-focus');
  });
  test('up next skips archived programs and handles none', () => {
    const d = seed();
    d.programs['squat-focus'].archived = true;
    assert.equal(M.upNext(d), 'hinge-focus');
    d.programs = {};
    assert.equal(M.upNext(d), null);
  });
  test('last time follows the exercise across programs and skips empty or skipped entries', () => {
    const d = seed();
    log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8), set(12, 8)] }]);
    const later = log(d, '2026-12-05', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'hack-squat', sets: [set(20, 10)] }]);
    log(d, '2026-12-06', 'squat-focus', [{ skipped: true }]);
    const t = M.lastFor(d, 'hack-squat');
    assert.equal(t.session.id, later.id);
    assert.deepEqual(t.entry.sets, [set(20, 10)]);
    assert.equal(M.lastFor(d, 'hack-squat', later.id).session.date, '2026-12-01');
    assert.equal(M.lastFor(d, 'deadlift'), null);
  });
  test('default pick is last time’s choice in the slot, if still allowed', () => {
    const d = seed(), slot = d.programs['strength-and-carries'].slots[3];
    assert.equal(slot.exercise, 'leg-press');
    assert.equal(M.defaultPick(d, 'strength-and-carries', slot), 'leg-press');
    log(d, '2026-12-01', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'goblet-squat', sets: [set(16, 12)] }]);
    assert.equal(M.defaultPick(d, 'strength-and-carries', slot), 'goblet-squat');
    d.exercises['goblet-squat'].archived = true;
    assert.equal(M.defaultPick(d, 'strength-and-carries', slot), 'leg-press');
  });
  test('default pick ignores the session being edited and other programs', () => {
    const d = seed(), slot = d.programs['strength-and-carries'].slots[3];
    const s = log(d, '2026-12-01', 'strength-and-carries', [undefined, undefined, undefined, { ex: 'goblet-squat', sets: [set(16, 12)] }]);
    assert.equal(M.defaultPick(d, 'strength-and-carries', slot, s.id), 'leg-press');
  });
  test('a new session has one entry per slot with the planned number of sets', () => {
    const d = seed(), s = M.newSession(d, '2026-12-21', 'squat-focus');
    assert.equal(s.id, '2026-12-21_squat-focus');
    assert.equal(s.programName, 'Squat focus');
    assert.deepEqual(s.entries.map(e => [e.slot, e.exercise, e.sets.length]),
      [['s1', 'hack-squat', 4], ['s2', 'bench-press', 3], ['s3', 'barbell-row', 3], ['s4', 'walking-lunges', 3], ['s5', 'captains-chair-knee-raises', 3], ['s6', 'plank', 3]]);
    assert.ok(!M.sessionHasData(s));
  });
  test('opening a saved session adds entries for slots added since, and returns a copy', () => {
    const d = seed();
    const s = log(d, '2026-12-01', 'squat-focus', [{ sets: [set(10, 8)] }]);
    d.programs['squat-focus'].slots.push({ id: 's7', exercise: 'calf-raises', sets: 2, reps: '15', rest: '60 s', hint: '' });
    const o = M.openSession(d, '2026-12-01', 'squat-focus');
    assert.equal(o.entries.length, 7);
    assert.equal(o.entries[6].exercise, 'calf-raises');
    o.entries[0].note = 'changed';
    assert.equal(d.sessions[s.id].entries[0].note, '');
  });
  test('switching exercise keeps the typed sets', () => {
    const d = seed(), e = M.newSession(d, '2026-12-01', 'strength-and-carries').entries[3];
    e.sets[0] = set(100, 12);
    M.pickExercise(d, e, 'goblet-squat');
    assert.equal(e.exercise, 'goblet-squat'); assert.equal(e.name, 'Goblet squat');
    assert.deepEqual(e.sets[0], set(100, 12));
  });
});

describe('after upgrading version 1', () => {
  const d = M.upgradeV1(v1Fixture());
  test('settings and history-driven logic work after the upgrade', () => {
        assert.equal(M.upNext(d), 'hinge-focus');
    assert.equal(M.lastFor(d, 'hack-squat').session.date, '2026-12-17');
    assert.equal(M.lastFor(d, 'lat-pulldown').session.date, '2026-12-10');
    assert.equal(M.defaultPick(d, 'hinge-focus', d.programs['hinge-focus'].slots[0]), 'lat-pulldown');
    assert.equal(M.defaultPick(d, 'strength-and-carries', d.programs['strength-and-carries'].slots[0]), 'goblet-squat');
  });
});

describe('backups', () => {
  test('version 2 round trip', () => {
    const d = seed(), b = JSON.parse(JSON.stringify(M.backupOf(d, new Date('2026-12-21T10:00:00Z'))));
    assert.equal(b.schema, 2); assert.equal(b.exported, '2026-12-21T10:00:00.000Z');
    assert.deepEqual(M.readBackup(b), d);
  });
  test('version 1 files are upgraded', () => {
    const d = M.readBackup(v1Fixture());
    assert.equal(d.schema, 2);
    assert.ok(d.sessions['2026-12-17_squat-focus']);
  });
  test('other files are refused', () => {
    assert.throws(() => M.readBackup(null));
    assert.throws(() => M.readBackup({ app: 'other' }));
    assert.throws(() => M.readBackup({ app: 'gym-log', schema: 2, data: {} }));
    assert.throws(() => M.readBackup({ app: 'gym-log', version: 7 }));
  });
  test('merging replaces same ids and keeps the rest', () => {
    const a = seed(), b = seed();
    a.sessions.x = { id: 'x', date: '2026-01-01', program: 'squat-focus', entries: [] };
    b.sessions.y = { id: 'y', date: '2026-01-02', program: 'squat-focus', entries: [] };
    b.exercises.plank.name = 'Front plank';
    const m = M.mergeData(a, b);
    assert.deepEqual(Object.keys(m.sessions).sort(), ['x', 'y']);
    assert.equal(m.exercises.plank.name, 'Front plank');
    assert.equal(a.exercises.plank.name, 'Plank');
  });
});
