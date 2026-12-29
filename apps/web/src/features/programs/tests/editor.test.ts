import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import * as E from '../editor';

const form = () => E.toForm(exampleData().programs);
const slotIds = (p: E.ProgramForm) => p.slots.map((s) => s.id);

describe('programs editor', () => {
  test('sets are text while editing and whole numbers of at least 1 when saved', () => {
    const f = form();
    const p = f['squat-focus']!;
    expect(p.slots[0]!.sets).toBe('4');
    p.slots[0]!.sets = '';
    p.slots[1]!.sets = '5';
    p.slots[2]!.sets = '2,5';
    const out = E.fromForm(p);
    expect(out.slots.slice(0, 3).map((s) => s.sets)).toEqual([1, 5, 2]);
    expect(out.name).toBe('Squat focus');
  });

  test('a new program goes after the others, with a unique id', () => {
    const f = form();
    const a = E.addProgram(f);
    const b = E.addProgram(f);
    expect([a, b]).toEqual(['new-program', 'new-program-2']);
    expect(
      E.programTabs(f)
        .map((p) => p.id)
        .slice(-2),
    ).toEqual([a, b]);
  });

  test('a new slot gets the next free id and defaults', () => {
    const f = form();
    const p = f['squat-focus']!;
    E.removeSlot(p, 1); // s2 is free again
    E.addSlot(p, 'plank');
    expect(p.slots.at(-1)).toEqual({
      id: 's2',
      exercise: 'plank',
      sets: '3',
      reps: '10',
      rest: '60–90 s',
      hint: '',
    });
  });

  test('moving slots stops at the ends', () => {
    const p = form()['squat-focus']!;
    const start = slotIds(p);
    E.moveSlot(p, 0, -1);
    expect(slotIds(p)).toEqual(start);
    E.moveSlot(p, 0, 1);
    expect(slotIds(p).slice(0, 2)).toEqual([start[1], start[0]]);
    E.moveSlot(p, p.slots.length - 1, 1);
    expect(slotIds(p).length).toBe(start.length);
  });

  test('typing something and taking it back is no change', () => {
    const d: E.Draft = { programs: form(), saved: form() };
    const p = d.programs['squat-focus']!;
    p.name = 'Legs';
    expect(E.isChanged(d, 'squat-focus')).toBe(true);
    p.name = 'Squat focus';
    expect(E.isChanged(d, 'squat-focus')).toBe(false);
  });

  test('catching up: what happened elsewhere shows, and unsaved changes are kept', () => {
    const d: E.Draft = { programs: form(), saved: form() };
    const now = exampleData().programs;
    d.programs['squat-focus']!.name = 'Legs';
    const mine = E.addProgram(d.programs);
    now['squat-focus']!.archived = true;
    now['hinge-focus']!.name = 'Hinge';
    delete now['strength-and-carries'];
    now['upper'] = { id: 'upper', name: 'Upper', order: 9, archived: false, slots: [] };
    E.catchUp(d, now);
    expect(Object.keys(d.programs).sort()).toEqual(['hinge-focus', mine, 'squat-focus', 'upper']);
    expect(d.programs['squat-focus']).toMatchObject({ name: 'Legs', archived: true });
    expect(d.programs['hinge-focus']!.name).toBe('Hinge');
    expect(['squat-focus', mine, 'hinge-focus', 'upper'].map((id) => E.isChanged(d, id))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  test('a slot names its exercise even when it is archived or gone', () => {
    const d = exampleData();
    d.exercises['plank']!.archived = true;
    expect(['hack-squat', 'plank', 'gone'].map((id) => E.exerciseLabel(d, id))).toEqual([
      'Hack squat',
      'Plank (archived)',
      'gone (archived)',
    ]);
  });
});
