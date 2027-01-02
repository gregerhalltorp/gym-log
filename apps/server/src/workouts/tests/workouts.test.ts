import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Data, LoggedSet, Session } from '@trana/core/types';
import { workouts } from '../workouts';

const TODAY = '2030-01-01';
let n = 0;
/** What was done in each slot: another exercise, or nothing. */
type Did = { as?: string; sets?: LoggedSet[]; skipped?: boolean; note?: string } | null;
const done = (w: number, r = 8): LoggedSet[] => [{ w, r }];
function log(
  d: Data,
  date: string,
  program: string,
  did: Did[],
  more: Partial<Session> = {},
): string {
  const id = `s${++n}`;
  d.sessions[id] = {
    id,
    date,
    started: n,
    program,
    programName: program,
    entries: d.programs[program]!.slots.map((slot, i) => ({
      slot: slot.id,
      exercise: did[i]?.as ?? slot.exercise,
      name: '',
      sets: did[i]?.sets ?? [{ w: null, r: null }],
      note: did[i]?.note ?? '',
      skipped: did[i]?.skipped ?? false,
    })),
    ...more,
  };
  return id;
}

describe('up next', () => {
  const next = (d: Data, today = TODAY) => workouts(d, today).next;
  test('those never done first, then the one done least recently', () => {
    const d = exampleData();
    expect(next(d)).toEqual(['squat-focus', 'hinge-focus', 'strength-and-carries']);
    log(d, '2026-12-01', 'squat-focus', [{ sets: done(10) }]);
    expect(next(d)).toEqual(['hinge-focus', 'strength-and-carries', 'squat-focus']);
    log(d, '2026-12-03', 'hinge-focus', [{ sets: done(50) }]);
    log(d, '2026-12-05', 'strength-and-carries', [{ sets: done(70) }]);
    log(d, '2026-12-08', 'squat-focus', [{ sets: done(10) }]);
    expect(next(d)).toEqual(['hinge-focus', 'strength-and-carries', 'squat-focus']);
  });
  test('not archived ones; and there can be none', () => {
    const d = exampleData();
    d.programs['squat-focus']!.archived = true;
    expect(next(d)).toEqual(['hinge-focus', 'strength-and-carries']);
    d.programs = {};
    expect(workouts(d, TODAY)).toEqual({ programs: [], next: [], exercises: {} });
  });
  test('a workout in progress isn’t done yet, until it’s finished or the day is over', () => {
    const d = exampleData();
    const day = '2026-12-23';
    const id = log(d, day, 'squat-focus', [{ sets: done(10) }], { updated: 1 });
    expect(next(d, day)[0]).toBe('squat-focus');
    expect(workouts(d, day).programs[0]!.lastDate).toBeNull();
    expect(next(d, '2026-12-24')[0]).toBe('hinge-focus');
    d.sessions[id]!.finished = 2;
    expect(next(d, day)[0]).toBe('hinge-focus');
    expect(workouts(d, day).programs[0]!.lastDate).toBe(day);
  });
});

describe('last time', () => {
  const last = (d: Data, id: string) => workouts(d, TODAY).exercises[id]!.last;
  test('follows the exercise across programs, without empty or skipped ones; the two latest', () => {
    const d = exampleData();
    const first = log(d, '2026-12-01', 'squat-focus', [{ sets: done(10), note: 'Deeper' }]);
    log(d, '2026-11-01', 'squat-focus', [{ sets: done(5) }]);
    const later = log(d, '2026-12-05', 'strength-and-carries', [
      null,
      null,
      null,
      { as: 'hack-squat', sets: done(20, 10) },
    ]);
    log(d, '2026-12-06', 'squat-focus', [{ skipped: true }]);
    expect(last(d, 'hack-squat')).toEqual([
      { session: later, date: '2026-12-05', note: '', sets: done(20, 10) },
      { session: first, date: '2026-12-01', note: 'Deeper', sets: done(10) },
    ]);
    expect(last(d, 'bench-press')).toEqual([]);
  });
});

describe('which exercise', () => {
  const slot = (d: Data) =>
    workouts(d, TODAY).programs.find((p) => p.id === 'strength-and-carries')!.slots[3]!;
  const goblet: Did[] = [null, null, null, { as: 'goblet-squat', sets: done(16) }];
  test('starts with last time’s choice in that slot, if it’s still something to choose', () => {
    const d = exampleData();
    expect([slot(d).exercise, slot(d).start]).toEqual(['leg-press', 'leg-press']);
    log(d, '2026-12-01', 'strength-and-carries', goblet);
    log(d, '2026-12-02', 'strength-and-carries', []); // nothing logged: says nothing
    expect([slot(d).exercise, slot(d).start]).toEqual(['leg-press', 'goblet-squat']);
    d.exercises['goblet-squat']!.archived = true;
    expect(slot(d).start).toBe('leg-press');
  });
  test('can be swapped to what’s alike, but not to what hurts', () => {
    const d = exampleData();
    expect(slot(d).options).toContainEqual({ exercise: 'goblet-squat', than: 'softer' });
    expect(slot(d).options.map((o) => o.exercise)).not.toContain('leg-press');
    d.exercises['goblet-squat']!.feels = 'hurts';
    expect(slot(d).options.map((o) => o.exercise)).not.toContain('goblet-squat');
  });
});

describe('the exercises', () => {
  test('all that are in a program, can be swapped to, or have been logged', () => {
    const d = exampleData();
    const { exercises, programs } = workouts(d, TODAY);
    for (const s of programs.flatMap((p) => p.slots))
      for (const id of [s.exercise, s.start, ...s.options.map((o) => o.exercise)])
        expect(exercises[id]?.name, id).toBe(d.exercises[id]!.name);
    const rare = Object.keys(d.exercises).find((id) => !exercises[id])!;
    log(d, '2026-12-01', 'squat-focus', [{ as: rare, sets: done(1) }]);
    expect(workouts(d, TODAY).exercises[rare]!.last).toHaveLength(1);
  });
  test('how much a tap changes the weight: what was chosen, or else from the equipment', () => {
    const d = exampleData();
    const step = (id: string) => workouts(d, TODAY).exercises[id]!.step;
    expect([step('hack-squat'), step('bench-press')]).toEqual([5, 5]);
    d.exercises['hack-squat']!.step = 1.25;
    expect(step('hack-squat')).toBe(1.25);
  });
  test('warnings in codes, for the app to put in words', () => {
    const d = exampleData();
    const warning = () => workouts(d, TODAY).exercises['hack-squat']!.warning;
    expect(warning()).toBeNull();
    d.limits = [{ on: { joint: 'knee' }, level: 'careful', note: 'after warming up' }];
    expect(warning()).toEqual({
      level: 'careful',
      why: 'limits',
      limits: [{ on: { joint: 'knee' }, note: 'after warming up' }],
    });
    d.exercises['hack-squat']!.feels = 'hurts';
    expect(warning()).toEqual({ level: 'avoid', why: 'hurts' });
  });
});
