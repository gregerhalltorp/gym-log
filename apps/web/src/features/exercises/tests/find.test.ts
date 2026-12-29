import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Pattern } from '@trana/core/types';
import { emptyQuery, find, possibleAt } from '../find';

const bank = exampleData().exercises;
const ids = (q: Partial<ReturnType<typeof emptyQuery>>) =>
  find(bank, { ...emptyQuery(), ...q }).map((x) => x.id);

describe('finding exercises', () => {
  test('by words in the name, in any order, or by main muscle', () => {
    expect(ids({ text: 'squat bul' })).toEqual([
      'bodyweight-bulgarian-split-squat',
      'bulgarian-split-squat',
    ]);
    expect(ids({ text: 'biceps' })).toContain('hammer-curl');
    expect(ids({ text: 'pull ups' })).toContain('pull-ups');
    expect(ids({ text: 'xyz' })).toEqual([]);
  });
  test('by movement and place', () => {
    expect(ids({ pattern: 'squat', place: 'nothing' })).toEqual([
      'bodyweight-squat',
      'pistol-squat',
    ]);
    expect(ids({ pattern: 'squat', place: 'small' })).toContain('goblet-squat');
    expect(ids({ pattern: 'squat', place: 'small' })).not.toContain('hack-squat');
  });
  test('unknown equipment only shows in a full gym', () => {
    expect([possibleAt({}, 'any'), possibleAt({}, 'small'), possibleAt({}, 'nothing')]).toEqual([
      true,
      false,
      false,
    ]);
  });
  test('archived exercises only when asked for', () => {
    const some = exampleData().exercises;
    const q = { ...emptyQuery(), text: 'hanging knee' };
    expect(find(some, q).length).toBe(1);
    some['hanging-knee-raises']!.archived = true;
    expect(find(some, q).length).toBe(0);
    expect(find(some, q, { includeArchived: true }).length).toBe(1);
  });
  test('there is something without equipment for every movement except vertical pull and carry', () => {
    const none = (
      [
        'squat',
        'lunge',
        'hinge',
        'horizontal-push',
        'vertical-push',
        'trunk-flexion',
        'anti-extension',
        'anti-rotation',
        'anti-lateral-flexion',
        'rotation',
        'jump',
      ] as Pattern[]
    ).filter((pattern) => !ids({ pattern, place: 'nothing' }).length);
    expect(none).toEqual([]);
  });
});
