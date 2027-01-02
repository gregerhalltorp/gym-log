// Your programs, through the whole server.

import { beforeEach, describe, expect, test } from 'bun:test';
import { PRIVACY } from '@trana/core/programs';
import { exampleData } from '@trana/core/testing';
import { asRecords } from '../../scripts/as-records';
import { MemoryRecords } from '../records/memory';
import { createServer } from '../server';
import { MemoryStore } from '../store';

const AT = 1_790_000_000_000;
let records: MemoryRecords;
let server: (req: Request) => Promise<Response>;
async function call(method: string, path = '', body?: unknown) {
  const res = await server(
    new Request(`https://server.example/v1/programs${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: 'Bearer me' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
  );
  return { status: res.status, json: (await res.json()) as any };
}
interface Listed {
  id: string;
  name: string;
  version: number;
  archived: boolean;
  logged: boolean;
  previous: unknown;
  slots: { id: string }[];
}
const list = async (): Promise<Listed[]> => (await call('GET')).json.programs;
const find = async (id: string) => (await list()).find((p) => p.id === id);

beforeEach(async () => {
  records = new MemoryRecords();
  const settings = { privacy: { version: PRIVACY, at: 1 } };
  await records.save(
    'me',
    [
      ...asRecords(exampleData()).filter((r) => r.kind !== 'settings'),
      { kind: 'settings', id: 'settings', base: 0, data: settings },
      {
        kind: 'session',
        id: '7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a01',
        base: 0,
        data: {
          id: '7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a01',
          date: '2026-12-30',
          started: 1,
          updated: 1,
          program: 'squat-focus',
          programName: 'Squat focus',
          entries: [],
        },
      },
    ],
    0,
  );
  server = createServer({
    auth: async (t) => ({ id: t, email: `${t}@example.com` }),
    deleteLogin: async () => {},
    invited: ['me@example.com'],
    store: new MemoryStore(),
    records,
    ask: () => () => Promise.reject(new Error('not asked')),
    limits: { perPerson: 0, everybody: 0 },
    origins: ['https://app.example'],
    now: () => AT,
  });
});

describe('your programs', () => {
  test('what there is', async () => {
    expect((await list()).map((p) => [p.id, p.logged, p.archived, p.previous])).toEqual([
      ['squat-focus', true, false, null],
      ['hinge-focus', false, false, null],
      ['strength-and-carries', false, false, null],
    ]);
  });

  test('saved, unless it was changed somewhere else since', async () => {
    const p = (await find('squat-focus'))!;
    const body = { version: p.version, name: 'Legs', slots: p.slots.slice(1) };
    expect(await call('PUT', '/squat-focus', body)).toEqual({
      status: 200,
      json: { programs: ['squat-focus'] },
    });
    const now = (await find('squat-focus'))!;
    expect([now.name, now.slots.length, now.version > p.version]).toEqual(['Legs', 5, true]);
    const again = await call('PUT', '/squat-focus', body);
    expect([again.status, again.json.error]).toEqual([409, 'changed']);
  });

  test('a change that was asked for, and back again', async () => {
    const p = (await find('squat-focus'))!;
    const body = { version: p.version, name: 'Short', slots: [], wish: 'shorter' };
    await call('PUT', '/squat-focus', body);
    expect((await find('squat-focus'))!.previous).toEqual({ wish: 'shorter', at: AT });
    await call('DELETE', '/squat-focus/previous?back=true');
    expect(await find('squat-focus')).toMatchObject({
      name: 'Squat focus',
      slots: p.slots,
      previous: null,
    });
  });

  test('new ones, in place of the others', async () => {
    const slots = [{ id: null, exercise: 'plank', sets: 3, reps: '45 s', rest: '', hint: '' }];
    const made = await call('POST', '', {
      programs: [{ name: 'Squat focus', slots }],
      archiveOthers: true,
    });
    expect(made.json).toEqual({ programs: ['squat-focus-2'] });
    expect((await list()).map((p) => [p.id, p.archived])).toEqual([
      ['squat-focus', true],
      ['hinge-focus', true],
      ['strength-and-carries', true],
      ['squat-focus-2', false],
    ]);
  });

  test('archived and back; only one without workouts can be deleted', async () => {
    await call('PUT', '/squat-focus/archived', { archived: true });
    expect((await find('squat-focus'))!.archived).toBe(true);
    await call('PUT', '/squat-focus/archived', { archived: false });
    expect((await find('squat-focus'))!.archived).toBe(false);
    expect((await call('DELETE', '/squat-focus')).status).toBe(400);
    expect((await call('DELETE', '/hinge-focus')).status).toBe(200);
    expect(await find('hinge-focus')).toBeUndefined();
    expect((await call('DELETE', '/hinge-focus')).status).toBe(404);
  });

  test('not with exercises that don’t exist', async () => {
    const slots = [{ id: null, exercise: 'levitation', sets: 3, reps: '8', rest: '', hint: '' }];
    const { status, json } = await call('POST', '', { programs: [{ name: 'X', slots }] });
    expect([status, json.detail]).toEqual([400, 'there is no exercise "levitation"']);
  });

  test('nothing is saved for someone who hasn’t said yes to the notice', async () => {
    const there = (await records.read('me', ['settings']))![0]!;
    await records.save(
      'me',
      [{ kind: 'settings', id: 'settings', base: there.version, data: {} }],
      0,
    );
    const { status, json } = await call('PUT', '/squat-focus/archived', { archived: true });
    expect([status, json.error]).toEqual([403, 'privacy']);
  });
});
