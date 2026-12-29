import { expect, test } from 'bun:test';
import { newData } from '../../catalogue';
import { restSeconds } from '../../format';
import { answer, exampleData, slot } from '../../testing';
import { restText, toPrograms } from '../to-programs';

test('ordinary programs, written the way the app writes them', () => {
  const a = answer([
    'Lower',
    [
      slot('hack-squat', 4, 6, 8, 120),
      slot('walking-lunges', 3, 10),
      slot('side-plank', 2, 30, 30, 0),
      slot('farmers-carry', 3, 30, 40, 0),
    ],
  ]);
  const [p] = toPrograms(newData(), a);
  expect(p).toMatchObject({ id: 'lower', name: 'Lower', order: 0, archived: false });
  expect(p!.slots.map((s) => [s.id, s.sets, s.reps, s.rest])).toEqual([
    ['s1', 4, '6–8', '2 min'],
    ['s2', 3, '10 per leg', '90 s'],
    ['s3', 2, '30 s per side', "Straight into farmer's carry"],
    ['s4', 3, '30–40 m', ''],
  ]);
});
test('names that are taken get another id, and new programs come last', () => {
  const ps = toPrograms(
    exampleData(),
    answer(['Squat focus', [slot('plank', 3, 30)]], ['Squat focus', [slot('plank', 3, 30)]]),
  );
  expect(ps.map((p) => [p.id, p.order])).toEqual([
    ['squat-focus-2', 3],
    ['squat-focus-3', 4],
  ]);
});
test('the rest timer reads back what was meant', () => {
  for (const s of [30, 60, 90, 120, 150, 180]) expect(restSeconds(restText(s, undefined))).toBe(s);
});
test('exercises deleted since are left out, also as the next one', () => {
  const d = newData();
  delete d.exercises['bench-press'];
  const slots = [slot('side-plank', 2, 30, 30, 0), slot('bench-press'), slot('plank', 3, 30)];
  const [p] = toPrograms(d, answer(['A', slots]));
  expect(p!.slots.map((s) => [s.id, s.exercise, s.rest])).toEqual([
    ['s1', 'side-plank', 'Straight into plank'],
    ['s2', 'plank', '90 s'],
  ]);
});
