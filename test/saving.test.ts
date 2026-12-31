// The app's saving against the real server code, both in memory: two phones, one account, and
// connections that break at the worst moment.

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { MemoryRecords } from '../apps/server/src/records/memory';
import { createServer } from '../apps/server/src/server';
import { MemoryStore } from '../apps/server/src/store';
import { createApi } from '../apps/web/src/features/account/api';
import { count, recordsOf } from '../apps/web/src/features/saving/records';
import { createSaving, type Status } from '../apps/web/src/features/saving/saving';
import { askForChange } from '../apps/web/src/features/suggest/asking';
import { changeQuestion } from '../apps/web/src/features/suggest/use';
import { newData } from '../packages/core/src/catalogue';
import { clone } from '../packages/core/src/data';
import { exampleData } from '../packages/core/src/testing';
import type { Data, Session } from '../packages/core/src/types';

// Put in by the web app's build, which this doesn't go through.
beforeAll(() => {
  Object.assign(globalThis, { __APP_VERSION__: 'test' });
});
afterAll(() => {
  Reflect.deleteProperty(globalThis, '__APP_VERSION__');
});

/** What went wrong that isn't a broken connection. */
const surprises: unknown[] = [];
afterEach(() => expect(surprises.splice(0)).toEqual([]));

let clock: number;
beforeEach(() => {
  clock = Date.UTC(2026, 11, 30, 12);
});

function cloud() {
  const deleted: string[] = [];
  /** What Claude was asked. */
  const questions: string[] = [];
  const server = createServer({
    auth: async (t) => ({ id: t, email: `${t}@example.com` }),
    deleteLogin: async (u) => {
      deleted.push(u);
    },
    invited: ['me@example.com', 'you@example.com'],
    store: new MemoryStore(),
    records: new MemoryRecords(),
    ask: () => async (q) => {
      questions.push(JSON.stringify(q));
      return { changes: [], name: '', summary: 'Nothing.', missing: ['x'] };
    },
    limits: { perPerson: 5, everybody: 5 },
    origins: [],
    now: () => clock,
  });
  return { server, deleted, questions };
}
type Cloud = ReturnType<typeof cloud>;

function phone(c: Cloud, data: Data = newData(), who = 'me') {
  const p = {
    data: clone(data),
    who: who as string | null,
    storage: new Map<string, string>(),
    /** What happens to the next requests: 'lost' (never got there) or 'unanswered' (it did). */
    trouble: [] as ('lost' | 'unanswered' | 'refused' | 'fine')[],
    sent: 0,
    status: { is: 'off' } as Status,
    replaced: [] as string[],
    /** Something the person does while a request is on its way. */
    meanwhile: undefined as (() => void) | undefined,
  };
  const api = createApi({
    token: async () => p.who,
    onOutdated: () => {},
    async fetch(r) {
      const how = p.trouble.shift() ?? 'fine';
      if (how === 'lost') throw new TypeError('offline');
      if (how === 'refused') return Response.json({ error: 'not-found' }, { status: 404 });
      if (r.method === 'POST') p.sent++;
      const res = await c.server(r);
      p.meanwhile?.();
      p.meanwhile = undefined;
      if (how === 'unanswered') throw new TypeError('offline');
      return res;
    },
  });
  const make = () =>
    createSaving({
      api,
      email: () => p.who && `${p.who}@example.com`,
      data: () => p.data,
      catchUp: () => {},
      change(change) {
        change(p.data);
        return true;
      },
      replace: (next) => {
        p.data = next;
      },
      storage: {
        getItem: (k) => p.storage.get(k) ?? null,
        setItem: (k, v) => void p.storage.set(k, v),
        removeItem: (k) => void p.storage.delete(k),
      },
      random: () => crypto.randomUUID(),
      now: () => clock,
      alone: (work) => work(),
      log: (_, e) => {
        if (!(e instanceof TypeError && e.message === 'offline')) surprises.push(e);
      },
      show: (s) => {
        p.status = s;
      },
      onLoginOver: () => {
        p.who = null;
      },
      onReplaced: (names) => p.replaced.push(...names),
    });
  let saving = make();
  return Object.assign(p, {
    /** Ask for a change to a program, the way the Change screen does. */
    async askFor(program: string, wish: string) {
      const asking = askForChange({
        api,
        storage: { getItem: () => null, setItem: () => {} },
        ready: async () => {
          const s = await saving.send();
          return s.is === 'sent' ? true : s.is === 'not-now' ? false : s.is;
        },
        catalogue: () => p.data.catalogue ?? 0,
        now: () => clock,
        newId: () => crypto.randomUUID(),
        wait: async (ms) => {
          clock += ms;
        },
        onAnswer: () => {},
      });
      const was = p.data.programs[program]!;
      await asking.ask(changeQuestion(was, wish, { equipment: 'gym', level: 2 }));
      await Bun.sleep(0); // Solid shows it a moment later
      return asking.problem() || (asking.suggestion()?.answer.answer.summary ?? '');
    },
    send: () => saving.send(),
    run: () => saving.run(),
    yes: () => saving.yes(),
    unsent: () => saving.unsent(),
    clear: () => saving.clear(),
    deleteAccount: () => saving.deleteAccount(),
    /** Close the app and open it again. */
    restart: () => {
      saving = make();
      saving.start();
    },
    log(note = '', at = clock): Session {
      const s: Session = {
        id: crypto.randomUUID(),
        date: '2026-12-30',
        started: at,
        updated: at,
        program: 'squat-focus',
        programName: 'Squat focus',
        entries: [
          {
            slot: 's1',
            exercise: 'hack-squat',
            name: 'Hack squat',
            sets: [{ w: 50, r: 8 }],
            note,
            skipped: false,
          },
        ],
      };
      p.data.sessions[s.id] = s;
      return s;
    },
    edit(id: string, note: string) {
      const s = p.data.sessions[id]!;
      s.entries[0]!.note = note;
      s.updated = ++clock;
    },
    note: (id: string) => p.data.sessions[id]?.entries[0]?.note,
    waiting: () => (p.status.is === 'on' ? p.status.waiting : -1),
  });
}
/** What's the person's own, to compare two phones. */
const own = (d: Data) => Object.fromEntries(recordsOf(d));

async function twoPhones() {
  const c = cloud();
  const a = phone(c, exampleData());
  await a.run();
  await a.yes();
  const b = phone(c);
  await b.run();
  return { c, a, b };
}

describe('the first time', () => {
  test('asks first, sends nothing before that, then everything; a new phone just gets it', async () => {
    const c = cloud();
    const a = phone(c, exampleData());
    a.log('heavy');
    a.data.exercises.plank!.notes = 'On elbows';
    delete a.data.exercises['bench-press'];
    a.data.limits = [{ on: { joint: 'knee' }, level: 'careful', note: 'ok warm' }];
    await a.run();
    expect(a.status).toEqual({
      is: 'ask',
      mine: { sessions: 1, programs: 3, exercises: 2, limits: 1 },
      theirs: null,
    });
    expect(a.sent).toBe(0);
    await a.yes();
    expect(a.status).toMatchObject({ is: 'on', waiting: 0, refused: 0, offline: false, at: clock });
    expect(a.storage.has('trana.before-account')).toBe(false);

    const b = phone(c);
    await b.run();
    expect(b.status).toMatchObject({ is: 'on', waiting: 0 });
    expect(own(b.data)).toEqual(own(a.data));
    expect(b.data.exercises['bench-press']).toBeUndefined();
    expect(b.sent).toBe(0);
  });

  test('two logs are put together only after a yes; the account’s programs count', async () => {
    const { c, a } = await twoPhones();
    a.log('on a');
    await a.run();
    const b = phone(c, exampleData());
    const mine = b.log('on b');
    b.data.programs['squat-focus']!.name = 'My own squats';
    await b.run();
    expect(b.status).toMatchObject({ is: 'ask', theirs: { sessions: 1, programs: 3 } });
    expect(Object.keys(b.data.sessions)).toEqual([mine.id]);
    await b.yes();
    await a.run();
    expect(Object.keys(b.data.sessions)).toHaveLength(2);
    expect(own(b.data)).toEqual(own(a.data));
    expect(b.data.programs['squat-focus']!.name).toBe('Squat focus');
    expect(b.replaced).toEqual(['Squat focus']);
  });

  test('broken off in the middle: goes on from there, and the copy is kept until it’s done', async () => {
    const c = cloud();
    const a = phone(c, exampleData());
    for (let i = 0; i < 120; i++) a.log(`${i}`, clock + i);
    await a.run();
    a.trouble = ['fine', 'fine', 'unanswered'];
    await a.yes();
    expect(a.status).toMatchObject({ is: 'on', offline: true });
    expect(a.waiting()).toBeGreaterThan(0);
    expect(a.storage.has('trana.before-account')).toBe(true);
    a.restart();
    await a.run();
    expect(a.waiting()).toBe(0);
    expect(a.storage.has('trana.before-account')).toBe(false);
    const b = phone(c);
    await b.run();
    expect(own(b.data)).toEqual(own(a.data));
    expect(b.replaced).toEqual([]);
  });
});

describe('the yes to the notice', () => {
  /** Said yes to an older notice, before there was anything to save. */
  function oldYes(): Data {
    const d = newData();
    d.settings.privacy = { version: 1, at: 1 };
    return d;
  }

  test('a new phone with an old yes uses the one in the account', async () => {
    const { c, a } = await twoPhones();
    const b = phone(c, oldYes());
    await b.run();
    expect(b.data.settings.privacy).toEqual(a.data.settings.privacy!);
    b.log('x');
    await b.run();
    await a.run();
    expect([b.waiting(), Object.keys(a.data.sessions).length]).toEqual([0, 1]);
  });

  test('a phone that was already stuck with one sends what’s been waiting', async () => {
    const { c, a } = await twoPhones();
    const b = phone(c);
    await b.run();
    b.data.settings.privacy = { version: 1, at: 1 };
    const known = JSON.parse(b.storage.get('trana.saved')!);
    delete known.known['settings settings'];
    b.storage.set('trana.saved', JSON.stringify(known)); // it has read past the account's yes
    b.log('x');
    b.restart();
    await b.run();
    await a.run();
    expect([b.waiting(), Object.keys(a.data.sessions).length]).toEqual([0, 1]);
  });

  test('without one anywhere it asks again, and sends nothing until then', async () => {
    const { a, b } = await twoPhones();
    a.data.settings.privacy = { version: 1, at: 1 };
    b.data.settings.privacy = { version: 1, at: 1 };
    a.log('x');
    const { sent } = a;
    await a.run();
    expect(a.status).toMatchObject({ is: 'ask', mine: { sessions: 1 }, again: true });
    expect(a.sent).toBe(sent);
    await a.yes();
    await b.run();
    expect([a.waiting(), Object.keys(b.data.sessions).length]).toEqual([0, 1]);
  });
});

describe('two phones', () => {
  test('changes, new things and deletions reach the other one', async () => {
    const { a, b } = await twoPhones();
    const s = a.log('x');
    a.data.programs['squat-focus']!.name = 'Squats';
    delete a.data.programs['hinge-focus'];
    a.data.exercises.plank!.feels = 'hurts';
    a.data.limits = [{ on: { position: 'hanging' }, level: 'avoid', note: '' }];
    await a.run();
    await b.run();
    expect(own(b.data)).toEqual(own(a.data));
    expect(b.note(s.id)).toBe('x');
    // Back to how the catalogue has it isn't a deletion.
    delete b.data.exercises.plank!.feels;
    b.data.limits = [];
    delete b.data.sessions[s.id];
    await b.run();
    await a.run();
    expect(a.data.exercises.plank).toBeDefined();
    expect(a.data.exercises.plank!.feels).toBeUndefined();
    expect([a.data.limits, a.data.sessions]).toEqual([[], {}]);
    expect(own(b.data)).toEqual(own(a.data));
  });

  test('a workout on each without a connection: both are saved', async () => {
    const { a, b } = await twoPhones();
    a.trouble = ['lost'];
    b.trouble = ['lost'];
    a.log('one');
    b.log('two');
    await a.run();
    await b.run();
    expect([a.status, b.status]).toMatchObject([
      { is: 'on', offline: true, waiting: 1 },
      { is: 'on', offline: true, waiting: 1 },
    ]);
    await a.run();
    await b.run();
    await a.run();
    const notes = (d: Data) =>
      Object.values(d.sessions)
        .map((s) => s.entries[0]!.note)
        .sort();
    expect([notes(a.data), notes(b.data)]).toEqual([
      ['one', 'two'],
      ['one', 'two'],
    ]);
  });

  test('the same workout changed on both: the last edited stays, wherever it’s sent first', async () => {
    for (const lastFirst of [true, false]) {
      const { a, b } = await twoPhones();
      const { id } = a.log('first');
      await a.run();
      await b.run();
      a.edit(id, 'older');
      b.edit(id, 'last');
      for (const p of lastFirst ? [b, a, b] : [a, b, a]) await p.run();
      expect([a.note(id), b.note(id)]).toEqual(['last', 'last']);
    }
  });

  test('a program changed on both: the first one there stays, and the other is told', async () => {
    const { a, b } = await twoPhones();
    a.data.programs['squat-focus']!.name = 'From A';
    b.data.programs['squat-focus']!.name = 'From B';
    await a.run();
    await b.run();
    expect(b.data.programs['squat-focus']!.name).toBe('From A');
    expect(b.replaced).toEqual(['From A']);
    expect([a.replaced, b.waiting()]).toEqual([[], 0]);
  });
});

describe('when things go wrong', () => {
  test('the reply gets lost: sent again, and it’s still one', async () => {
    const { a, b } = await twoPhones();
    a.log('x');
    a.trouble = ['unanswered'];
    await a.run();
    expect(a.waiting()).toBe(1);
    a.restart();
    await a.run();
    await b.run();
    expect([a.waiting(), Object.keys(b.data.sessions).length, a.replaced]).toEqual([0, 1, []]);
  });

  test('the reply gets lost and then it’s changed again: that isn’t someone else’s change', async () => {
    const { a, b } = await twoPhones();
    a.data.programs['squat-focus']!.name = 'One';
    a.trouble = ['unanswered'];
    await a.run();
    a.data.programs['squat-focus']!.name = 'Two';
    await a.run();
    await b.run();
    expect([a, b].map((p) => p.data.programs['squat-focus']!.name)).toEqual(['Two', 'Two']);
    expect(a.replaced).toEqual([]);
  });

  test('changed while it’s being sent: the change is sent too', async () => {
    const { a, b } = await twoPhones();
    const { id } = a.log('before');
    a.meanwhile = () => a.edit(id, 'after');
    await a.run();
    await b.run();
    expect([a.note(id), b.note(id), a.waiting()]).toEqual(['after', 'after', 0]);
  });

  test('the phone loses its log: it’s fetched, never deleted from the account', async () => {
    const { a, b } = await twoPhones();
    a.log('x');
    await a.run();
    a.data = newData(); // the browser threw it away, but not what we remember about the server
    a.restart();
    await a.run();
    await b.run();
    expect(count(recordsOf(a.data).values())).toMatchObject({ sessions: 1, programs: 3 });
    expect(own(b.data)).toEqual(own(a.data));
  });

  test('one thing the server doesn’t accept doesn’t stop the rest, or get sent for ever', async () => {
    const { a, b } = await twoPhones();
    a.data.programs['squat-focus']!.name = 'x'.repeat(500);
    a.log('one');
    a.log('two');
    await a.run();
    expect(a.status).toMatchObject({ waiting: 1, refused: 1 });
    await b.run();
    expect(Object.keys(b.data.sessions)).toHaveLength(2);
    const { sent } = a;
    await a.run();
    expect(a.sent).toBe(sent);
    a.data.programs['squat-focus']!.name = 'Squats';
    await a.run();
    expect(a.status).toMatchObject({ waiting: 0, refused: 0 });
  });
});

test('if the server says no for some other reason, it’s said, and tried again', async () => {
  const { a } = await twoPhones();
  a.log('x');
  a.trouble = ['refused'];
  await a.run();
  expect(a.status).toMatchObject({ is: 'on', waiting: 1, failed: true, offline: false });
  expect(surprises.splice(0)).toHaveLength(1);
  await a.run();
  expect(a.status).toMatchObject({ is: 'on', waiting: 0, failed: false });
});

describe('asking for a change', () => {
  test('Claude gets what was changed on the phone a moment ago, also when the connection comes and goes', async () => {
    const { c, a } = await twoPhones();
    a.log('secret note');
    a.data.programs['squat-focus']!.slots[0]!.reps = '13–17';
    a.data.limits = [{ on: { joint: 'knee' }, level: 'avoid', note: '' }];
    a.trouble = ['lost', 'unanswered'];
    expect(await a.askFor('squat-focus', 'Shorter')).toBe('Nothing.');
    expect(c.questions).toHaveLength(1);
    expect(c.questions[0]).toContain('13–17');
    expect(c.questions[0]).toContain('not suitable');
    expect(c.questions[0]).not.toContain('secret');
  });

  test('and what was changed on the other phone', async () => {
    const { c, a, b } = await twoPhones();
    b.data.programs['hinge-focus']!.name = 'From the other phone';
    await b.run();
    await a.askFor('squat-focus', 'Shorter');
    expect(c.questions[0]).toContain('From the other phone');
  });

  test('nothing is asked before the log is with the account', async () => {
    const { c, a } = await twoPhones();
    const b = phone(c, exampleData());
    b.log('mine');
    expect(await b.askFor('squat-focus', 'Shorter')).toBe('choose');
    a.who = null;
    expect(await a.askFor('squat-focus', 'Shorter')).toBe('login');
    expect(c.questions).toEqual([]);
  });

  test('says which things the server hasn’t accepted', async () => {
    const { a } = await twoPhones();
    a.data.programs['squat-focus']!.name = 'x'.repeat(500);
    expect(await a.send()).toEqual({ is: 'sent', refused: ['program squat-focus'] });
  });
});

describe('when the app starts', () => {
  test('it knows what’s here without asking: nobody is sent to the login screen in the gym', async () => {
    const { a } = await twoPhones();
    a.log('x');
    a.restart();
    expect(a.status).toMatchObject({ is: 'on', waiting: 1 });
    a.who = null; // the login has run out
    a.restart();
    expect(a.status).toMatchObject({ is: 'off', was: 'me@example.com' });
    await a.run();
    expect(a.status).toMatchObject({ is: 'off', was: 'me@example.com' });
    a.who = 'me';
    await a.run();
    expect(a.status).toMatchObject({ is: 'on', waiting: 0 });
    const never = phone(cloud(), exampleData());
    never.who = null;
    never.restart();
    expect(never.status).toEqual({ is: 'off', offline: false });
  });
});

describe('leaving', () => {
  test('logging out takes the log off the phone, logging in brings it back', async () => {
    const { a, b } = await twoPhones();
    const before = own(a.data);
    a.log('last one');
    a.trouble = ['lost'];
    expect(await a.unsent()).toBe(1);
    expect(await a.unsent()).toBe(0);
    a.clear();
    expect(count(recordsOf(a.data).values())).toMatchObject({ sessions: 0, programs: 0 });
    expect(a.storage.size).toBe(0);
    a.restart();
    await a.run();
    await b.run();
    expect(Object.keys(own(a.data)).length).toBe(Object.keys(before).length + 1);
    expect(own(b.data)).toEqual(own(a.data));
  });

  test('nothing that’s on its way comes back after logging out', async () => {
    const { a, b } = await twoPhones();
    b.log('late');
    await b.run();
    a.meanwhile = () => a.clear();
    await a.run();
    expect([a.data.sessions, a.storage.size]).toEqual([{}, 0]);
  });

  test('someone else logs in on the same phone: nothing is mixed', async () => {
    const { a } = await twoPhones();
    a.log('mine');
    a.who = 'you';
    await a.run();
    expect(a.status).toEqual({ is: 'other', email: 'me@example.com' });
    a.clear();
    a.restart();
    await a.run();
    expect(a.status).toMatchObject({ is: 'ask', theirs: null, mine: { sessions: 0 } });
  });

  test('not invited: stays on the phone', async () => {
    const p = phone(cloud(), exampleData(), 'stranger');
    await p.run();
    expect(p.status).toEqual({ is: 'uninvited' });
  });

  test('deleting the account: the log stays on this phone, and another one doesn’t put it back', async () => {
    const { c, a, b } = await twoPhones();
    a.log('x');
    await a.run();
    expect(await a.deleteAccount()).toBe(true);
    expect(c.deleted).toEqual(['me']);
    expect(Object.keys(a.data.sessions)).toHaveLength(1);
    expect(a.data.settings).toEqual({});
    b.log('y');
    await b.run();
    expect(b.who).toBeNull();
    expect(Object.keys(b.data.sessions).length).toBeGreaterThan(0);
  });
});
