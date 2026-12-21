import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { SEED_EXERCISES, V1_NAMES } from '../js/seed.js';

const seed = () => M.seedData();
const set = (w, r) => ({ w, r });

/** A small version 1 data set covering the cases seen in real use. */
function v1Fixture() {
  const s = (id, name, sets, reps, rest, unit = 'reps', weighted = true) => ({ id, name, sets, reps, rest, unit, weighted });
  return {
    app: 'gym-log', version: 1, lastBackup: 1797000000000,
    program: { days: {
      A: { name: 'Squat focus', exercises: [
        s('a1', 'Hack squat', 4, '6–8', '2–3 min'),
        s('a5', "Captain's chair knee raises or reverse crunch", 3, '12', 'Straight into plank', 'reps', false),
        s('x1', 'Sled push', 3, '20 m', '90 s', 'm'),
      ] },
      B: { name: 'Hinge focus', exercises: [
        s('b3', 'Pull-ups or lat pulldown', 3, '8–10', '60–90 s'),
      ] },
      C: { name: 'Strength and carries', exercises: [
        s('c4', 'Leg press or goblet squat', 3, '12', '60–90 s'),
        s('c7', "Farmer's carry (per hand)", 3, '30–40 m', 'Straight into side plank', 'm'),
      ] },
    } },
    sessions: {
      '2026-12-07_A': { date: '2026-12-07', day: 'A', updated: 1797100000000, entries: {
        a1: { name: 'Front squat', sets: [set(40, 8), set(40, 8)], note: '' },
        a5: { name: 'Hanging knee raises', sets: [], note: 'Skipped' },
      } },
      '2026-12-10_B': { date: '2026-12-10', day: 'B', entries: {
        b3: { name: 'Pull-ups or lat pulldown', sets: [set(45, 10), set(45, 9)], note: 'Höj' },
      } },
      '2026-12-13_C': { date: '2026-12-13', day: 'C', entries: {
        c4: { name: 'Leg press or goblet squat', sets: [set(18, 12)], note: '' },
        c7: { name: "Farmer's carry (per hand)", sets: [set(24, null)], note: '' },
      } },
      '2026-12-17_A': { date: '2026-12-17', day: 'A', entries: {
        a1: { name: 'Hack squat', sets: [set(15, 8), set(15, 8)], note: '' },
        a5: { name: "Captain's chair knee raises or reverse crunch", sets: [set(null, null)], note: '' },
        x1: { name: 'Sled push', sets: [set(40, 20)], note: '' },
      } },
    },
  };
}

describe('seed data', () => {
  test('every exercise is valid', () => {
    const ids = new Set();
    for (const e of SEED_EXERCISES) {
      assert.ok(!ids.has(e.id), `duplicate id ${e.id}`); ids.add(e.id);
      assert.equal(e.id, M.slugify(e.name), `${e.id} matches its name`);
      assert.ok(M.PATTERNS.includes(e.pattern), `${e.id} pattern`);
      assert.ok(M.MEASURES.includes(e.measure), `${e.id} measure`);
      assert.ok(e.muscles.length > 0, `${e.id} has muscles`);
      for (const m of e.muscles) {
        assert.ok(M.MUSCLES.includes(m.muscle), `${e.id}: unknown muscle ${m.muscle}`);
        assert.ok(m.activation >= 1 && m.activation <= 5, `${e.id}: activation ${m.activation}`);
      }
    }
  });
  test('version 1 names point at bank exercises', () => {
    const ids = new Set(SEED_EXERCISES.map(e => e.id));
    for (const [name, m] of Object.entries(V1_NAMES)) {
      assert.ok(ids.has(m.slot), `${name} slot`); assert.ok(ids.has(m.log), `${name} log`);
    }
  });
  test('a new install has the three programs in order and the whole bank', () => {
    const d = seed();
    assert.deepEqual(M.programList(d).map(p => p.id), ['squat-focus', 'hinge-focus', 'strength-and-carries']);
    assert.equal(Object.keys(d.exercises).length, SEED_EXERCISES.length);
    assert.deepEqual(d.programs['squat-focus'].slots.map(s => s.exercise),
      ['hack-squat', 'bench-press', 'barbell-row', 'walking-lunges', 'captains-chair-knee-raises', 'plank']);
  });
});

describe('ids', () => {
  test('slugify', () => {
    assert.equal(M.slugify("Farmer's carry (per hand)"), 'farmers-carry-per-hand');
    assert.equal(M.slugify('  Hack   squat '), 'hack-squat');
    assert.equal(M.slugify('Böj & sträck'), 'boj-strack');
    assert.equal(M.slugify('!!!'), 'item');
  });
  test('uniqueId adds a number on a clash', () => {
    assert.equal(M.uniqueId('Plank', { plank: 1 }), 'plank-2');
    assert.equal(M.uniqueId('Plank', new Set(['plank', 'plank-2'])), 'plank-3');
    assert.equal(M.uniqueId('Plank', {}), 'plank');
  });
});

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
  test('entries are shown in slot order, then extras', () => {
    const d = seed(), s = M.newSession(d, '2026-12-01', 'squat-focus');
    s.entries.reverse();
    s.entries.push({ slot: null, exercise: 'calf-raises', name: 'Calf raises', sets: [], note: '', skipped: false });
    assert.deepEqual(M.orderedEntries(d, s).map(e => e.slot), ['s1', 's2', 's3', 's4', 's5', 's6', null]);
  });
  test('switching exercise keeps the typed sets', () => {
    const d = seed(), e = M.newSession(d, '2026-12-01', 'strength-and-carries').entries[3];
    e.sets[0] = set(100, 12);
    M.pickExercise(d, e, 'goblet-squat');
    assert.equal(e.exercise, 'goblet-squat'); assert.equal(e.name, 'Goblet squat');
    assert.deepEqual(e.sets[0], set(100, 12));
  });
});

describe('text', () => {
  const d = seed();
  test('summaries', () => {
    assert.equal(M.summarize({ sets: [set(55, 9), set(55, 7)] }, d.exercises['romanian-deadlift']), '55 kg × 9 / 7');
    assert.equal(M.summarize({ sets: [set(17.5, 8), set(20, 8)] }, d.exercises['overhead-press']), '17,5 / 20 kg × 8 / 8');
    assert.equal(M.summarize({ sets: [set(24, null), set(24, 30)] }, d.exercises['farmers-carry']), '24 kg/hand × – / 30 m');
    assert.equal(M.summarize({ sets: [set(null, 45), set(null, 40)] }, d.exercises.plank), '45 / 40 s');
    assert.equal(M.summarize({ sets: [set(null, null)] }, d.exercises.plank), '');
  });
  test('numbers', () => {
    assert.equal(M.parseNum('17,5'), 17.5); assert.equal(M.parseNum(' 20 '), 20);
    assert.equal(M.parseNum(''), null); assert.equal(M.parseNum('abc'), null);
    assert.equal(M.fmtNum(12.5), '12,5'); assert.equal(M.fmtNum(null), '');
  });
  test('rest seconds', () => {
    assert.equal(M.restSeconds('2–3 min'), 120); assert.equal(M.restSeconds('60–90 s'), 60);
    assert.equal(M.restSeconds('Straight into plank'), 0); assert.equal(M.restSeconds(''), 0);
  });
});

describe('upgrading version 1', () => {
  const d = M.upgradeV1(v1Fixture());

  test('days become programs with slots s1, s2…', () => {
    assert.deepEqual(M.programList(d).map(p => [p.id, p.name, p.order]),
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
  test('settings and history-driven logic work after the upgrade', () => {
    assert.equal(d.settings.lastBackup, 1797000000000);
    assert.equal(M.upNext(d), 'hinge-focus');
    assert.equal(M.lastFor(d, 'hack-squat').session.date, '2026-12-17');
    assert.equal(M.lastFor(d, 'lat-pulldown').session.date, '2026-12-10');
    assert.equal(M.defaultPick(d, 'hinge-focus', d.programs['hinge-focus'].slots[0]), 'lat-pulldown');
    assert.equal(M.defaultPick(d, 'strength-and-carries', d.programs['strength-and-carries'].slots[0]), 'goblet-squat');
  });
  test('farmer’s carry keeps its per-hand weight', () => {
    assert.equal(d.exercises['farmers-carry'].load, 'per-hand');
    assert.equal(M.summarize(d.sessions['2026-12-13_strength-and-carries'].entries[1], d.exercises['farmers-carry']), '24 kg/hand');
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
