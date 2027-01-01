import { beforeEach, describe, expect, test } from 'bun:test';
import { createApi } from '@features/account';
import type { Sent } from '@features/saving';
import { createLatest, type Get, WORKOUTS } from '../latest';

let kept: Map<string, string>;
let email: string | null;
let sent: Sent;
let labels: (string | null)[];
let answer: () => Response;
let now: number;
beforeEach(() => {
  kept = new Map();
  email = 'me@example.com';
  sent = { is: 'sent', refused: [] };
  labels = [];
  now = 1;
  answer = () => Response.json({ email: 'one' }, { headers: { etag: '"1"' } });
});
const open = () =>
  createLatest({
    api: createApi({
      token: async () => 'token',
      onOutdated: () => {},
      fetch: async (r) => {
        labels.push(r.headers.get('if-none-match'));
        return answer();
      },
    }),
    email: () => email,
    storage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
    sendAll: async () => sent,
    now: () => now++,
  });
const get: Get<{ email: string }> = (api, headers) => api.GET('/v1/me', { headers });

describe('asking and keeping', () => {
  test('the answer is there next time, and its label goes with the question', async () => {
    expect(open().seen('x')).toBeNull();
    expect(await open().ask('x', get)).toEqual({ is: 'there', data: { email: 'one' } });
    expect(open().seen<unknown>('x')).toEqual({ email: 'one' });
    answer = () => new Response(null, { status: 304 });
    expect(await open().ask('x', get)).toEqual({
      is: 'there',
      data: { email: 'one' }, // whoever asked may not have seen the first answer
    });
    expect(labels).toEqual([null, '"1"']);
    expect(open().seen<unknown>('x')).toEqual({ email: 'one' });
  });
  test('no connection: what was seen stays', async () => {
    await open().ask('x', get);
    answer = () => {
      throw new TypeError('offline');
    };
    expect(await open().ask('x', get)).toEqual({ is: 'offline' });
    expect(open().seen<unknown>('x')).toEqual({ email: 'one' });
  });
  test('nothing is asked before what’s been changed here is there', async () => {
    sent = { is: 'not-now' };
    expect(await open().ask('x', get)).toEqual({ is: 'offline' });
    sent = { is: 'login' };
    expect(await open().ask('x', get)).toEqual({ is: 'no', why: 'login' });
    expect(labels).toEqual([]);
  });
  test('what the server says no to', async () => {
    answer = () => Response.json({ error: 'not-found' }, { status: 404 });
    expect(await open().ask('x', get)).toEqual({ is: 'no', why: 'not-found' });
    answer = () => new Response('oops', { status: 502 });
    expect(await open().ask('x', get)).toEqual({ is: 'no', why: 'broken' });
  });
  test('never shown to someone else; still there when a login has run out', async () => {
    await open().ask('x', get);
    email = null;
    expect(open().seen('x')).not.toBeNull();
    email = 'you@example.com';
    expect(open().seen('x')).toBeNull();
    await open().ask('y', get);
    email = 'me@example.com';
    expect(open().seen('y')).toBeNull();
  });
  test('only the ones asked for last are kept, and always the workouts', async () => {
    await open().ask(WORKOUTS, get);
    for (let i = 0; i < 20; i++) await open().ask(`k${i}`, get);
    expect([open().seen('k0'), open().seen('k19')]).toEqual([null, { email: 'one' }]);
    expect(open().seen<unknown>(WORKOUTS)).toEqual({ email: 'one' });
  });
});
