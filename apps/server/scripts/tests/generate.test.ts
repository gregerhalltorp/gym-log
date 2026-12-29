import { describe, expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import { change, exampleData, slot, upperLower } from '@trana/core/testing';
import { changeProgram, offer, type Result } from '../../src/generate';
import { readOutput, readUsage } from '../claude-code';
import { readOptions } from '../generate';
import { changePage, overviewPage, reportPage } from '../report';
import { CHANGES, REQUESTS } from '../requests';

test('options: numbers, a model, all of them by default', () => {
  expect(readOptions([])).toMatchObject({ model: 'sonnet', show: false });
  expect(readOptions([]).numbers.length).toBe(REQUESTS.length);
  expect(readOptions(['9', '15', '--model', 'opus'])).toEqual({
    numbers: [9, 15],
    changes: [],
    model: 'opus',
    show: false,
  });
  expect(readOptions(['1', '--model', 'haiku', '--effort', 'low'])).toMatchObject({
    model: 'haiku',
    effort: 'low',
  });
  expect(readOptions(['changes'])).toMatchObject({
    numbers: [],
    changes: CHANGES.map((_, i) => i + 1),
  });
  expect(readOptions(['c2', '3'])).toMatchObject({ numbers: [3], changes: [2] });
  for (const bad of [
    ['99'],
    ['0'],
    ['c0'],
    ['c99'],
    ['--model'],
    ['--model', '../x'],
    ['--effort'],
    ['--effort', 'none'],
    ['hello'],
  ])
    expect(() => readOptions(bad)).toThrow();
});

test('every request offers exercises for every main part of the body it can', () => {
  for (const t of REQUESTS)
    expect(
      offer({ ...newData(), limits: t.limits }, t.request).exercises.length,
      t.name,
    ).toBeGreaterThan(20);
});

describe('what Claude Code prints', () => {
  test('the structured answer, or its own explanation', () => {
    expect(readOutput('{"is_error":false,"result":"","structured_output":{"a":1}}')).toEqual({
      a: 1,
    });
    expect(() => readOutput('{"is_error":true,"result":"Not logged in"}')).toThrow('Not logged in');
    expect(() => readOutput('command failed')).toThrow('command failed');
  });
  test('tokens used, or none if it doesn’t say', () => {
    expect(
      readUsage(
        '{"usage":{"input_tokens":5,"cache_creation_input_tokens":10,"cache_read_input_tokens":20,"output_tokens":7}}',
      ),
    ).toEqual({ input: 35, output: 7 });
    expect(readUsage('command failed')).toEqual({ input: 0, output: 0 });
  });
});

test('the report shows programs, numbers and what was wrong', () => {
  const data = newData();
  const t = REQUESTS[14]!;
  const answer = { ...upperLower(), summary: 'Two | lines\nof text', missing: ['Muscle-ups'] };
  const bad = {
    answer,
    report: { errors: ['Upper 1: about 90 minutes; asked for 60.'], warnings: [] },
  };
  const last = { answer, report: { errors: [], warnings: ['w'] } };
  const result: Result = {
    ok: true,
    offered: offer(data, t.request),
    attempts: [bad, last],
    last,
  };
  const page = reportPage(15, t, data, result, 'sonnet');
  expect(page).toContain('**Usable**, on the second try');
  expect(page).toContain('Two / lines of text');
  expect(page).toContain('| Hack squat | 4 × 6–8 | 150 s |');
  expect(page).toContain('- Muscle-ups');
  expect(page).toContain('**Wrong the first time:**\n\n- Upper 1');
  expect(
    overviewPage('sonnet', [
      { n: 15, name: t.name, file: 'x.md', result, seconds: 42, tokens: 900 },
    ]),
  ).toContain('| [15. Two upper, two lower](x.md) | yes | 2 | 0 | 1 | 42 | 900 |');
});

test('the report of a change shows what changed, and what the program becomes', async () => {
  const data = exampleData();
  const t = CHANGES[0]!;
  const answer = {
    changes: [
      {
        ...change({
          do: 'replace',
          slot: 's3',
          ...slot('chest-supported-dumbbell-row', 3, 8, 10, 75),
        }),
        why: 'Your chest is supported.',
      },
    ],
    name: '',
    summary: 'One swap.',
    missing: [],
  };
  const page = changePage(
    'c1',
    t,
    data,
    await changeProgram(data, t.request, async () => answer),
    'sonnet',
  );
  expect(page).toContain(
    '- **Barbell row → Chest-supported dumbbell row, 3 × 8–10.** Your chest is supported.',
  );
  expect(page).toContain('| Chest-supported dumbbell row | 3 × 8–10 | 75 s | changed |');
  expect(page).toContain('| Hack squat | 4 × 6–8 | 2–3 min |  |');
  for (const c of CHANGES) expect(data.programs[c.request.program], c.name).toBeDefined();
});
