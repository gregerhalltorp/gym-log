import { describe, expect, test } from 'bun:test';
import type { ProgramRequest } from '@trana/core/programs';
import { flush } from 'solid-js';
import { fakeApi } from '../../../../test/fake-api';
import { type AskingDeps, again, askForPrograms as createAsking, PATIENCE } from '../asking';
import { formProblem, inShort, START, toRequest } from '../form';

const done = {
  status: 'done',
  kind: 'programs',
  answer: { programs: [{ name: 'A', slots: [] }], summary: 's', missing: [] },
  warnings: [],
};
type Say = 'offline' | 'loggedout' | [number, unknown];

function setUp(says: Say[], stored = '', ready: (boolean | string)[] = []) {
  const box = { checked: 0, stored, now: 1000, bodies: [] as any[], answered: 0, n: 0 };
  const deps: AskingDeps<ProgramRequest> = {
    storage: {
      getItem: () => box.stored,
      setItem: (_, v) => {
        box.stored = v;
      },
    },
    api: fakeApi((path, body) => {
      expect(path).toBe('/v1/suggestions');
      box.bodies.push(body);
      const say = says.shift() ?? 'offline';
      if (say === 'offline') throw new TypeError('offline');
      return say === 'loggedout' ? [401, { error: 'login' }] : say;
    }),
    ready: async () => {
      box.checked++;
      return ready.shift() ?? true;
    },
    catalogue: () => 2,
    now: () => box.now,
    newId: () => `q${++box.n}`,
    wait: async (ms) => {
      box.now += ms;
    },
    onAnswer: () => {
      box.answered++;
    },
  };
  const asking = createAsking(deps);
  return { box, asking, ids: () => box.bodies.map((b) => b.id), open: () => createAsking(deps) };
}
const request = toRequest(START);

describe('the form', () => {
  test('one question about what for becomes a goal or an activity', () => {
    expect(toRequest({ ...START, what: 'muscle' })).toMatchObject({
      goal: 'muscle',
      equipment: 'gym',
    });
    expect('purpose' in toRequest(START)).toBe(false);
    expect(toRequest({ ...START, what: 'running', phase: 'keep', kit: 'none' })).toMatchObject({
      goal: 'general',
      purpose: { activity: 'running', phase: 'keep' },
      equipment: [],
    });
    expect([inShort(request), inShort(toRequest({ ...START, days: 1, what: 'running' }))]).toEqual([
      '3 days of about 60 minutes, all-round.',
      '1 day of about 60 minutes, for running.',
    ]);
  });
  test('“only some things” needs some things', () => {
    expect(formProblem({ ...START, kit: 'some' })).not.toBe('');
    expect(formProblem({ ...START, kit: 'some', equipment: ['bands'] })).toBe('');
  });
});

describe('asking', () => {
  test('an answer is kept, also after a restart', async () => {
    const { asking, box, open } = setUp([[200, done]]);
    const going = asking.ask(request);
    flush();
    expect(asking.waiting()).toEqual({ request });
    await going;
    flush();
    expect([asking.waiting(), asking.suggestion()!.answer.summary, box.answered]).toEqual([
      null,
      's',
      1,
    ]);
    expect(open().suggestion()!.answer.summary).toBe('s');
    asking.discard();
    expect(open().suggestion()).toBeNull();
  });
  test('a lost connection, or a server still working: the same question again', async () => {
    const { asking, ids } = setUp(['offline', [200, { status: 'working' }], [200, done]]);
    await asking.ask(request);
    flush();
    expect(ids()).toEqual(['q1', 'q1', 'q1']);
    expect(asking.suggestion()).not.toBeNull();
  });
  test('the app was closed while waiting: it carries on, even much later', async () => {
    for (const later of [1000, 3_600_000]) {
      const { asking, box, open, ids } = setUp([]);
      void asking.ask(request);
      asking.cancel();
      box.stored = JSON.stringify({ asked: { id: 'old', request, since: box.now } });
      box.now += later;
      box.bodies = [];
      const says = setUp([[200, done]], box.stored);
      says.box.now = box.now;
      await says.asking.resume();
      flush();
      expect(says.ids()).toEqual(['old']);
      expect(says.asking.suggestion()).not.toBeNull();
      void open;
      void ids;
    }
  });
  test('no connection at all: gives up in the end, and can ask again', async () => {
    const { asking, box } = setUp([]);
    await asking.ask(request);
    flush();
    expect(box.now).toBeGreaterThanOrEqual(PATIENCE);
    expect([asking.waiting(), asking.problem()]).toEqual([
      null,
      'No answer. Check your connection and try again.',
    ]);
    expect(JSON.parse(box.stored).asked).toBeUndefined();
  });
  test('what the server says no to is said in words, and not asked again', async () => {
    for (const [say, text] of [
      ['loggedout', 'logged out'],
      [[403, { error: 'not-invited' }], 'isn’t invited'],
      [[429, { error: 'too-many-today' }], 'tomorrow'],
      [[500, { error: 'broken' }], 'went wrong'],
      [[200, { status: 'failed', reason: 'unusable' }], 'didn’t manage'],
      [[200, { status: 'failed', reason: 'unavailable' }], 'didn’t answer'],
    ] as [Say, string][]) {
      const { asking, box } = setUp([say]);
      await asking.ask(request);
      flush();
      expect(asking.problem()).toContain(text);
      expect(box.bodies.length).toBe(1);
    }
  });
  test('only the form is sent, once everything else is with the account', async () => {
    const { asking, box } = setUp(['offline', [200, done]], '', [false, false, true]);
    await asking.ask(request);
    flush();
    expect(asking.suggestion()).not.toBeNull();
    expect(box.bodies).toEqual(Array(2).fill({ id: 'q1', catalogue: 2, request }));
    expect(box.checked).toBe(3); // not again when only the question got lost
  });
  test('if that can’t be done, it says why and asks nothing', async () => {
    const { asking, box } = setUp([], '', ['Two logs.']);
    await asking.ask(request);
    flush();
    expect([asking.problem(), asking.waiting(), box.bodies.length]).toEqual(['Two logs.', null, 0]);
  });
  test('cancelled: the answer that comes anyway isn’t shown', async () => {
    const { asking, box } = setUp([[200, done]]);
    const going = asking.ask(request);
    asking.cancel();
    await going;
    flush();
    expect([asking.suggestion(), asking.waiting(), box.answered]).toEqual([null, null, 0]);
  });
  test('try again sends the last suggestion and the comment, as a new question', async () => {
    const { asking, box, ids } = setUp([
      [200, done],
      [200, done],
      [200, done],
    ]);
    await asking.ask(request);
    flush();
    await asking.ask(again(asking.suggestion()!, 'No dips'));
    flush();
    await asking.ask(again(asking.suggestion()!, 'More calves'));
    flush();
    expect(ids()).toEqual(['q1', 'q2', 'q3']);
    expect(box.bodies[2].request).toEqual({
      ...request,
      again: { programs: done.answer.programs, comment: 'More calves' },
    });
  });
});
