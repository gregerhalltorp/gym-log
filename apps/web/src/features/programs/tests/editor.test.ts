import { describe, expect, test } from 'bun:test';
import * as E from '../editor';

const slot = (id: string, exercise = 'plank') => ({
  id,
  exercise,
  sets: 3,
  reps: '10',
  rest: '60 s',
  hint: '',
});
const program = (id: string, more: Partial<E.OwnProgram> = {}): E.OwnProgram => ({
  id,
  name: id,
  order: 0,
  archived: false,
  slots: [slot('s1'), slot('s2')],
  version: 1,
  logged: false,
  previous: null,
  ...more,
});
function draft(...programs: E.OwnProgram[]): E.Draft {
  const d: E.Draft = { programs: {}, saved: {} };
  E.takeIn(d, { programs });
  return d;
}

describe('the draft', () => {
  test('is changed until it’s as it was saved; archiving isn’t part of it', () => {
    const d = draft(program('a'));
    const a = d.programs['a']!;
    a.name = 'b';
    expect(E.isChanged(d, 'a')).toBe(true);
    a.name = 'a';
    a.archived = true;
    expect(E.isChanged(d, 'a')).toBe(false);
    a.slots[0]!.sets = 4;
    expect(E.isChanged(d, 'a')).toBe(true);
    expect(E.isChanged(d, 'gone')).toBe(false);
  });

  test('takes in what’s on the server, but keeps unsaved changes', () => {
    const d = draft(program('a'), program('b'), program('c'));
    d.programs['a']!.name = 'Mine';
    const id = E.addProgram(d.programs);
    E.takeIn(d, {
      programs: [program('a', { version: 5, archived: true }), program('b', { name: 'B' })],
    });
    expect(d.programs['a']).toMatchObject({ name: 'Mine', version: 5, archived: true });
    expect(d.saved['a']!.name).toBe('a');
    expect(Object.keys(d.programs)).toEqual(['a', 'b', id]);
    expect(d.programs['b']!.name).toBe('B');
  });

  test('a new program comes last, without a name', () => {
    const d = draft(program('a', { order: 3 }));
    const id = E.addProgram(d.programs);
    const other = E.addProgram(d.programs);
    expect([E.isNew(id), E.isNew('a'), id === other, E.isChanged(d, id)]).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(E.inOrder(d.programs).map((p) => p.id)).toEqual(['a', id, other]);
    expect(E.nameOf(d.programs[id]!)).toBe('New program');
  });
});

test('slots are added last, moved and removed', () => {
  const p = program('a');
  const id = E.addSlot(p, 'push-ups');
  const ids = () => p.slots.map((s) => s.id);
  expect(ids()).toEqual(['s1', 's2', id]);
  E.moveSlot(p, 2, -1);
  E.moveSlot(p, 0, -1); // already first
  expect(ids()).toEqual(['s1', id, 's2']);
  E.removeSlot(p, 0);
  expect(ids()).toEqual([id, 's2']);
});

test('an exercise that’s archived or gone says so', () => {
  const x = (archived: boolean) => ({ name: 'Plank', archived }) as never;
  const data = { exercises: { a: x(false), b: x(true) } };
  expect(['a', 'b', 'c'].map((id) => E.exerciseLabel(data, id))).toEqual([
    'Plank',
    'Plank (archived)',
    'c (archived)',
  ]);
});
