import { describe, expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import { request, upperLower } from '@trana/core/testing';
import { generate, type Question } from '../generate';
import { offer } from '../offer';
import { exerciseLine, message, readAnswer, schema } from '../prompt';

const four = request({ days: 4, split: 'upper-lower' });
/** Answers with these in turn, and remembers what was asked. */
function fake(...answers: unknown[]) {
  const asked: Question[] = [];
  return {
    asked,
    ask: async (q: Question) => {
      asked.push(q);
      return answers[asked.length - 1];
    },
  };
}

describe('generate', () => {
  test('a good answer is asked for once', async () => {
    const { ask, asked } = fake(upperLower());
    const r = await generate(newData(), four, ask);
    expect([r.ok, r.attempts.length, asked.length]).toEqual([true, 1, 1]);
  });
  test('a bad one gets one more try, told what was wrong', async () => {
    const bad = { ...upperLower(), programs: upperLower().programs.slice(0, 3) };
    const { ask, asked } = fake(bad, upperLower());
    const r = await generate(newData(), four, ask);
    expect([r.ok, r.attempts.length]).toEqual([true, 2]);
    expect(asked[1]!.message).toStartWith(asked[0]!.message);
    expect(asked[1]!.message).toContain('- 3 programs; asked for 4.');
  });
  test('two bad ones: not usable, and no third try', async () => {
    const { ask, asked } = fake({ hello: 1 }, 'nonsense', upperLower());
    const r = await generate(newData(), four, ask);
    expect([r.ok, r.attempts.length, asked.length]).toEqual([false, 2, 2]);
    expect(r.attempts[1]).toMatchObject({
      answer: null,
      report: { errors: ['The answer doesn’t have the form asked for.'] },
    });
  });
});

describe('the prompt', () => {
  test('one line per exercise', () => {
    const d = newData();
    const exercise = d.exercises['hack-squat']!;
    expect(exerciseLine({ exercise, careful: '', late: false })).toBe(
      'hack-squat | squat | 1 | reps | quads 5 glutes 3 adductors 2 | machine',
    );
    expect(exerciseLine({ exercise, careful: 'deep knee bend', late: true })).toEndWith(
      ' | late: deep knee bend',
    );
    expect(exerciseLine({ exercise, careful: 'some strain on the knee', late: false })).toEndWith(
      ' | some strain on the knee',
    );
    expect(
      exerciseLine({ exercise: d.exercises['push-ups']!, careful: '', late: false }),
    ).toEndWith(' | nothing');
  });
  test('has the request, the wishes, what’s missing, and only what’s offered', () => {
    const r = request({ equipment: [], focus: ['calves'], wishes: 'I hate lunges' });
    const o = offer(newData(), r);
    const m = message(r, o);
    expect(m).toContain('exercises in each program: 52 (60 in all, 8 of them for warming up)');
    expect(m).toContain('Equipment: none');
    expect(m).not.toContain('little training time');
    expect(message(request({ days: 1, minutes: 20 }), o)).toContain('little training time');
    expect(m).toContain('calves 8.0');
    expect(m).toContain('<own_words>\nI hate lunges\n</own_words>');
    expect(m).toContain('nothing for vertical pulls');
    expect(m).not.toContain('bench-press');
  });
  test('the form only accepts offered ids', () => {
    const o = offer(newData(), request({ equipment: [] }));
    const s = JSON.stringify(schema(o));
    expect(s).toContain('"push-ups"');
    expect(s).not.toContain('"bench-press"');
  });
  test('reads an answer only in the right form', () => {
    expect(readAnswer(upperLower())).toEqual(upperLower());
    for (const bad of [
      null,
      'x',
      {},
      { ...upperLower(), missing: [1] },
      { ...upperLower(), programs: [{ name: 'A', slots: [{ exercise: 'plank' }] }] },
    ])
      expect(readAnswer(bad)).toBeNull();
  });
});
