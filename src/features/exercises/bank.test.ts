import { test, describe, expect } from 'bun:test';
import * as B from './bank';
import { clone } from '@shared/data';
import { seedData } from '@shared/upgrade';

const form = (): B.BankForm => clone(seedData().exercises);

describe('exercise bank editor', () => {
  test('new exercises get an id from their final name on save', () => {
    const f = form();
    const a = B.addExercise(f, 1), b = B.addExercise(f, 2);
    f[a]!.name = 'Cable crunch';
    f[b]!.name = 'Hack squat'; // the name is taken
    const { exercises, renamed } = B.finish(f);
    expect(renamed).toEqual({ [a]: 'cable-crunch', [b]: 'hack-squat-2' });
    expect(exercises['cable-crunch']).toMatchObject({ id: 'cable-crunch', name: 'Cable crunch', pattern: null });
    expect('_new' in exercises['cable-crunch']!).toBe(false);
    expect(exercises[a]).toBeUndefined();
    expect(exercises['hack-squat']!.name).toBe('Hack squat');
  });

  test('a new exercise left unnamed still gets an id', () => {
    const f = form(), a = B.addExercise(f, 3);
    f[a]!.name = '';
    expect(B.finish(f).renamed[a]).toBe('exercise');
  });

  test('muscles: add the first free one at 3; remove by position', () => {
    const f = form(), x = f['plank']!;
    const before = x.muscles.length;
    B.addMuscle(x);
    expect(x.muscles.length).toBe(before + 1);
    expect(x.muscles.at(-1)!.activation).toBe(3);
    expect(x.muscles.filter(m => m.muscle === x.muscles.at(-1)!.muscle).length).toBe(1);
    B.removeMuscle(x, 0);
    expect(x.muscles.length).toBe(before);
  });

  test('in use: in a program or a logged session', () => {
    const d = seedData();
    expect(B.inUse(d, 'hack-squat')).toBe(true); // in a program
    expect(B.inUse(d, 'goblet-squat')).toBe(false);
    d.sessions['2026-12-01_x'] = { id: '2026-12-01_x', date: '2026-12-01', program: 'x', programName: '', entries: [
      { slot: null, exercise: 'goblet-squat', name: 'Goblet squat', note: '', skipped: false, sets: [] }] };
    expect(B.inUse(d, 'goblet-squat')).toBe(true);
  });

  test('alternatives come from the draft, so edits show at once', () => {
    const f = form();
    expect(B.alternativeNames(f, 'hack-squat').map(a => a.name)).toContain('Leg press');
    f['leg-press']!.pattern = 'hinge';
    expect(B.alternativeNames(f, 'hack-squat').map(a => a.name)).not.toContain('Leg press');
  });

  test('picker lists every exercise, archived ones marked', () => {
    const f = form();
    f['plank']!.archived = true;
    expect(B.exerciseChoices(f).find(c => c.id === 'plank')!.label).toBe('Plank (archived)');
    expect(B.exerciseChoices(f).length).toBe(Object.keys(f).length);
  });
});
