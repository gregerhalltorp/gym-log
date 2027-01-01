import { describe, expect, test } from 'bun:test';
import type { Workouts } from '@trana/api';
import { sessionHasData } from '@trana/core/data';
import { exampleData } from '@trana/core/testing';
import type { Data, Session } from '@trana/core/types';
import { fakeWorkouts } from '../../../../test/fake-workouts';
import * as S from '../session';

const D = '2026-12-23';
/** A workout with something logged. */
function add(
  d: Data,
  program: string,
  { n = 1, date = D, ...more }: { n?: number; date?: string } & Partial<Session> = {},
): string {
  const s = { ...S.newSession(S.fromCopy(d), date, program), started: n, ...more };
  s.entries[0]!.sets[0] = { w: 20, r: 8 };
  d.sessions[s.id] = s;
  return s.id;
}

describe('a workout from what the server prepared', () => {
  const w = fakeWorkouts(exampleData());
  test('one entry per slot with the planned number of sets, and the exercise to start with', () => {
    const prepared: Workouts = structuredClone(w);
    prepared.programs[0]!.slots[0]!.start = 'leg-press';
    const s = S.newSession(prepared, '2026-12-21', 'squat-focus');
    expect(s.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.id).not.toBe(S.newSession(prepared, s.date, 'squat-focus').id);
    expect(s.programName).toBe('Squat focus');
    expect(s.entries.map((e) => [e.slot, e.exercise, e.sets.length])).toEqual([
      ['s1', 'leg-press', 4],
      ['s2', 'bench-press', 3],
      ['s3', 'barbell-row', 3],
      ['s4', 'walking-lunges', 3],
      ['s5', 'captains-chair-knee-raises', 3],
      ['s6', 'plank', 3],
    ]);
    expect(s.entries[0]!.name).toBe('Leg press');
    expect(sessionHasData(s)).toBe(false);
  });
  test('opening a saved one adds entries for slots added since, and returns a copy', () => {
    const d = exampleData();
    const id = add(d, 'squat-focus');
    d.programs['squat-focus']!.slots.push({
      id: 's7',
      exercise: 'calf-raises',
      sets: 2,
      reps: '15',
      rest: '60 s',
      hint: '',
    });
    const o = S.openSession(fakeWorkouts(d), d, D, 'squat-focus');
    expect([o.id, o.entries.length, o.entries[6]!.exercise]).toEqual([id, 7, 'calf-raises']);
    o.entries[0]!.note = 'changed';
    expect(d.sessions[id]!.entries[0]!.note).toBe('');
  });
  test('switching exercise keeps the typed sets', () => {
    const e = S.newSession(w, D, 'strength-and-carries').entries[3]!;
    e.sets[0] = { w: 100, r: 12 };
    S.pickExercise(w, e, 'goblet-squat');
    expect([e.exercise, e.name, e.sets[0]]).toEqual([
      'goblet-squat',
      'Goblet squat',
      { w: 100, r: 12 },
    ]);
  });
  test('last time is never the workout on screen', () => {
    const d = exampleData();
    const first = add(d, 'squat-focus', { n: 1 });
    const second = add(d, 'squat-focus', { n: 2 });
    const both = fakeWorkouts(d);
    expect(S.lastFor(both, 'hack-squat', 'new')?.session).toBe(second);
    expect(S.lastFor(both, 'hack-squat', second)?.session).toBe(first);
    expect(S.lastFor(both, 'deadlift', 'new')).toBeNull();
  });
});

describe('up next, also for what the server hasn’t seen', () => {
  const next = (w: Workouts, d: Data, today = D) => S.upNext(w, d, today);
  test('follows what was done here since, in the order it was done', () => {
    const d = exampleData();
    const w = fakeWorkouts(d); // before all of it
    expect(next(w, d)).toBe('squat-focus');
    add(d, 'squat-focus', { date: '2026-12-20', finished: 1 });
    expect(next(w, d)).toBe('hinge-focus');
    add(d, 'strength-and-carries', { date: '2026-12-21', finished: 1 });
    add(d, 'hinge-focus', { date: '2026-12-22', finished: 1 });
    expect(next(w, d)).toBe('squat-focus');
    expect(S.lastDates(w, d, D).get('hinge-focus')).toBe('2026-12-22');
    // The same when the server has seen it, and when it has never answered.
    expect(next(fakeWorkouts(d), d)).toBe('squat-focus');
    expect(next(S.fromCopy(d), d)).toBe('squat-focus');
  });
  test('a workout in progress isn’t done yet; one that was never finished is, the day after', () => {
    const d = exampleData();
    const w = fakeWorkouts(d);
    add(d, 'squat-focus', { updated: 1 });
    expect(next(w, d)).toBe('squat-focus');
    expect(next(w, d, '2026-12-24')).toBe('hinge-focus');
  });
  test('programs that aren’t in use don’t count, and there can be none', () => {
    const d = exampleData();
    add(d, 'squat-focus', { finished: 1 });
    d.programs['squat-focus']!.archived = true;
    const w = fakeWorkouts(d);
    expect(next(w, d)).toBe('hinge-focus');
    expect(next(S.NOTHING, d)).toBeNull();
  });
});

describe('new day', () => {
  const HOUR = 3_600_000;
  const at = {
    shown: '2026-12-22',
    followed: '2026-12-22',
    today: '2026-12-23',
    lastEdit: 0,
    now: 100 * HOUR,
  };
  test('moves on when the date on screen was today and no longer is', () => {
    expect(S.isNewDay(at)).toBe(true);
    expect(S.isNewDay({ ...at, today: '2026-12-22' })).toBe(false);
  });
  test('stays on a date that was picked', () => {
    expect(S.isNewDay({ ...at, shown: '2026-12-10' })).toBe(false);
  });
  test('waits while a workout past midnight is still going', () => {
    expect(S.isNewDay({ ...at, lastEdit: at.now - HOUR })).toBe(false);
    expect(S.isNewDay({ ...at, lastEdit: at.now - 3 * HOUR })).toBe(true);
  });
});

test('sessions of a program on a day are numbered in the order they were begun', () => {
  const d = exampleData();
  const w = S.fromCopy(d);
  expect(S.latestNumber(d, D, 'squat-focus')).toBe(0);
  const second = add(d, 'squat-focus', { n: 2 });
  const first = add(d, 'squat-focus', { n: 1 });
  expect([S.latestNumber(d, D, 'squat-focus'), S.latestNumber(d, D, 'hinge-focus')]).toEqual([
    2, 0,
  ]);
  const open = (n?: number) => S.openSession(w, d, D, 'squat-focus', n);
  expect([open().id, open(2).id]).toEqual([first, second]);
  const third = open(3);
  expect([first, second]).not.toContain(third.id);
  expect([d.sessions[first]!, d.sessions[second]!, third].map((s) => S.numberOf(d, s))).toEqual([
    1, 2, 3,
  ]);
});
