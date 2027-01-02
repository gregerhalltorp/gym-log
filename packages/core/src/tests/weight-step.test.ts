import { expect, test } from 'bun:test';
import { catalogue } from '../catalogue';
import { weightStep } from '../weight-step';

const x = (id: string) => catalogue().find((e) => e.id === id)!;

test('5 kg for bars and leg machines, 2.5 for the rest', () => {
  const steps = (ids: string[]) => ids.map((id) => weightStep(x(id)));
  expect(steps(['bench-press', 'deadlift', 'trap-bar-deadlift', 'barbell-curl'])).toEqual([
    5, 5, 5, 5,
  ]);
  expect(steps(['leg-press', 'hack-squat', 'leg-extension', 'seated-calf-raise'])).toEqual([
    5, 5, 5, 5,
  ]);
  expect(steps(['machine-chest-press', 'lat-pulldown', 'dumbbell-curl', 'goblet-squat'])).toEqual([
    2.5, 2.5, 2.5, 2.5,
  ]);
});
test('what the person has chosen comes first', () => {
  expect(weightStep({ ...x('bench-press'), step: 1.25 })).toBe(1.25);
});
test('an exercise that says little gets 2.5', () => {
  expect(weightStep({ ...x('bench-press'), equipment: undefined, muscles: [] })).toBe(2.5);
});
