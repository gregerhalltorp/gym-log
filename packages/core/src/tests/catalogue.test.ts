import { describe, expect, test } from 'bun:test';
import { applyCatalogue, CATALOGUE_VERSION, catalogue, fillFields } from '../catalogue';
import { clone, EQUIPMENT, JOINTS, MEASURES, MUSCLES, PATTERNS, POSITIONS, slugify } from '../data';
import { exampleData } from '../testing';
import type { Data } from '../types';

/** Data from before there was a catalogue: the first exercises only, without the newer fields. */
function olderData(): Data {
  const d = exampleData();
  const first = Object.keys(d.exercises).slice(0, 27);
  delete d.catalogue;
  d.exercises = Object.fromEntries(
    first.map((id) => {
      const { joints, positions, equipment, unilateral, level, ...old } = d.exercises[id]!;
      return [id, old];
    }),
  );
  return d;
}

describe('catalogue', () => {
  test('every line uses known values', () => {
    const all = catalogue();
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    for (const e of all) {
      expect(e.id).toBe(slugify(e.name));
      expect(PATTERNS).toContain(e.pattern!);
      expect(MEASURES).toContain(e.measure);
      expect(e.muscles.length, e.id).toBeGreaterThan(0);
      for (const m of e.muscles) {
        expect(MUSCLES).toContain(m.muscle);
        expect([2, 3, 4, 5]).toContain(m.activation);
      }
      for (const [j, s] of Object.entries(e.joints!)) {
        expect(JOINTS as readonly string[]).toContain(j);
        expect([1, 2, 3]).toContain(s);
      }
      for (const x of e.equipment!) expect(EQUIPMENT).toContain(x);
      for (const p of e.positions!) expect(POSITIONS).toContain(p);
      expect([1, 2, 3]).toContain(e.level!);
      expect(typeof e.unilateral).toBe('boolean');
    }
  });

  test('nothing is preset for a person: hidden, marked or noted', () => {
    for (const e of catalogue())
      expect([e.id, e.archived, e.feels, e.notes]).toEqual([e.id, false, undefined, '']);
  });

  test('older data gets the new exercises and fields; what you had is left alone', () => {
    const old = olderData();
    old.exercises['bench-press']!.name = 'My bench';
    old.exercises['bench-press']!.muscles = [{ muscle: 'chest', activation: 1 }];
    old.exercises['dips'] = { ...clone(old.exercises['plank']!), id: 'dips', name: 'Dips my way' }; // same id as a new one
    delete old.exercises['leg-press'];
    old.exercises['hanging-knee-raises']!.archived = true;
    const copy = clone(old);
    const now = applyCatalogue(old);
    expect(old).toEqual(copy); // not changed in place
    expect(now.catalogue).toBe(CATALOGUE_VERSION);
    expect(now.exercises['push-ups']!.equipment).toEqual([]);
    expect(now.exercises['hanging-knee-raises']!.archived).toBe(true); // hidden by the person: stays hidden
    expect(now.exercises['bench-press']).toMatchObject({
      name: 'My bench',
      muscles: [{ muscle: 'chest', activation: 1 }],
      equipment: ['barbell', 'rack', 'bench'],
    });
    expect(now.exercises['dips']!.name).toBe('Dips my way');
    expect(now.exercises['leg-press']).toBeUndefined(); // deleted stays deleted
    expect(now.programs).toEqual(old.programs);
  });

  test('data with an earlier version gets only what is newer', () => {
    const d = exampleData();
    d.catalogue = 1;
    delete d.exercises['push-ups']; // came with version 1, deleted since
    delete d.exercises['pogo-jumps']; // comes with version 2
    const now = applyCatalogue(d);
    expect([now.exercises['push-ups'], now.exercises['pogo-jumps']?.name, now.catalogue]).toEqual([
      undefined,
      'Pogo jumps',
      CATALOGUE_VERSION,
    ]);
  });

  test('jumps can be ruled out, and never count as training a muscle hard', () => {
    const jumps = catalogue().filter((e) => e.pattern === 'jump');
    expect(jumps.length).toBeGreaterThan(0);
    for (const e of jumps) {
      expect(e.positions, e.id).toContain('jumping');
      expect(Math.max(...e.muscles.map((m) => m.activation)), e.id).toBeLessThanOrEqual(3);
    }
  });

  test('up-to-date data is returned as it is, so exercises deleted later stay deleted', () => {
    const d = exampleData();
    delete d.exercises['push-ups'];
    expect(applyCatalogue(d)).toBe(d);
  });

  test('filling in never replaces a value', () => {
    const d = olderData();
    d.exercises['plank']!.equipment = ['ball'];
    fillFields(d.exercises);
    expect(d.exercises['plank']!.equipment).toEqual(['ball']);
    expect(d.exercises['plank']!.level).toBe(1);
  });
});
