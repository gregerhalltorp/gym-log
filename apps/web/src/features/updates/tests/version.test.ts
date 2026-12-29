import { describe, expect, test } from 'bun:test';
import { startNotice } from '../version';

describe('version notice', () => {
  test('first start: nothing to say, remember the version', () => {
    expect(startNotice(null, '2.1.0')).toEqual({ notice: null, remember: true });
  });
  test('after an update: say so once', () => {
    expect(startNotice('2.0.2', '2.1.0')).toEqual({
      notice: 'Updated to version 2.1.0',
      remember: true,
    });
    expect(startNotice('2.1.0', '2.1.0')).toEqual({ notice: null, remember: false });
  });
  test('the dev server says and stores nothing', () => {
    expect(startNotice('2.1.0', 'dev')).toEqual({ notice: null, remember: false });
  });
});
