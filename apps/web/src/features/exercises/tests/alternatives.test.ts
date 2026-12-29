import { describe, test } from 'bun:test';
import assert from 'node:assert/strict';
import { mainMuscles } from '@trana/core/muscle-load';
import { exampleData } from '@trana/core/testing';
import * as A from '../alternatives';

/** The first 27 exercises: the ones the table in docs/data-model.md covers. */
function seed() {
  const d = exampleData();
  d.exercises = Object.fromEntries(Object.entries(d.exercises).slice(0, 27));
  return d;
}

describe('alternatives', () => {
  test('match the table in docs/data-model.md', () => {
    const d = seed();
    const alt = (id: string) => A.alternatives(d, id).map((a) => [a.id, a.similarity]);
    assert.deepEqual(alt('hack-squat'), [
      ['leg-press', 1],
      ['goblet-squat', 0.93],
    ]);
    assert.deepEqual(alt('walking-lunges'), [['bulgarian-split-squat', 0.95]]);
    assert.deepEqual(alt('bench-press'), [['incline-dumbbell-press', 0.98]]);
    assert.deepEqual(alt('barbell-row'), [
      ['dumbbell-row', 0.96],
      ['seated-cable-row', 0.96],
    ]);
    assert.deepEqual(alt('pull-ups'), [['lat-pulldown', 0.95]]);
    assert.deepEqual(alt('deadlift'), [['trap-bar-deadlift', 0.93]]);
    assert.deepEqual(alt('captains-chair-knee-raises'), [
      ['lying-leg-raises', 0.99],
      ['reverse-crunch', 0.98],
    ]);
    assert.deepEqual(alt('dead-bug'), [['ab-wheel', 0.92]]);
    for (const id of [
      'overhead-press',
      'romanian-deadlift',
      'calf-raises',
      'plank',
      'side-plank',
      'pallof-press',
      'farmers-carry',
    ])
      assert.deepEqual(alt(id), [], id);
  });
  test('are mutual, in the whole catalogue', () => {
    const d = exampleData();
    for (const [id, e] of Object.entries(d.exercises)) if (e.archived) delete d.exercises[id];
    for (const e of Object.values(d.exercises))
      for (const a of A.alternatives(d, e.id))
        assert.ok(
          A.alternatives(d, a.id).some((b) => b.id === e.id),
          `${e.id} <-> ${a.id}`,
        );
  });
  test('are marked softer or harder', () => {
    const d = seed();
    const dir = Object.fromEntries(
      A.alternatives(d, 'captains-chair-knee-raises').map((a) => [a.id, a.direction]),
    );
    assert.deepEqual(dir, { 'lying-leg-raises': 'harder', 'reverse-crunch': 'softer' });
    assert.equal(
      A.alternatives(d, 'hack-squat').find((a) => a.id === 'leg-press')!.direction,
      'similar',
    );
  });
  test('need the same movement pattern', () => {
    const d = seed();
    assert.ok(
      A.similarity(d.exercises['lat-pulldown'], d.exercises['dumbbell-row']) >=
        A.SIMILARITY_THRESHOLD,
    );
    assert.ok(!A.alternatives(d, 'dumbbell-row').some((a) => a.id === 'lat-pulldown'));
  });
  test('leave out archived exercises and exercises with no pattern', () => {
    const d = seed();
    d.exercises['hanging-knee-raises'].archived = true;
    assert.ok(
      !A.alternatives(d, 'captains-chair-knee-raises', 0.5).some(
        (a) => a.id === 'hanging-knee-raises',
      ),
    );
    d.exercises['lying-leg-raises'].pattern = null;
    assert.ok(
      !A.alternatives(d, 'captains-chair-knee-raises').some((a) => a.id === 'lying-leg-raises'),
    );
    assert.deepEqual(A.alternatives(d, 'lying-leg-raises'), []);
  });
  test('leave out exercises that hurt', () => {
    const d = seed();
    d.exercises['leg-press'].feels = 'hurts';
    assert.deepEqual(
      A.alternatives(d, 'hack-squat').map((a) => a.id),
      ['goblet-squat'],
    );
  });
  test('similarity is symmetric and 1 for identical profiles', () => {
    const d = seed();
    const a = d.exercises['bench-press'];
    const b = d.exercises['overhead-press'];
    assert.equal(A.similarity(a, b), A.similarity(b, a));
    assert.equal(A.similarity(a, a), 1);
    assert.equal(A.similarity(a, { muscles: [] }), 0);
  });
  test('main muscles are those at 4–5, else the hardest worked', () => {
    const d = seed();
    assert.deepEqual(mainMuscles(d.exercises['captains-chair-knee-raises']).sort(), [
      'abs',
      'hip-flexors',
    ]);
    assert.deepEqual(mainMuscles(d.exercises['reverse-crunch']), ['abs']);
    assert.deepEqual(mainMuscles({ muscles: [] }), []);
  });
});
