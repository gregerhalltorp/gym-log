import { test, describe, expect } from 'bun:test';
import { offer, type Result } from '@features/generate';
import { newData } from '@shared/catalogue';
import { upperLower } from '../../src/features/generate/tests/answers';
import { readOutput } from '../claude-code';
import { readOptions } from '../generate';
import { overviewPage, reportPage } from '../report';
import { REQUESTS } from '../requests';

test('options: numbers, a model, all of them by default', () => {
  expect(readOptions([])).toMatchObject({ model: 'sonnet', show: false });
  expect(readOptions([]).numbers.length).toBe(REQUESTS.length);
  expect(readOptions(['9', '15', '--model', 'opus'])).toEqual({ numbers: [9, 15], model: 'opus', show: false });
  for (const bad of [['99'], ['0'], ['--model'], ['--model', '../x'], ['hello']]) expect(() => readOptions(bad)).toThrow();
});

test('every request offers exercises for every main part of the body it can', () => {
  for (const t of REQUESTS) expect(offer({ ...newData(), limits: t.limits }, t.request).exercises.length, t.name).toBeGreaterThan(20);
});

describe('what Claude Code prints', () => {
  test('the structured answer, or its own explanation', () => {
    expect(readOutput('{"is_error":false,"result":"","structured_output":{"a":1}}')).toEqual({ a: 1 });
    expect(() => readOutput('{"is_error":true,"result":"Not logged in"}')).toThrow('Not logged in');
    expect(() => readOutput('command failed')).toThrow('command failed');
  });
});

test('the report shows programs, numbers and what was wrong', () => {
  const data = newData(), t = REQUESTS[14]!, answer = { ...upperLower(), summary: 'Two | lines\nof text', missing: ['Muscle-ups'] };
  const bad = { answer, report: { errors: ['Upper 1: about 90 minutes; asked for 60.'], warnings: [] } };
  const result: Result = { ok: true, offered: offer(data, t.request), attempts: [bad, { answer, report: { errors: [], warnings: ['w'] } }] };
  const page = reportPage(15, t, data, result, 'sonnet');
  expect(page).toContain('**Usable**, on the second try');
  expect(page).toContain('Two / lines of text');
  expect(page).toContain('| Hack squat | 4 × 6–8 | 150 s |');
  expect(page).toContain('- Muscle-ups');
  expect(page).toContain('**Wrong the first time:**\n\n- Upper 1');
  expect(overviewPage('sonnet', [{ n: 15, name: t.name, file: 'x.md', result }])).toContain('| [15. Two upper, two lower](x.md) | yes | 2 | 0 | 1 |');
});
