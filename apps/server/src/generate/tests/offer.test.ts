import { describe, expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import type { Data, Equipment } from '@trana/core/types';
import { asRecords } from '../../../scripts/as-records';
import type { StoredRecord } from '../../api/schemas';
import { dataFrom } from '../../person';
import { offer } from '../offer';

const ids = (d: Data, equipment: 'gym' | Equipment[] = 'gym', level: 1 | 2 | 3 = 3) =>
  offer(d, { equipment, level }).exercises.map((o) => o.exercise.id);

describe('offer', () => {
  test('a full gym and no limits: everything that comes with the app', () => {
    const d = newData();
    const o = offer(d, { equipment: 'gym', level: 3 });
    expect(o.exercises.length).toBe(Object.keys(d.exercises).length);
    expect(o.gaps).toEqual([]);
  });
  test('only what the equipment allows', () => {
    const some = ids(newData(), ['dumbbells', 'bench']);
    expect(some).toContain('incline-dumbbell-press');
    expect(some).toContain('push-ups'); // needs nothing
    expect(some).not.toContain('bench-press'); // needs a barbell too
  });
  test('says which movements are missing without equipment', () => {
    const { gaps } = offer(newData(), { equipment: [], level: 3 });
    expect(gaps.filter((g) => g.left === 0).map((g) => g.movement)).toEqual([
      'horizontal pulls (rows)',
      'vertical pulls (pull-ups, pulldowns)',
    ]);
  });
  test('advanced exercises aren’t for beginners, except what the person says works', () => {
    const d = newData();
    const hard = Object.values(d.exercises).find((x) => x.level === 3)!.id;
    expect(ids(d, 'gym', 1)).not.toContain(hard);
    expect(ids(d, 'gym', 2)).toContain(hard); // one step above is allowed
    d.exercises[hard]!.feels = 'works';
    expect(ids(d, 'gym', 1)).toContain(hard);
  });
  test('limits: avoid is left out, careful is marked with the reason', () => {
    const d = newData();
    d.limits = [
      { on: { position: 'hanging' }, level: 'avoid', note: '' },
      { on: { position: 'bent-forward' }, level: 'careful', note: '' },
    ];
    d.exercises['bench-press']!.feels = 'hurts';
    const o = offer(d, { equipment: 'gym', level: 3 });
    const of = (id: string) => o.exercises.find((x) => x.exercise.id === id);
    expect(of('pull-ups')).toBeUndefined();
    expect(of('bench-press')).toBeUndefined();
    expect(of('barbell-row')!.careful).toBe('bent forward');
    expect(of('barbell-row')!.late).toBe(true);
    expect(of('hack-squat')).toMatchObject({ careful: '', late: false });
  });
  test('avoiding a joint keeps moderate strain, marked, without having to come late', () => {
    const d = newData();
    d.limits = [{ on: { joint: 'shoulder' }, level: 'avoid', note: '' }];
    const o = offer(d, { equipment: 'gym', level: 3 });
    expect(o.exercises.find((x) => x.exercise.id === 'seated-cable-row')).toMatchObject({
      careful: 'some strain on the shoulder',
      late: false,
    });
    expect(o.exercises.some((x) => x.exercise.joints!.shoulder === 3)).toBe(false);
  });
  test('archived exercises and ones without muscles aren’t offered', () => {
    const d = newData();
    d.exercises['plank']!.archived = true;
    d.exercises['dead-bug']!.muscles = [];
    expect(ids(d)).not.toContain('plank');
    expect(ids(d)).not.toContain('dead-bug');
  });
});

test('what the app sends is enough to offer the same', () => {
  const d = newData();
  d.exercises['hack-squat']!.feels = 'hurts';
  delete d.exercises['deadlift'];
  d.limits = [{ on: { joint: 'knee' }, level: 'avoid', note: '' }];
  const ids = (x: typeof d) =>
    offer(x, { equipment: 'gym', level: 2 })
      .exercises.map((o) => o.exercise.id)
      .sort();
  expect(ids(dataFrom(asRecords(d) as unknown as StoredRecord[], d.catalogue ?? 0))).toEqual(
    ids(d),
  );
});
