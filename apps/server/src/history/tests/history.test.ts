import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Data, Entry, Session } from '@trana/core/types';
import { history, MOST } from '../history';
import { progress } from '../progress';

const entry = (exercise: string, sets: [number | null, number | null][], more = {}): Entry => ({
  slot: null,
  exercise,
  name: exercise,
  note: '',
  skipped: false,
  sets: sets.map(([w, r]) => ({ w, r })),
  ...more,
});
let n = 0;
const session = (date: string, program: string, entries: Entry[]): Session => ({
  id: `s${++n}`,
  date,
  started: n,
  program,
  programName: 'Old name',
  entries,
});
function data(...sessions: Session[]): Data {
  const d = exampleData();
  for (const s of sessions) d.sessions[s.id] = s;
  return d;
}

describe('history', () => {
  const d = data(
    session('2026-12-01', 'squat-focus', [
      entry('hack-squat', [
        [30, 8],
        [30, 7],
        [30, null],
      ]),
      entry('bench-press', [[40, 8]], { skipped: true }),
      entry('dumbbell-row', [[null, null]]),
      entry('walking-lunges', [[null, null]], { note: 'Tired' }),
    ]),
    session('2026-12-03', 'hinge-focus', [entry('romanian-deadlift', [[50, 8]])]),
    session('2026-12-05', 'gone', [entry('plank', [[null, 45]])]),
    session('2026-12-05', 'gone', [entry('something-deleted', [[5, 5]])]),
  );
  test('newest first; the name is the program’s now, or then if it’s gone', () => {
    const h = history(d);
    expect(h.sessions.map((s) => [s.date, s.programName, s.n])).toEqual([
      ['2026-12-05', 'Old name', 2],
      ['2026-12-05', 'Old name', 1],
      ['2026-12-03', 'Hinge focus', 1],
      ['2026-12-01', 'Squat focus', 1],
    ]);
    expect(h.programs.map((p) => p.id)).toEqual([
      'squat-focus',
      'hinge-focus',
      'strength-and-carries',
    ]);
    expect(h.more).toBe(false);
    expect(h.sessions[0]).toMatchObject({ started: 4, finished: null });
  });
  test('what was done: skipped, noted, and not what was only filled in', () => {
    const [s] = history(d, { program: 'squat-focus' }).sessions;
    expect(s!.entries.map((e) => [e.name, e.sets.length, e.skipped, e.note])).toEqual([
      ['hack-squat', 2, false, ''],
      ['bench-press', 0, true, ''],
      ['walking-lunges', 0, false, 'Tired'],
    ]);
    expect(history(d).sessions[1]!.entries[0]).toMatchObject({ measure: 'time', load: 'total' });
  });
  test('a lot comes in parts, each once', () => {
    const many = data(
      ...Array.from({ length: MOST * 2 + 5 }, () =>
        session('2026-12-01', 'squat-focus', [entry('plank', [[null, 45]])]),
      ),
    );
    const seen: string[] = [];
    let before: string | undefined;
    for (let more = true; more; ) {
      const h = history(many, { before });
      seen.push(...h.sessions.map((s) => s.id));
      before = seen.at(-1);
      more = h.more;
    }
    expect([seen.length, new Set(seen).size]).toEqual([MOST * 2 + 5, MOST * 2 + 5]);
  });
});

describe('progress', () => {
  test('the best set of each workout, oldest first; not what was skipped or not done', () => {
    const d = data(
      session('2026-12-08', 'x', [
        entry('bench-press', [
          [45, 8],
          [47.5, 6],
        ]),
        entry('bench-press', [[40, 12]]),
      ]),
      session('2026-12-01', 'x', [
        entry('bench-press', [
          [45, 8],
          [50, null],
        ]),
      ]),
      session('2026-12-10', 'x', [entry('bench-press', [[60, 8]], { skipped: true })]),
    );
    const p = progress(d, 'bench-press')!;
    expect(p).toMatchObject({ measure: 'reps', load: 'total', weighted: true });
    expect(p.points.map((x) => [x.date, x.value, x.sets.map((s) => s.length)])).toEqual([
      ['2026-12-01', 45, [1]],
      ['2026-12-08', 47.5, [2, 1]],
    ]);
  });
  test('the amount for exercises without weight; nothing for one that isn’t there', () => {
    const d = data(
      session('2026-12-01', 'x', [
        entry('plank', [
          [null, 40],
          [null, 45],
        ]),
      ]),
    );
    expect(progress(d, 'plank')).toMatchObject({ weighted: false, points: [{ value: 45 }] });
    expect(progress(d, 'push-ups')!.points).toEqual([]);
    expect(progress(d, 'nothing')).toBeNull();
  });
});
