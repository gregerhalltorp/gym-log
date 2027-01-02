import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { change, exampleData, request, upperLower } from '@trana/core/testing';
import type { Data } from '@trana/core/types';
import { asRecords } from '../../scripts/as-records';
import { type ChangeBody, MakeBody } from '../api/schemas';
import { API } from '../api/versions';
import type { Ask } from '../generate';
import { MemoryRecords } from '../records/memory';
import { createServer } from '../server';
import type { AppLine, LogLine, Setup } from '../setup';
import { DAY, GIVE_UP, KEEP, MemoryStore } from '../store';

afterEach(() => mock.restore());

const four = request({ days: 4, split: 'upper-lower' });
const make = (more: Partial<MakeBody> = {}): MakeBody => ({
  id: 'q1',
  catalogue: 2,
  request: four,
  ...more,
});

/** Both of those invited have saved the example programs. */
function setUp(
  ask: Ask = async () => upperLower(),
  more: Partial<Setup> = {},
  data: Data = exampleData(),
  privacy?: number,
) {
  const records = new MemoryRecords();
  for (const u of ['u1', 'u2']) void records.save(u, asRecords(data, privacy), 0);
  const store = new MemoryStore();
  const log: LogLine[] = [];
  const apps: AppLine[] = [];
  const clock = { now: Date.UTC(2026, 11, 27, 12) };
  let asked = 0;
  const server = createServer({
    auth: async (t) =>
      ({
        me: { id: 'u1', email: 'Me@example.com' },
        friend: { id: 'u2', email: 'friend@example.com' },
        stranger: { id: 'u3', email: 'stranger@example.com' },
      })[t] ?? null,
    invited: ['me@example.com', 'friend@example.com'],
    store,
    records,
    deleteLogin: async () => {},
    limits: { perPerson: 2, everybody: 3 },
    origins: ['https://app.example'],
    ask: (used) => async (q) => {
      asked++;
      used({ model: 'm', input: 100, output: 10 });
      return ask(q);
    },
    log: (l) => (l.kind === 'app' ? apps.push(l) : log.push(l)),
    now: () => clock.now,
    ...more,
  });
  const call = async (path: string, body?: unknown, token: string | null = 'me') => {
    const res = await server(
      new Request(`https://server.example${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body:
          body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      }),
    );
    return { status: res.status, json: (await res.json()) as any };
  };
  return { server, call, store, log, apps, clock, asked: () => asked };
}

describe('getting in', () => {
  test('login first, and only those invited', async () => {
    const { call, asked } = setUp();
    expect(await call('/v1/suggestions', make(), null)).toEqual({
      status: 401,
      json: { error: 'login' },
    });
    expect((await call('/v1/suggestions', make(), 'nonsense')).status).toBe(401);
    expect(await call('/v1/me')).toEqual({ status: 200, json: { email: 'Me@example.com' } });
    expect(await call('/v1/me', undefined, 'stranger')).toEqual({
      status: 403,
      json: { error: 'not-invited' },
    });
    expect(await call('/v1/suggestions', make(), 'stranger')).toEqual({
      status: 403,
      json: { error: 'not-invited' },
    });
    expect(asked()).toBe(0);
  });
  test('not without having accepted the privacy notice', async () => {
    const { call, asked } = setUp(undefined, {}, exampleData(), 1);
    expect((await call('/v1/suggestions', make())).json).toMatchObject({
      error: 'privacy',
    });
    expect(asked()).toBe(0);
  });
  test('only the app’s own address may read answers in a browser', async () => {
    const { server } = setUp();
    const url = 'https://server.example/v1/suggestions';
    const preflight = (origin: string) =>
      server(
        new Request(url, {
          method: 'OPTIONS',
          headers: {
            origin,
            'access-control-request-method': 'POST',
            'access-control-request-headers': 'authorization,content-type',
          },
        }),
      );
    const ok = await preflight('https://app.example');
    expect([
      ok.status,
      ok.headers.get('access-control-allow-origin'),
      ok.headers.get('access-control-max-age'),
    ]).toEqual([204, 'https://app.example', '86400']);
    expect(ok.headers.get('access-control-allow-headers')!.split(/, ?/).sort()).toEqual([
      'authorization',
      'content-type',
      'if-none-match',
      'trana-app',
    ]);
    expect(ok.headers.get('access-control-allow-methods')).toContain('POST');
    expect(
      (await preflight('https://evil.example')).headers.get('access-control-allow-origin'),
    ).toBeNull();
    const evil = await server(
      new Request('https://server.example/v1/me', {
        headers: { origin: 'https://evil.example', authorization: 'Bearer me' },
      }),
    );
    expect([evil.headers.get('access-control-allow-origin'), evil.headers.get('vary')]).toEqual([
      null,
      'Origin',
    ]);
  });
  test('the app may read errors too, and nothing is kept on the way', async () => {
    const res = await setUp().server(
      new Request('https://server.example/v1/me', { headers: { origin: 'https://app.example' } }),
    );
    expect([
      res.status,
      res.headers.get('access-control-allow-origin'),
      res.headers.get('cache-control'),
      res.headers.get('vary'),
    ]).toEqual([401, 'https://app.example', 'no-store', 'Origin']);
  });
  test('addresses that don’t exist, and the wrong method', async () => {
    const { call } = setUp();
    const nothing = { status: 404, json: { error: 'not-found' } };
    expect([
      await call('/v1/nope'),
      await call('/v1/suggestions'),
      await call('/v1/me', {}),
    ]).toEqual([nothing, nothing, nothing]);
    expect((await call('/v1/nope', undefined, null)).status).toBe(401);
  });
  test('health says what it can reach, without looking every time', async () => {
    let looks = 0;
    let up = false;
    const { call, clock } = setUp(undefined, {
      checks: {
        claude: async () => {
          looks++;
          if (!up) throw new TypeError('down');
        },
        store: async () => {},
      },
    });
    spyOn(console, 'error').mockImplementation(() => {});
    expect(await call('/health', undefined, null)).toEqual({
      status: 503,
      json: { claude: 'TypeError', store: 'ok' },
    });
    up = true;
    expect((await call('/health', undefined, null)).status).toBe(503);
    expect(looks).toBe(1);
    clock.now += 61_000;
    expect(await call('/health', undefined, null)).toEqual({
      status: 200,
      json: { claude: 'ok', store: 'ok' },
    });
  });
});

describe('asking', () => {
  test('new programs', async () => {
    const { call, log } = setUp();
    const { status, json } = await call('/v1/suggestions', make());
    expect(status).toBe(200);
    expect(json).toMatchObject({ status: 'done', kind: 'programs', warnings: [] });
    expect(json.minutes).toHaveLength(json.answer.programs.length);
    expect(json.worked.scale).toEqual([0, 4, 7, 10, 13]); // the week’s
    expect(json.answer.programs.length).toBe(4);
    expect(log).toEqual([
      {
        kind: 'programs',
        status: 'done',
        tries: 1,
        warnings: 0,
        seconds: 0,
        input: 100,
        output: 10,
      },
    ]);
  });
  test('a change to a program', async () => {
    const { call } = setUp(async () => ({
      changes: [change({ do: 'remove', slot: 's4' })],
      name: '',
      summary: '',
      missing: [],
    }));
    const body: ChangeBody = {
      id: 'q1',
      request: { program: 'squat-focus', wish: 'No lunges', equipment: 'gym', level: 2 },
    };
    const { json } = await call('/v1/changes', body);
    expect(json).toMatchObject({ status: 'done', kind: 'change', after: { id: 'squat-focus' } });
    expect(json.minutes).toEqual({ before: expect.any(Number), after: expect.any(Number) });
    expect(json.after.slots.length).toBe(5);
    expect(
      (await call('/v1/changes', { ...body, request: { ...body.request, program: 'other' } })).json,
    ).toEqual({ error: 'not-found', detail: 'there is no such program' });
  });
  test('the same question again gives the same answer, without asking or counting twice', async () => {
    const { call, asked } = setUp();
    const first = await call('/v1/suggestions', make());
    expect(await call('/v1/suggestions', make())).toEqual(first);
    expect(await call('/v1/results/q1')).toEqual(first);
    expect(asked()).toBe(1);
  });
  test('a result is only for the one who asked, and not for ever', async () => {
    const { call, clock } = setUp();
    await call('/v1/suggestions', make());
    expect((await call('/v1/results/q1', undefined, 'friend')).status).toBe(404);
    clock.now += KEEP + 1;
    expect((await call('/v1/results/q1')).status).toBe(404);
  });
  test('while it’s working; and if the server disappeared, it counts as no answer', async () => {
    let answer = (_: unknown) => {};
    const { call, clock } = setUp(
      () =>
        new Promise((r) => {
          answer = r;
        }),
    );
    const waiting = call('/v1/suggestions', make());
    await Bun.sleep(1);
    expect((await call('/v1/results/q1')).json).toEqual({ status: 'working' });
    clock.now += GIVE_UP + 1;
    expect((await call('/v1/results/q1')).json).toEqual({
      status: 'failed',
      reason: 'unavailable',
    });
    answer(upperLower());
    expect((await waiting).json.status).toBe('done');
  });
});

describe('limits', () => {
  test('per person and for everybody, starting over the next day', async () => {
    const { call, clock } = setUp();
    const ask = async (id: string, who: string) => {
      const r = await call('/v1/suggestions', make({ id }), who);
      return r.json.error ?? r.json.status;
    };
    expect([await ask('a', 'me'), await ask('b', 'me'), await ask('c', 'me')]).toEqual([
      'done',
      'done',
      'too-many-today',
    ]);
    expect([await ask('a', 'friend'), await ask('b', 'friend')]).toEqual(['done', 'busy-today']);
    clock.now += DAY;
    expect(await ask('c', 'me')).toBe('done');
  });
  test('no answer isn’t counted, and may be asked again; the log doesn’t say what was asked', async () => {
    let down = true;
    const { call, log } = setUp(async () => {
      if (down) throw new Error('secret wish');
      return upperLower();
    });
    for (let i = 0; i < 3; i++)
      expect((await call('/v1/suggestions', make())).json).toEqual({
        status: 'failed',
        reason: 'unavailable',
      });
    down = false;
    expect((await call('/v1/suggestions', make())).json.status).toBe('done');
    expect(JSON.stringify(log)).not.toContain('secret');
  });
  test('two unusable answers do count, and what they used is kept per person', async () => {
    const { call, store } = setUp(async () => ({ hello: 1 }));
    expect((await call('/v1/suggestions', make())).json).toEqual({
      status: 'failed',
      reason: 'unusable',
    });
    expect([...store.usage]).toEqual([['2026-12 u1 m', { input: 200, output: 20 }]]);
  });
});

describe('when it breaks', () => {
  test('the app gets to know that, and nothing about why', async () => {
    const said: unknown[] = [];
    spyOn(console, 'error').mockImplementation((...a) => {
      said.push(...a);
    });
    const store = Object.assign(new MemoryStore(), {
      result: async () => {
        throw new TypeError('secret');
      },
    });
    expect(await setUp(undefined, { store }).call('/v1/results/q1')).toEqual({
      status: 500,
      json: { error: 'broken' },
    });
    expect([said.length > 0, JSON.stringify(said).includes('secret')]).toEqual([true, false]);
  });
});

describe('the app’s version', () => {
  const from = (server: (r: Request) => Promise<Response>, app?: string, token = 'me') =>
    server(
      new Request('https://server.example/v1/me', {
        headers: { authorization: `Bearer ${token}`, ...(app ? { 'trana-app': app } : {}) },
      }),
    );
  test('too old gets to know that, also before logging in', async () => {
    const { server } = setUp();
    const old = await from(server, 'web/1.0.0 api/0', 'nobody');
    expect([old.status, await old.json()]).toEqual([410, { error: 'update-needed' }]);
    const now = await from(server, `web/2.10.0 api/${API}`);
    expect(now.status).toBe(200);
  });
  test('apps from before the header are let in as number 1', async () => {
    const { server } = setUp();
    expect((await from(server)).status).toBe(200);
    expect((await from(server, 'something else')).status).toBe(200);
  });
  test('each one is logged once, without whose it is', async () => {
    const { server, apps } = setUp();
    for (const app of ['web/2.10.0 api/1', 'web/2.10.0 api/1', 'android/1.0 api/1'])
      await from(server, app);
    expect(apps).toEqual([
      { kind: 'app', app: 'web', version: '2.10.0', api: 1 },
      { kind: 'app', app: 'android', version: '1.0', api: 1 },
    ]);
  });
});

describe('what comes in', () => {
  const says = async (body: unknown) => {
    const { status, json } = await setUp().call('/v1/suggestions', body);
    expect(status).toBe(400);
    return json.detail as string;
  };
  const bad = (change: (b: any) => void) => {
    const b = JSON.parse(JSON.stringify(make()));
    change(b);
    return says(b);
  };
  test('has to be in our form', async () => {
    expect(await says('{')).toContain('JSON');
    expect(await says(' '.repeat(300_001))).toBe('too large');
    expect(await says([])).toContain('expected object');
    expect(
      await bad((b) => {
        b.request.days = 70;
      }),
    ).toStartWith('request.days: ');
    expect(
      await bad((b) => {
        b.request.equipment = ['rocket'];
      }),
    ).toStartWith('request.equipment: ');
    expect(
      await bad((b) => {
        b.request.wishes = 'x'.repeat(1001);
      }),
    ).toStartWith('request.wishes: ');
    expect(
      await bad((b) => {
        b.id = 'a b';
      }),
    ).toBe('id: has to be an id');
  });
  test('what we don’t know is dropped: older apps send more than we need', () => {
    const read = MakeBody.parse({
      ...make(),
      privacy: 2,
      person: { exercises: [] },
      request: { ...four, more: 1 },
    });
    expect(read).toEqual(make());
  });
  test('a second suggestion can say what the first one was', async () => {
    const again = { programs: upperLower().programs, comment: 'No dips' };
    expect(
      (await setUp().call('/v1/suggestions', make({ request: { ...four, again } }))).json.status,
    ).toBe('done');
    expect(
      await bad((b) => {
        b.request.again = { ...again, comment: 'x'.repeat(1001) };
      }),
    ).toStartWith('request.again.comment');
  });
  test('Claude gets what matters from the account, and nothing about workouts or notes', async () => {
    const d = exampleData();
    d.exercises['hack-squat']!.feels = 'hurts';
    d.exercises['bench-press']!.notes = 'secret note';
    d.programs['squat-focus']!.slots[0]!.hint = `slow down ${'x'.repeat(4000)}`;
    d.limits = [{ on: { joint: 'knee' }, level: 'careful', note: 'fine once warm' }];
    const id = '7b0c4c1e-6f0a-4a55-9a53-0d7f5a0f3a01';
    d.sessions[id] = {
      id,
      date: '2026-12-30',
      started: 1,
      program: 'squat-focus',
      programName: 'Squat focus',
      entries: [
        {
          slot: 's1',
          exercise: 'hack-squat',
          name: 'Hack squat',
          sets: [{ w: 123.5, r: 8 }],
          note: 'secret session',
          skipped: false,
        },
      ],
    };
    let question = '';
    const { call } = setUp(
      async (q) => {
        question = JSON.stringify(q);
        return { changes: [], name: '', summary: '', missing: ['x'] };
      },
      {},
      d,
    );
    const { json } = await call('/v1/changes', {
      id: 'q1',
      request: { program: 'squat-focus', wish: 'Shorter', equipment: 'gym', level: 2 },
    });
    expect(question).toContain('slow down');
    expect(question).toContain('Hinge focus');
    expect(question).toContain('not suitable');
    expect(question).not.toContain('secret');
    expect(question).not.toContain('123.5');
    expect(question).not.toContain('x'.repeat(400)); // only the beginning of a long text…
    expect(json.after.slots[0].hint.length).toBeGreaterThan(4000); // …but none of it is lost
  });
});
