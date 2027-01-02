import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Program } from '@trana/core/types';
import * as P from '../programs';

const program = (id: string, more: Partial<Program> = {}): Program => ({
  id,
  name: id,
  order: 0,
  archived: false,
  slots: [{ id: 's1', exercise: 'plank', sets: 3, reps: '45 s', rest: '60 s', hint: '' }],
  ...more,
});
const own = (...programs: Program[]): P.OwnPrograms =>
  new Map(programs.map((p, i) => [p.id, { version: i + 1, program: p }]));
const slot = (id: string | null, exercise = 'plank') => ({
  id,
  exercise,
  sets: 3,
  reps: '10',
  rest: '',
  hint: '',
});

test('listed: in order, with whether they’ve been done and the last change asked for', () => {
  const previous = { name: 'Old', slots: [], wish: 'shorter', at: 5 };
  const all = own(program('b', { order: 2, archived: true }), program('a', { order: 1, previous }));
  const { programs } = P.listed(all, { x: { program: 'b' } as never });
  expect(programs.map((p) => [p.id, p.version, p.logged, p.archived, p.previous])).toEqual([
    ['a', 2, false, false, { wish: 'shorter', at: 5 }],
    ['b', 1, true, true, null],
  ]);
});

describe('new programs', () => {
  test('come last, with ids nobody has had', () => {
    const { fresh, archived } = P.create(
      own(program('legs', { order: 4 })),
      new Set(['legs', 'arms']),
      {
        programs: [
          { name: ' Arms ', slots: [slot(null), slot(null)] },
          { name: '', slots: [] },
          { name: 'Arms', slots: [], order: 1 },
        ],
        archiveOthers: false,
      },
    );
    expect(fresh.map((p) => [p.id, p.name, p.order, p.slots.map((s) => s.id)])).toEqual([
      ['arms-2', 'Arms', 5, ['s1', 's2']],
      ['new-program', 'New program', 6, []],
      ['arms-3', 'Arms', 1, []],
    ]);
    expect(archived).toEqual([]);
  });
  test('the others can be put away', () => {
    const { archived } = P.create(own(program('a'), program('b', { archived: true })), new Set(), {
      programs: [{ name: 'C', slots: [] }],
      archiveOthers: true,
    });
    expect(archived).toEqual([program('a', { archived: true })]);
  });
});

describe('a change', () => {
  test('new slots get ids that no slot in the program has had', () => {
    const before = program('a', { slots: [slot('s1'), slot('s7')] as Program['slots'] });
    const after = P.edit(before, { name: 'B', slots: [slot(null), slot('s1')], version: 1 }, 9);
    expect(after.slots.map((s) => s.id)).toEqual(['s8', 's1']);
    expect([after.id, after.name, 'previous' in after]).toEqual(['a', 'B', false]);
  });
  test('that was asked for can be gone back from, or kept; an ordinary one doesn’t lose that', () => {
    const asked = P.edit(program('a'), { name: 'B', slots: [], version: 1, wish: 'shorter' }, 9);
    expect(asked.previous).toMatchObject({ name: 'a', wish: 'shorter', at: 9 });
    const edited = P.edit(asked, { name: 'C', slots: [], version: 2 }, 10);
    expect(P.settle(edited, true)).toEqual(program('a'));
    expect(P.settle(edited, false)).toEqual(program('a', { name: 'C', slots: [] }));
  });
  test('exercises have to exist, but one that was deleted can stay', () => {
    const { exercises } = exampleData();
    const slots = [slot('s1'), slot(null, 'gone')];
    expect(P.unknownExercise(slots, exercises)).toBe('gone');
    expect(P.unknownExercise([slot(null)], exercises)).toBeUndefined();
    const had = program('a', { slots: [slot('s2', 'gone')] as Program['slots'] });
    expect(P.unknownExercise(slots, exercises, had)).toBeUndefined();
  });
});
