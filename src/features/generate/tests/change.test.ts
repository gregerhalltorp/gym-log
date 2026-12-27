import { test, describe, expect } from 'bun:test';
import { applyChanges, describeChanges, readSlot, type Change, type ChangeAnswer } from '../change-apply';
import { checkChange, wholeMinutes, type ChangeRequest } from '../change-check';
import { changeMessage, changeSchema, readChanges } from '../change-prompt';
import { changeProgram, type Question } from '../generate';
import { offer } from '../offer';
import type { Data, Slot } from '@shared/types';
import { exampleData } from '../../../../test/fixtures/programs';
import { change, slot } from './answers';

const squat = (d: Data) => d.programs['squat-focus']!;
const says = (...changes: Change[]): ChangeAnswer => ({ changes, name: '', summary: '', missing: [] });
const apply = (...changes: Change[]) => { const d = exampleData(); return applyChanges(d, squat(d), says(...changes)); };
const row = (s: Slot) => [s.id, s.exercise, s.sets, s.reps, s.rest];
const ask = (more: Partial<ChangeRequest> = {}): ChangeRequest => ({ program: 'squat-focus', wish: 'x', equipment: 'gym', level: 2, ...more });
const run = (a: ChangeAnswer, more: Partial<ChangeRequest> = {}, d = exampleData()) => checkChange(d, ask(more), offer(d, ask(more)), a);

describe('reading a slot written by hand', () => {
  const read = (reps: string, rest: string) => { const r = readSlot({ id: 's1', exercise: 'plank', sets: 3, reps, rest, hint: '' }); return [r.from, r.to, r.rest]; };
  test('ranges, minutes, pairs, and text without numbers', () => {
    expect(read('8–10 per leg', '2–3 min')).toEqual([8, 10, 150]);
    expect(read('45 s', '1,5 min')).toEqual([45, 45, 90]);
    expect(read('8', 'Straight into plank')).toEqual([8, 8, 0]);
    expect(read('as many as you can', '')).toEqual([10, 10, 0]);
  });
});

describe('carrying out changes', () => {
  test('what isn’t mentioned stays exactly as it was, and the original is untouched', () => {
    const d = exampleData(), before = squat(d);
    before.slots[1]!.hint = 'elbows in';
    const copy = structuredClone(before), { program } = applyChanges(d, before, says(change({ do: 'replace', slot: 's1', ...slot('leg-press', 3, 8, 10, 120) })));
    expect(row(program.slots[0]!)).toEqual(['s1', 'leg-press', 3, '8–10', '2 min']);
    expect(program.slots.slice(1)).toEqual(copy.slots.slice(1));
    expect(before).toEqual(copy);
  });
  test('the same exercise with fewer sets keeps its own texts and note', () => {
    const d = exampleData(), p = squat(d);
    p.slots[0]!.hint = 'slow down';
    const s = applyChanges(d, p, says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 3, 6, 8, 150) }))).program.slots[0]!;
    expect([...row(s), s.hint]).toEqual(['s1', 'hack-squat', 3, '6–8', '2–3 min', 'slow down']);
  });
  test('added ones get new ids and keep their order', () => {
    const { program } = apply(change({ do: 'add', after: 's3', ...slot('dumbbell-curl') }), change({ do: 'add', after: 's3', ...slot('triceps-pushdown') }), change({ do: 'add', ...slot('pogo-jumps') }));
    expect(program.slots.map(s => s.id)).toEqual(['s9', 's1', 's2', 's3', 's7', 's8', 's4', 's5', 's6']);
  });
  test('move, first or after another', () => {
    expect(apply(change({ do: 'move', slot: 's3' }), change({ do: 'move', slot: 's1', after: 's4' })).program.slots.map(s => s.id)).toEqual(['s3', 's2', 's4', 's1', 's5', 's6']);
  });
  test('pairs: follow a new partner, and get a rest when it’s gone', () => {
    const rest = (...c: Change[]) => apply(...c).program.slots.find(s => s.id === 's5')!.rest;
    expect(rest(change({ do: 'replace', slot: 's6', ...slot('dead-bug', 3, 10) }))).toBe('Straight into dead bug');
    expect(rest(change({ do: 'move', slot: 's6' }))).toBe(''); // now last
    expect(rest(change({ do: 'add', after: 's5', ...slot('dumbbell-curl') }))).toBe('60–90 s');
    expect(apply(change({ do: 'add', after: 's1', ...slot('dumbbell-curl', 3, 10, 10, 0) })).program.slots[1]!.rest).toBe('Straight into bench press');
  });
  test('what can’t be done is said, and skipped', () => {
    const { program, errors } = apply(change({ do: 'remove', slot: 's99' }), change({ do: 'move', slot: 's1', after: 's1' }));
    expect(errors).toEqual(['There is no slot "s99" to remove.', 'Can\'t put anything after "s1".']);
    expect(program.slots.length).toBe(6);
  });
  test('described in words', () => {
    const d = exampleData(), a = { ...says(change({ do: 'replace', slot: 's1', ...slot('leg-press', 3, 8, 10, 120) }), change({ do: 'replace', slot: 's2', ...slot('bench-press', 4, 8, 8, 75) }), change({ do: 'remove', slot: 's4' }), change({ do: 'add', after: 's3', ...slot('dumbbell-curl', 3, 10) }), change({ do: 'move', slot: 's3' })), name: 'Leg press focus' };
    expect(describeChanges(d, squat(d), applyChanges(d, squat(d), a).program, a).map(x => x.text)).toEqual([
      'Hack squat → Leg press, 3 × 8–10', 'Bench press: 3 × 8 → 4 × 8', 'Remove Walking lunges', 'Add Dumbbell curl, 3 × 10', 'Move Barbell row to the start', 'New name: Leg press focus',
    ]);
  });
});

describe('checking a change', () => {
  test('a sensible one passes', () => {
    expect(run(says(change({ do: 'replace', slot: 's1', ...slot('leg-press', 4, 6, 8, 150) })))).toMatchObject({ errors: [], warnings: [] });
  });
  test('unknown exercises, doubles, nonsense, nothing left, nothing said', () => {
    expect(run(says(change({ do: 'add', ...slot('muscle-ups') }))).errors).toContain('"muscle-ups" isn\'t in the list of exercises.');
    expect(run(says(change({ do: 'replace', slot: 's1', ...slot('bench-press') }))).errors).toEqual(['Bench press is in the program twice.']);
    expect(run(says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 12) }))).errors).toEqual(['Squat focus, Hack squat: 12 sets; use 1–6.']);
    expect(run(says(...squat(exampleData()).slots.map(s => change({ do: 'remove', slot: s.id })))).errors).toEqual(['Nothing is left of the program.']);
    expect(run(says()).errors.length).toBe(1);
    expect(run({ ...says(), missing: ['That isn’t about training.'] }).errors).toEqual([]);
  });
  test('time only counts when asked for', () => {
    const more = says(change({ do: 'add', after: 's6', ...slot('dumbbell-curl', 5, 12, 12, 90) })), now = wholeMinutes(exampleData(), squat(exampleData()));
    expect(run(more).errors).toEqual([]);
    expect(run(more, { minutes: now }).errors.length).toBe(1);
    expect(run(says(change({ do: 'remove', slot: 's6' })), { minutes: now - 25 }).errors[0]).toContain('still takes');
  });
  test('what needs care can’t be put early, but what was early before may stay', () => {
    const d = exampleData();
    d.limits = [{ on: { position: 'bent-forward' }, level: 'careful', note: '' }, { on: { position: 'deep-knee-bend' }, level: 'careful', note: '' }];
    expect(run(says(change({ do: 'remove', slot: 's6' })), {}, d).errors).toEqual([]);
    expect(run(says(change({ do: 'move', slot: 's3' })), {}, d).errors[0]).toContain('Barbell row needs care');
  });
  test('an exercise that’s there may stay though it wouldn’t be offered', () => {
    const d = exampleData();
    d.exercises['hack-squat']!.feels = 'hurts';
    expect(run(says(change({ do: 'replace', slot: 's1', ...slot('hack-squat', 2, 6, 8, 150) })), {}, d).errors).toEqual([]);
    expect(changeMessage(d, ask(), offer(d, ask()))).toContain('s1 | hack-squat | 4 × 6–8 | rest: 2–3 min | not suitable, avoid: you’ve marked it as hurting');
  });
  test('warns when a whole kind of work disappears, not when some of it stays', () => {
    const drop = (...ids: string[]) => run(says(...ids.map(slot => change({ do: 'remove', slot })))).warnings.filter(w => w.includes('no longer'));
    expect(drop('s6')).toEqual([]);
    expect(drop('s5', 's6')).toEqual(['The program no longer has any core work.']);
  });
  test('warns when a muscle falls behind in the week', () => {
    const { warnings } = run(says(change({ do: 'remove', slot: 's2' })));
    expect(warnings.some(w => w.startsWith('chest gets less work in the week: '))).toBe(true);
  });
});

describe('asking for a change', () => {
  test('sends one program to change and the rest of the week to look at', () => {
    const d = exampleData(), m = changeMessage(d, ask({ wish: 'Easier on my back' }), offer(d, ask()));
    expect(m).toContain('<program_to_change name="Squat focus"');
    expect(m).toContain('Hinge focus:\nromanian-deadlift | 4 × 8');
    expect(m).toContain('<wish>\nEasier on my back\n</wish>');
    d.programs['hinge-focus']!.archived = true;
    expect(changeMessage(d, ask(), offer(d, ask()))).not.toContain('Hinge focus');
  });
  test('the form takes only its own slots', () => {
    const d = exampleData(), s = JSON.stringify(changeSchema(squat(d), offer(d, ask())));
    expect(s).toContain('["","s1","s2","s3","s4","s5","s6"]');
    expect(readChanges({ ...says(), changes: [{ do: 'explode' }] })).toBeNull();
    expect(readChanges(says(change({ do: 'remove', slot: 's1' })))).not.toBeNull();
  });
  test('a bad answer gets one more try; the result is the program as it would be', async () => {
    const d = exampleData(), asked: Question[] = [], answers = [says(change({ do: 'remove', slot: 's99' })), says(change({ do: 'remove', slot: 's4' }))];
    const r = await changeProgram(d, ask(), async q => { asked.push(q); return answers[asked.length - 1]; });
    expect([r.ok, r.attempts.length, r.attempts[1]!.after!.slots.length]).toEqual([true, 2, 5]);
    expect(asked[1]!.message).toContain('- There is no slot "s99" to remove.');
    expect(squat(d).slots.length).toBe(6); // nothing saved
  });
});
