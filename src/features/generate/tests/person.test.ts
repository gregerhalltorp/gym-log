import { test, describe, expect } from 'bun:test';
import { dataOf, personOf } from '../person';
import { offer } from '../offer';
import { applyCatalogue, newData } from '@shared/catalogue';

describe('what the server gets to know', () => {
  test('nothing but the version for someone who has changed nothing', () => {
    expect(personOf(newData())).toEqual({ catalogue: 2, exercises: [], removed: [], limits: [] });
  });
  test('own exercises, marks and deleted ones; never notes', () => {
    const d = newData();
    d.exercises['hack-squat']!.feels = 'hurts';
    d.exercises['bench-press']!.notes = 'private';
    d.exercises['my-own'] = { ...d.exercises['plank']!, id: 'my-own', name: 'My own', notes: 'private too' };
    delete d.exercises['burpees'];
    delete d.exercises['deadlift'];
    const p = personOf(d);
    expect(p.exercises.map(e => e.id)).toEqual(['hack-squat', 'my-own']);
    expect(p.removed).toEqual(['deadlift']);
    expect(JSON.stringify(p)).not.toContain('private');
  });
  test('the server offers the same as the app would', () => {
    const d = newData();
    d.exercises['hack-squat']!.feels = 'hurts';
    delete d.exercises['deadlift'];
    d.limits = [{ on: { joint: 'knee' }, level: 'avoid', note: '' }];
    const ids = (x: typeof d) => offer(x, { equipment: 'gym', level: 2 }).exercises.map(o => o.exercise.id).sort();
    expect(ids(dataOf(JSON.parse(JSON.stringify(personOf(d)))))).toEqual(ids(d));
  });
  test('an app with an older catalogue isn’t offered what it doesn’t have', () => {
    const d = newData();
    for (const e of Object.values(d.exercises)) if (e.pattern === 'jump') delete d.exercises[e.id];
    d.catalogue = 1;
    expect(personOf(d).removed).toEqual([]);
    expect(dataOf(personOf(d)).exercises['pogo-jumps']).toBeUndefined();
    expect(applyCatalogue(d).exercises['pogo-jumps']).toBeDefined();
  });
});
