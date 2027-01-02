// Component tests for the History screen, in happy-dom (see test/solid-setup.ts), with a
// made-up server.

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { answered, type FakeLatest, fakeLatest } from '../../../../test/fake-latest';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../History';
import type { PastSession } from '../list';

let fake: FakeContext;
let server: FakeLatest;
let view: Screen;
let there: PastSession[];

const session = (id: string, date: string, program: string): PastSession => ({
  id,
  date,
  program,
  programName: program === 'legs' ? 'Legs' : 'Arms',
  n: 1,
  started: Date.parse(`${date}T10:00:01`),
  finished: Date.parse(`${date}T10:48:30`),
  entries: [
    {
      exercise: 'x',
      name: 'First lift',
      note: '',
      skipped: false,
      measure: 'reps',
      load: 'total',
      sets: [{ w: 30, r: 8 }],
    },
  ],
});
const programs = [
  { id: 'legs', name: 'Legs' },
  { id: 'arms', name: 'Arms' },
];
/** Two at a time. */
function history(path: string): [number, unknown] {
  const q = new URL(path, 'https://x').searchParams;
  const all = there.filter((s) => !q.get('program') || s.program === q.get('program'));
  const from = all.findIndex((s) => s.id === q.get('before')) + 1;
  return [200, { programs, sessions: all.slice(from, from + 2), more: all.length > from + 2 }];
}

beforeEach(async () => {
  there = [session('c', '2026-12-05', 'legs'), session('b', '2026-12-03', 'arms')];
  const d = exampleData();
  d.sessions = { b: { id: 'b' } as never, c: { id: 'c' } as never };
  fake = fakeContext(d);
  server = fakeLatest(history);
  view = screen(create(fake.ctx, server.latest));
  view.show();
  flush();
});
afterEach(() => view.hide());

const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const ids = () => all('.ses').map((a) => a.dataset.id);
const come = () => answered(flush);
/** No answers until the function it gives is called. */
function hold(): () => void {
  const { promise, resolve } = Promise.withResolvers<void>();
  server.wait = promise;
  return resolve;
}
function click(sel: string): void {
  $(sel)!.click();
  flush();
}
const open = (id: string) => click(`.ses[data-id="${id}"] [data-a="more"]`);
/** Leave the screen, and come back. */
function again(): void {
  view.hide();
  view.show();
  flush();
}

describe('History screen', () => {
  test('fetches the sessions, and shows them newest first with their results', async () => {
    server = fakeLatest(history);
    const go = hold();
    view.hide();
    view = screen(create(fake.ctx, server.latest));
    view.show();
    await come();
    expect($('#hlist')!.textContent).toBe('Fetching your workouts…');
    go();
    await come();
    expect(ids()).toEqual(['c', 'b']);
    expect($('#hlist h2')!.textContent).toBe('December 2026');
    expect(all('.ses h3').map((x) => x.textContent)).toEqual([
      'LegsSaturday 5 December48 min1 set',
      'ArmsThursday 3 December48 min1 set',
    ]);
    expect($('#hmore')).toBeNull();
  });

  test('next time, what was there is shown at once, and then what’s new', async () => {
    await come();
    there = [session('d', '2026-12-06', 'legs'), ...there];
    const go = hold();
    again();
    await come();
    expect(ids()).toEqual(['c', 'b']);
    go();
    await come();
    expect(ids()).toEqual(['d', 'c']);
  });

  test('without a connection, what was seen last time stays; or it says why there’s nothing', async () => {
    await come();
    server.answer = () => 'offline';
    again();
    await come();
    expect(ids()).toEqual(['c', 'b']);
    click('#hfilt [data-f="legs"]');
    await come();
    expect($('#hlist')!.textContent).toContain('No connection.');
    expect(all('#hfilt button').map((x) => x.textContent)).toEqual(['All', 'Legs', 'Arms']);
  });

  test('filters by program', async () => {
    await come();
    click('#hfilt [data-f="legs"]');
    await come();
    expect(ids()).toEqual(['c']);
    expect(all('#hfilt [aria-pressed="true"]').map((b) => b.textContent)).toEqual(['Legs']);
    there = [];
    click('#hfilt [data-f="arms"]');
    await come();
    expect($('#hlist .empty')!.textContent).toBe('No sessions logged yet.');
  });

  test('older ones come with a button, some at a time', async () => {
    there = 'abcde'.split('').map((id) => session(id, '2026-12-01', 'legs'));
    again();
    await come();
    expect(ids()).toEqual(['a', 'b']);
    click('#hmore');
    await come();
    expect(ids()).toEqual(['a', 'b', 'c', 'd']);
    server.answer = () => 'offline';
    click('#hmore');
    await come();
    expect($('#hlist .stat')!.textContent).toContain('Couldn’t fetch them');
    server.answer = history;
    click('#hmore');
    await come();
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect($('#hmore')).toBeNull();
    expect(server.asked.slice(-1)).toEqual(['/v1/history?before=d']);
  });

  test('a tap shows what was done, one session at a time', async () => {
    await come();
    expect($('.ses dl')).toBeNull();
    open('c');
    expect($('.ses[data-id="c"] dl')!.textContent).toBe('First lift30 kg × 8');
    open('b');
    expect(all('.ses dl')).toHaveLength(1);
    open('b');
    expect(all('.ses dl')).toHaveLength(0);
  });

  test('a heading for each month', async () => {
    there = [session('d', '2027-01-01', 'legs'), session('c', '2026-12-05', 'legs')];
    again();
    await come();
    expect(all('#hlist h2').map((h) => h.textContent)).toEqual(['January 2027', 'December 2026']);
  });

  test('Open shows the session in Train', async () => {
    await come();
    open('b');
    click('.ses[data-id="b"] [data-a="open"]');
    expect(fake.went).toEqual([['train', { program: 'arms', date: '2026-12-03', n: 1 }]]);
  });

  test('Delete asks once more; it’s gone at once, also before the server knows', async () => {
    await come();
    open('c');
    click('.ses[data-id="c"] [data-a="del"]');
    click('.ses[data-id="c"] [data-a="cancel"]');
    expect(ids().length).toBe(2);
    click('.ses[data-id="c"] [data-a="del"]');
    click('.ses[data-id="c"] [data-a="del2"]');
    expect(ids()).toEqual(['b']);
    expect(Object.keys(fake.ctx.data().sessions)).toEqual(['b']);
    again();
    await come();
    expect(ids()).toEqual(['b']);
  });
});
