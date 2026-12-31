import { describe, expect, test } from 'bun:test';
import { clone } from '@trana/core/data';
import { exampleData } from '@trana/core/testing';
import * as B from '../bank';

const form = (): B.BankForm => clone(exampleData().exercises);

describe('exercise bank editor', () => {
  test('new exercises get an id from their final name on save', () => {
    const f = form();
    const a = B.addExercise(f, 1);
    const b = B.addExercise(f, 2);
    f[a]!.name = 'Belt squat';
    f[b]!.name = 'Hack squat'; // the name is taken
    const { exercises, renamed } = B.finish(f);
    expect(renamed).toEqual({ [a]: 'belt-squat', [b]: 'hack-squat-2' });
    expect(exercises['belt-squat']).toMatchObject({
      id: 'belt-squat',
      name: 'Belt squat',
      pattern: null,
    });
    expect('_new' in exercises['belt-squat']!).toBe(false);
    expect(exercises[a]).toBeUndefined();
    expect(exercises['hack-squat']!.name).toBe('Hack squat');
  });

  test('a new exercise left unnamed still gets an id', () => {
    const f = form();
    const a = B.addExercise(f, 3);
    f[a]!.name = '';
    expect(B.finish(f).renamed[a]).toBe('exercise');
  });

  test('muscles: add the first free one at 3; remove by position', () => {
    const f = form();
    const x = f['plank']!;
    const before = x.muscles.length;
    B.addMuscle(x);
    expect(x.muscles.length).toBe(before + 1);
    expect(x.muscles.at(-1)!.activation).toBe(3);
    expect(x.muscles.filter((m) => m.muscle === x.muscles.at(-1)!.muscle).length).toBe(1);
    B.removeMuscle(x, 0);
    expect(x.muscles.length).toBe(before);
  });

  test('in use: in a program or a logged session', () => {
    const d = exampleData();
    expect(B.inUse(d, 'hack-squat')).toBe(true); // in a program
    expect(B.inUse(d, 'goblet-squat')).toBe(false);
    d.sessions['2026-12-01_x'] = {
      id: '2026-12-01_x',
      date: '2026-12-01',
      started: 0,
      program: 'x',
      programName: '',
      entries: [
        {
          slot: null,
          exercise: 'goblet-squat',
          name: 'Goblet squat',
          note: '',
          skipped: false,
          sets: [],
        },
      ],
    };
    expect(B.inUse(d, 'goblet-squat')).toBe(true);
  });

  test('alternatives come from the draft, so edits show at once', () => {
    const f = form();
    expect(B.alternativeNames(f, 'hack-squat').map((a) => a.name)).toContain('Leg press');
    f['leg-press']!.pattern = 'hinge';
    expect(B.alternativeNames(f, 'hack-squat').map((a) => a.name)).not.toContain('Leg press');
  });

  test('equipment and positions switch on and off; a joint can be taken off', () => {
    expect(B.toggled(undefined, 'bench')).toEqual(['bench']);
    expect(B.toggled(['bench', 'rack'], 'bench')).toEqual(['rack']);
    const x = form()['bench-press']!;
    B.setStrain(x, 'shoulder', 3);
    B.setStrain(x, 'wrist', null);
    expect([x.joints!.shoulder, 'wrist' in x.joints!]).toEqual([3, false]);
  });
});
