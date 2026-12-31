import { describe, expect, test } from 'bun:test';
import { CATALOGUE_VERSION, newData } from '@trana/core/catalogue';
import { exampleData } from '@trana/core/testing';
import { asRecords } from '../../scripts/as-records';
import { dataFrom, personsData } from '../person';
import { MemoryRecords } from '../records/memory';

const now = Date.UTC(2026, 11, 31);
async function saved(d = exampleData(), privacy?: number) {
  const records = new MemoryRecords();
  await records.save('u1', asRecords(d, privacy), now);
  return records;
}

describe('what’s read from the account', () => {
  test('exercises as they’ve made them, without notes; programs and limits', async () => {
    const d = newData();
    d.programs = exampleData().programs;
    d.programs['squat-focus']!.previous = { name: 'Old', slots: [], wish: 'private wish', at: 1 };
    d.exercises['hack-squat']!.feels = 'hurts';
    d.exercises['bench-press']!.notes = 'private';
    d.exercises['my-own'] = { ...d.exercises.plank!, id: 'my-own', notes: 'private too' };
    delete d.exercises.deadlift;
    d.limits = [{ on: { joint: 'knee' }, level: 'careful', note: 'fine once warm' }];
    const read = await personsData(await saved(d), 'u1');
    expect(read.exercises['hack-squat']!.feels).toBe('hurts');
    expect(read.exercises['my-own']).toBeDefined();
    expect(read.exercises.deadlift).toBeUndefined();
    expect(Object.keys(read.exercises).length).toBe(Object.keys(newData().exercises).length);
    expect(Object.keys(read.programs)).toEqual(Object.keys(d.programs));
    expect(read.limits).toEqual(d.limits);
    expect(JSON.stringify(read)).not.toContain('private');
  });

  test('never workouts, and nobody else’s', async () => {
    const records = await saved();
    const asked: string[] = [];
    const { read } = records;
    records.read = (user, kinds) => {
      asked.push(user, ...kinds);
      return read.call(records, user, kinds);
    };
    await personsData(records, 'u1');
    expect(asked).toEqual(['u1', 'exercise', 'limit', 'program', 'settings']);
    await expect(personsData(records, 'u2')).rejects.toThrow('privacy'); // has nothing
  });

  test('only with a yes to the notice there is now, and not from a deleted account', async () => {
    await expect(personsData(await saved(exampleData(), 1), 'u1')).rejects.toThrow('privacy');
    const records = await saved();
    await records.remove('u1');
    await expect(personsData(records, 'u1')).rejects.toThrow('login');
  });

  test('an app with an older catalogue isn’t offered what it doesn’t have', () => {
    expect(dataFrom([], 1).exercises['pogo-jumps']).toBeUndefined();
    expect(dataFrom([], CATALOGUE_VERSION).exercises['pogo-jumps']).toBeDefined();
  });
});
