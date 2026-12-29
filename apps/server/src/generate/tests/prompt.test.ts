import { expect, test } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import { request, upperLower } from '@trana/core/testing';
import { offer } from '../offer';
import { message } from '../prompt';

test('a second suggestion: the first one and what should be different are in the question', () => {
  const { programs } = upperLower();
  const r = request({ again: { programs, comment: 'No dips' } });
  const offered = offer(newData(), r);
  const text = message(r, offered);
  expect(text).toContain('<your_last_suggestion>\n[{"name":"Upper 1"');
  expect(text).toContain('<what_they_want_different>\nNo dips');
  expect(message(request(), offered)).not.toContain('your_last_suggestion');
});
