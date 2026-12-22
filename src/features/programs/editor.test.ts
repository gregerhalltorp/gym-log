import { test, describe, expect } from 'bun:test';
import * as E from './editor';
import { seedData } from '@shared/upgrade';

const form = () => E.toForm(seedData().programs);
const slotIds = (p: E.ProgramForm) => p.slots.map(s => s.id);

describe('programs editor', () => {
  test('sets are text while editing and whole numbers of at least 1 when saved', () => {
    const f = form(), p = f['squat-focus']!;
    expect(p.slots[0]!.sets).toBe('4');
    p.slots[0]!.sets = '';
    p.slots[1]!.sets = '5';
    p.slots[2]!.sets = '2,5';
    const out = E.fromForm(f)['squat-focus']!;
    expect(out.slots.slice(0, 3).map(s => s.sets)).toEqual([1, 5, 2]);
    expect(out.name).toBe('Squat focus');
  });

  test('a new program goes after the others, with a unique id', () => {
    const f = form();
    const a = E.addProgram(f), b = E.addProgram(f);
    expect([a, b]).toEqual(['new-program', 'new-program-2']);
    expect(E.programTabs(f).map(p => p.id).slice(-2)).toEqual([a, b]);
  });

  test('a new slot gets the next free id and defaults', () => {
    const f = form(), p = f['squat-focus']!;
    E.removeSlot(p, 1); // s2 is free again
    E.addSlot(p, 'plank');
    expect(p.slots.at(-1)).toEqual({ id: 's2', exercise: 'plank', sets: '3', reps: '10', rest: '60–90 s', hint: '' });
  });

  test('moving slots stops at the ends', () => {
    const p = form()['squat-focus']!, start = slotIds(p);
    E.moveSlot(p, 0, -1);
    expect(slotIds(p)).toEqual(start);
    E.moveSlot(p, 0, 1);
    expect(slotIds(p).slice(0, 2)).toEqual([start[1], start[0]]);
    E.moveSlot(p, p.slots.length - 1, 1);
    expect(slotIds(p).length).toBe(start.length);
  });

  test('programs with history are archived, others deleted', () => {
    const f = form();
    expect(E.archiveOrDelete(f, 'squat-focus', true)).toBe('archived');
    expect(f['squat-focus']!.archived).toBe(true);
    expect(E.archiveOrDelete(f, 'hinge-focus', false)).toBe('deleted');
    expect(f['hinge-focus']).toBeUndefined();
  });

  test('exercise choices include the current one even when archived', () => {
    const d = seedData();
    d.exercises['plank']!.archived = true;
    const choices = E.exerciseChoices(d, 'plank');
    expect(choices.at(-1)).toEqual({ id: 'plank', label: 'Plank (archived)' });
    expect(E.exerciseChoices(d, 'hack-squat').some(c => c.id === 'plank')).toBe(false);
    expect(E.exerciseChoices(d, 'gone').at(-1)).toEqual({ id: 'gone', label: 'gone (archived)' });
  });
});
