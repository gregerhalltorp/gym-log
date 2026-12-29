import { describe, expect, test } from 'bun:test';
import { change, exampleData, slot } from '../../testing';
import type { Data, Slot } from '../../types';
import {
  applyChanges,
  type Change,
  type ChangeAnswer,
  describeChanges,
  readSlot,
} from '../change-apply';

const squat = (d: Data) => d.programs['squat-focus']!;
const says = (...changes: Change[]): ChangeAnswer => ({
  changes,
  name: '',
  summary: '',
  missing: [],
});
const apply = (...changes: Change[]) => {
  const d = exampleData();
  return applyChanges(d, squat(d), says(...changes));
};
const row = (s: Slot) => [s.id, s.exercise, s.sets, s.reps, s.rest];

describe('reading a slot written by hand', () => {
  const read = (reps: string, rest: string) => {
    const r = readSlot({ id: 's1', exercise: 'plank', sets: 3, reps, rest, hint: '' });
    return [r.from, r.to, r.rest];
  };
  test('ranges, minutes, pairs, and text without numbers', () => {
    expect(read('8–10 per leg', '2–3 min')).toEqual([8, 10, 150]);
    expect(read('45 s', '1,5 min')).toEqual([45, 45, 90]);
    expect(read('8', 'Straight into plank')).toEqual([8, 8, 0]);
    expect(read('as many as you can', '')).toEqual([10, 10, 0]);
  });
});

describe('carrying out changes', () => {
  test('what isn’t mentioned stays exactly as it was, and the original is untouched', () => {
    const d = exampleData();
    const before = squat(d);
    before.slots[1]!.hint = 'elbows in';
    const copy = structuredClone(before);
    const { program } = applyChanges(
      d,
      before,
      says(change({ do: 'replace', slot: 's1', ...slot('leg-press', 3, 8, 10, 120) })),
    );
    expect(row(program.slots[0]!)).toEqual(['s1', 'leg-press', 3, '8–10', '2 min']);
    expect(program.slots.slice(1)).toEqual(copy.slots.slice(1));
    expect(before).toEqual(copy);
  });
  test('the same exercise with fewer sets keeps its own texts and note', () => {
    const d = exampleData();
    const p = squat(d);
    p.slots[0]!.hint = 'slow down';
    const s = applyChanges(
      d,
      p,
      says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 3, 6, 8, 150) })),
    ).program.slots[0]!;
    expect([...row(s), s.hint]).toEqual(['s1', 'hack-squat', 3, '6–8', '2–3 min', 'slow down']);
  });
  test('added ones get new ids and keep their order', () => {
    const { program } = apply(
      change({ do: 'add', after: 's3', ...slot('dumbbell-curl') }),
      change({ do: 'add', after: 's3', ...slot('triceps-pushdown') }),
      change({ do: 'add', ...slot('pogo-jumps') }),
    );
    expect(program.slots.map((s) => s.id)).toEqual([
      's9',
      's1',
      's2',
      's3',
      's7',
      's8',
      's4',
      's5',
      's6',
    ]);
  });
  test('move, first or after another', () => {
    expect(
      apply(
        change({ do: 'move', slot: 's3' }),
        change({ do: 'move', slot: 's1', after: 's4' }),
      ).program.slots.map((s) => s.id),
    ).toEqual(['s3', 's2', 's4', 's1', 's5', 's6']);
  });
  test('pairs: follow a new partner, and get a rest when it’s gone', () => {
    const rest = (...c: Change[]) => apply(...c).program.slots.find((s) => s.id === 's5')!.rest;
    expect(rest(change({ do: 'replace', slot: 's6', ...slot('dead-bug', 3, 10) }))).toBe(
      'Straight into dead bug',
    );
    expect(rest(change({ do: 'move', slot: 's6' }))).toBe(''); // now last
    expect(rest(change({ do: 'add', after: 's5', ...slot('dumbbell-curl') }))).toBe('60–90 s');
    expect(
      apply(change({ do: 'add', after: 's1', ...slot('dumbbell-curl', 3, 10, 10, 0) })).program
        .slots[1]!.rest,
    ).toBe('Straight into bench press');
  });
  test('what can’t be done is said, and skipped', () => {
    const { program, errors } = apply(
      change({ do: 'remove', slot: 's99' }),
      change({ do: 'move', slot: 's1', after: 's1' }),
    );
    expect(errors).toEqual([
      'There is no slot "s99" to remove.',
      'Can\'t put anything after "s1".',
    ]);
    expect(program.slots.length).toBe(6);
  });
  test('described in words', () => {
    const d = exampleData();
    const a = {
      ...says(
        change({ do: 'replace', slot: 's1', ...slot('leg-press', 3, 8, 10, 120) }),
        change({ do: 'replace', slot: 's2', ...slot('bench-press', 4, 8, 8, 75) }),
        change({ do: 'remove', slot: 's4' }),
        change({ do: 'add', after: 's3', ...slot('dumbbell-curl', 3, 10) }),
        change({ do: 'move', slot: 's3' }),
      ),
      name: 'Leg press focus',
    };
    expect(
      describeChanges(d, squat(d), applyChanges(d, squat(d), a).program, a).map((x) => x.text),
    ).toEqual([
      'Hack squat → Leg press, 3 × 8–10',
      'Bench press: 3 × 8 → 4 × 8',
      'Remove Walking lunges',
      'Add Dumbbell curl, 3 × 10',
      'Move Barbell row to the start',
      'New name: Leg press focus',
    ]);
  });
});
