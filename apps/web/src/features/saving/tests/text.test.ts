import { expect, test } from 'bun:test';
import { countText, savedText } from '../text';

test('what there is, in words', () => {
  const none = { sessions: 0, programs: 0, exercises: 0, limits: 0 };
  expect(countText(none)).toBe('');
  expect(countText({ ...none, sessions: 1 })).toBe('1 session');
  expect(countText({ sessions: 9, programs: 1, exercises: 4, limits: 2 })).toBe(
    '9 sessions, 1 program, 4 changed exercises and 2 limits',
  );
});

test('saved, on its way, or waiting for a connection', () => {
  const s = { busy: false, waiting: 0, refused: 0, offline: false, failed: false };
  expect(savedText(s)).toBe('Saved with your account.');
  expect(savedText({ ...s, busy: true })).toBe('Saved with your account.');
  expect(savedText({ ...s, busy: true, waiting: 2 })).toBe('Saving…');
  expect(savedText({ ...s, waiting: 3, refused: 2, offline: true })).toBe(
    '1 change waiting to be sent. There’s no connection right now.',
  );
  expect(savedText({ ...s, waiting: 2, failed: true })).toContain(
    '2 changes waiting to be sent. Something went wrong.',
  );
  expect(savedText({ ...s, offline: true })).toContain('no connection right now');
});
