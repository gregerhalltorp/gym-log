import { test, expect } from 'bun:test';
import { newData } from '@trana/core/catalogue';
import { offer } from '../offer';
import { message } from '../prompt';
import { request, upperLower } from '@trana/core/testing';

test('a second suggestion: the first one and what should be different are in the question', () => {
  const { programs } = upperLower(), r = request({ again: { programs, comment: 'No dips' } }), offered = offer(newData(), r);
  const text = message(r, offered);
  expect(text).toContain('<your_last_suggestion>\n[{"name":"Upper 1"');
  expect(text).toContain('<what_they_want_different>\nNo dips');
  expect(message(request(), offered)).not.toContain('your_last_suggestion');
});
