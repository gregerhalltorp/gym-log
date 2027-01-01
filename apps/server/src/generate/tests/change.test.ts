import { describe, expect, test } from 'bun:test';
import type { Change, ChangeAnswer, ChangeRequest } from '@trana/core/programs';
import { change, exampleData, slot } from '@trana/core/testing';
import type { Data } from '@trana/core/types';
import { wholeMinutes } from '../../workload/time';
import { checkChange } from '../change-check';
import { changeMessage, changeSchema, readChanges } from '../change-prompt';
import { changeProgram, type Question } from '../generate';
import { offer } from '../offer';

const squat = (d: Data) => d.programs['squat-focus']!;
const says = (...changes: Change[]): ChangeAnswer => ({
  changes,
  name: '',
  summary: '',
  missing: [],
});
const ask = (more: Partial<ChangeRequest> = {}): ChangeRequest => ({
  program: 'squat-focus',
  wish: 'x',
  equipment: 'gym',
  level: 2,
  ...more,
});
const run = (a: ChangeAnswer, more: Partial<ChangeRequest> = {}, d = exampleData()) =>
  checkChange(d, ask(more), offer(d, ask(more)), a);

describe('checking a change', () => {
  test('a sensible one passes', () => {
    expect(
      run(says(change({ do: 'replace', slot: 's1', ...slot('leg-press', 4, 6, 8, 150) }))),
    ).toMatchObject({ errors: [], warnings: [] });
  });
  test('unknown exercises, doubles, nonsense, nothing left, nothing said', () => {
    expect(run(says(change({ do: 'add', ...slot('muscle-ups') }))).errors).toContain(
      '"muscle-ups" isn\'t in the list of exercises.',
    );
    expect(run(says(change({ do: 'replace', slot: 's1', ...slot('bench-press') }))).errors).toEqual(
      ['Bench press is in the program twice.'],
    );
    expect(
      run(says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 12) }))).errors,
    ).toEqual(['Squat focus, Hack squat: 12 sets; use 1–6.']);
    expect(
      run(says(...squat(exampleData()).slots.map((s) => change({ do: 'remove', slot: s.id }))))
        .errors,
    ).toEqual(['Nothing is left of the program.']);
    expect(run(says()).errors.length).toBe(1);
    expect(run({ ...says(), missing: ['That isn’t about training.'] }).errors).toEqual([]);
  });
  test('time only counts when asked for', () => {
    const more = says(change({ do: 'add', after: 's6', ...slot('dumbbell-curl', 5, 12, 12, 90) }));
    const now = wholeMinutes(exampleData(), squat(exampleData()));
    expect(run(more).errors).toEqual([]);
    expect(run(more, { minutes: now }).errors.length).toBe(1);
    expect(
      run(says(change({ do: 'remove', slot: 's6' })), { minutes: now - 25 }).errors[0],
    ).toContain('still takes');
  });
  test('what needs care can’t be put early, but what was early before may stay', () => {
    const d = exampleData();
    d.limits = [
      { on: { position: 'bent-forward' }, level: 'careful', note: '' },
      { on: { position: 'deep-knee-bend' }, level: 'careful', note: '' },
    ];
    expect(run(says(change({ do: 'remove', slot: 's6' })), {}, d).errors).toEqual([]);
    expect(run(says(change({ do: 'move', slot: 's3' })), {}, d).errors[0]).toContain(
      'Barbell row needs care',
    );
  });
  test('an exercise that’s there may stay though it wouldn’t be offered', () => {
    const d = exampleData();
    d.exercises['hack-squat']!.feels = 'hurts';
    expect(
      run(says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 2, 6, 8, 150) })), {}, d)
        .errors,
    ).toEqual([]);
    expect(changeMessage(d, ask(), offer(d, ask()))).toContain(
      's1 | hack-squat | 4 × 6–8 | rest: 2–3 min | not suitable, avoid: you’ve marked it as hurting',
    );
  });
  test('warns when a whole kind of work disappears, not when some of it stays', () => {
    const drop = (...ids: string[]) =>
      run(says(...ids.map((slot) => change({ do: 'remove', slot })))).warnings.filter((w) =>
        w.includes('no longer'),
      );
    expect(drop('s6')).toEqual([]);
    expect(drop('s5', 's6')).toEqual(['The program no longer has any core work.']);
  });
  test('warns when a muscle falls behind in the week', () => {
    const { warnings } = run(says(change({ do: 'remove', slot: 's2' })));
    expect(warnings.some((w) => w.startsWith('chest gets less work in the week: '))).toBe(true);
  });
});

describe('asking for a change', () => {
  test('sends one program to change and the rest of the week to look at', () => {
    const d = exampleData();
    const m = changeMessage(d, ask({ wish: 'Easier on my back' }), offer(d, ask()));
    expect(m).toContain('<program_to_change name="Squat focus"');
    expect(m).toContain('Hinge focus:\nromanian-deadlift | 4 × 8');
    expect(m).toContain('<wish>\nEasier on my back\n</wish>');
    d.programs['hinge-focus']!.archived = true;
    expect(changeMessage(d, ask(), offer(d, ask()))).not.toContain('Hinge focus');
  });
  test('the form takes only its own slots', () => {
    const d = exampleData();
    const s = JSON.stringify(changeSchema(squat(d), offer(d, ask())));
    expect(s).toContain('["","s1","s2","s3","s4","s5","s6"]');
    expect(readChanges({ ...says(), changes: [{ do: 'explode' }] })).toBeNull();
    expect(readChanges(says(change({ do: 'remove', slot: 's1' })))).not.toBeNull();
  });
  test('a bad answer gets one more try; the result is the program as it would be', async () => {
    const d = exampleData();
    const asked: Question[] = [];
    const answers = [
      says(change({ do: 'remove', slot: 's99' })),
      says(change({ do: 'remove', slot: 's4' })),
    ];
    const r = await changeProgram(d, ask(), async (q) => {
      asked.push(q);
      return answers[asked.length - 1];
    });
    expect([r.ok, r.attempts.length, r.attempts[1]!.after!.slots.length]).toEqual([true, 2, 5]);
    expect(asked[1]!.message).toContain('- There is no slot "s99" to remove.');
    expect(squat(d).slots.length).toBe(6); // nothing saved
  });
});
