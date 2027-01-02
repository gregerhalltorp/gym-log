// The whole app with its routes, in happy-dom: tabs, URLs, back, and screens keeping their
// state when you leave them. Uses a memory history in place of the address bar.

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { type MemoryHistoryAdapter, memoryHistory } from '@solidjs/router';
import type { History } from '@trana/api';
import { newData } from '@trana/core/catalogue';
import { exampleData } from '@trana/core/testing';
import type { Data } from '@trana/core/types';
import { createSignal, flush } from 'solid-js';
import { startApp } from '../src/start';
import { fakeLatest } from './fake-latest';
import { fakePrograms } from './fake-programs';
import { fakeWorkouts } from './fake-workouts';

let history: MemoryHistoryAdapter;
let dispose = () => {};
let saved: Data[];

/** Let the router and the screens catch up (navigation and Train's URL handling are async). */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}

/** What the server says about the sessions there are. */
const pastSessions = (d: Data): History => ({
  programs: Object.values(d.programs).map(({ id, name }) => ({ id, name })),
  more: false,
  sessions: Object.values(d.sessions)
    .reverse()
    .map((s) => ({
      id: s.id,
      date: s.date,
      program: s.program,
      programName: s.programName,
      n: numberOf(s.id),
      started: s.started,
      finished: s.finished ?? null,
      entries: [],
    })),
});
const numberOf = (id: string) => Number(id.split('_')[2] ?? 1);

async function start(
  url = '/',
  prepare: (d: Data) => void = () => {},
  initial = exampleData(),
  needsAccount = () => false,
): Promise<void> {
  dispose(); // some tests start the app twice
  const root = document.body.appendChild(document.createElement('div'));
  prepare(initial);
  saved = [];
  history = memoryHistory(url);
  let programs: ReturnType<typeof fakePrograms> | undefined;
  const app = startApp({
    root,
    history,
    initial,
    save: (d) => {
      saved.push(d);
      return true;
    },
    connected: false,
    latest: fakeLatest((path, body, method) => {
      programs ??= fakePrograms(app);
      if (path === '/v1/overview') return [400, { error: 'bad-request' }]; // not looked at here
      const data = app.ctx.data();
      return (
        programs(path, body, method) ?? [
          200,
          path.startsWith('/v1/workouts') ? fakeWorkouts(data) : pastSessions(data),
        ]
      );
    }).latest,
    needsAccount,
  });
  dispose = () => {
    app.dispose();
    root.remove();
    dispose = () => {};
  };
  await settle();
}
afterEach(() => dispose());

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const url = () => history.get();
const activeTab = () =>
  [...document.querySelectorAll<HTMLElement>('#nav a[data-active]')].map((a) => a.dataset.v);
async function tap(sel: string): Promise<void> {
  $(sel)!.click();
  await settle();
}
async function back(): Promise<void> {
  history.back();
  await settle();
}
async function type(sel: string, text: string): Promise<void> {
  const el = $<HTMLInputElement>(sel)!;
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}

/** The first set of the first exercise, as a line. */
async function firstSet(): Promise<string> {
  if (!$('.entry[data-e="0"] .ebody')) await tap('.entry[data-e="0"] [data-a="open"]');
  return $('.entry[data-e="0"] [data-s="0"]')!.textContent.slice(1);
}

describe('app routes', () => {
  beforeEach(() => start());

  test('#/ goes to Train, with the Train tab marked', () => {
    expect(url()).toBe('/train');
    expect(activeTab()).toEqual(['train']);
    expect($('#train .entry')).not.toBeNull();
  });

  test('each tab shows its screen; back goes to the previous tab', async () => {
    await tap('#nav a[data-v="history"]');
    expect([url(), activeTab()]).toEqual(['/history', ['history']]);
    expect($('#history #hfilt')).not.toBeNull();
    await tap('#nav a[data-v="app"]');
    expect([url(), activeTab()]).toEqual(['/app', ['app']]);
    expect($('#bwhen')).not.toBeNull();
    await back();
    expect(url()).toBe('/history');
    await back();
    expect(url()).toBe('/train');
  });

  test('Program opens the half used last; the toggle swaps the history entry', async () => {
    await tap('#nav a[data-v="program"]');
    expect(url()).toBe('/program/programs');
    expect(activeTab()).toEqual(['program']);
    await tap('#pmode a[data-m="exercises"]');
    expect(url()).toBe('/program/exercises');
    expect(activeTab()).toEqual(['program']);
    expect($('#exedit .finder')).not.toBeNull();
    await tap('#nav a[data-v="history"]');
    await tap('#nav a[data-v="program"]');
    expect(url()).toBe('/program/exercises'); // remembered
    await back();
    expect(url()).toBe('/history');
    await back(); // to the first visit, which the toggle turned into Exercises…
    expect(url()).toBe('/program/exercises');
    await back(); // …so there's no Programs entry before Train
    expect(url()).toBe('/train');
  });

  test('Limits has its own URL under the Program tab', async () => {
    await tap('#nav a[data-v="program"]');
    await tap('#pmode a[data-m="limits"]');
    expect([url(), activeTab()]).toEqual(['/program/limits', ['program']]);
    expect($('#joints')).not.toBeNull();
  });

  test('a Programs draft survives going to Train and back', async () => {
    await tap('#nav a[data-v="program"]');
    await tap('#predit [data-a="rename"]');
    await type('#prname', 'Legs');
    await tap('#nav a[data-v="train"]');
    expect($('#predit')).toBeNull(); // the screen is gone…
    await tap('#nav a[data-v="program"]');
    expect($('.ptitle h2')!.textContent).toBe('Legs'); // …its draft isn't
    expect($('#prsave')).not.toBeNull();
  });

  test('leaving Train saves what was just typed', async () => {
    await type('#w-0-0', '42,5');
    await tap('#nav a[data-v="history"]');
    expect(saved.length).toBeGreaterThan(0);
    expect($('#history .ses')).not.toBeNull();
  });
});

describe('app routes with history', () => {
  const withSession = (d: Data) => {
    d.sessions['2026-12-01_squat-focus'] = {
      id: '2026-12-01_squat-focus',
      date: '2026-12-01',
      started: 0,
      program: 'squat-focus',
      programName: 'Squat focus',
      updated: 1,
      entries: [
        {
          slot: 's1',
          exercise: 'hack-squat',
          name: 'Hack squat',
          note: '',
          skipped: false,
          sets: [{ w: 30, r: 8 }],
        },
      ],
    };
  };
  beforeEach(() => start('/', withSession));

  test('History’s Edit opens that session at its own URL; back returns to History', async () => {
    await tap('#nav a[data-v="history"]');
    await tap('.ses [data-a="more"]');
    await tap('.ses [data-a="open"]');
    expect(url()).toBe('/train/squat-focus/2026-12-01');
    expect(activeTab()).toEqual(['train']);
    expect($<HTMLInputElement>('#date')!.value).toBe('2026-12-01');
    expect(await firstSet()).toBe('30 kg × 8');
    await back();
    expect(url()).toBe('/history');
  });

  test('picking another program in that session drops the session from the URL', async () => {
    await tap('#nav a[data-v="history"]');
    await tap('.ses [data-a="more"]');
    await tap('.ses [data-a="open"]');
    await tap('.prog[data-p="hinge-focus"]');
    expect(url()).toBe('/train');
    expect($('.entry h3')!.textContent).toBe('Romanian deadlift');
    await back();
    expect(url()).toBe('/history'); // replaced, not added
  });

  test('a session URL opens that session straight away (reload, or a link)', async () => {
    await start('/train/squat-focus/2026-12-01', withSession);
    expect($<HTMLInputElement>('#date')!.value).toBe('2026-12-01');
    expect(await firstSet()).toBe('30 kg × 8');
  });

  test('History’s Edit opens the second session of a day at its own URL', async () => {
    await start('/history', (d) => {
      withSession(d);
      const s = d.sessions['2026-12-01_squat-focus']!;
      const id = '2026-12-01_squat-focus_2';
      d.sessions[id] = { ...s, id, entries: [{ ...s.entries[0]!, sets: [{ w: 35, r: 8 }] }] };
    });
    expect($('.ses h3')!.textContent).toBe('Squat focusTuesday 1 December, session 2');
    await tap('.ses[data-id="2026-12-01_squat-focus_2"] [data-a="more"]');
    await tap('.ses[data-id="2026-12-01_squat-focus_2"] [data-a="open"]');
    expect(url()).toBe('/train/squat-focus/2026-12-01/2');
    expect(await firstSet()).toBe('35 kg × 8');
    await back();
    await tap('.ses[data-id="2026-12-01_squat-focus"] [data-a="more"]');
    await tap('.ses[data-id="2026-12-01_squat-focus"] [data-a="open"]');
    expect(url()).toBe('/train/squat-focus/2026-12-01');
    expect(await firstSet()).toBe('30 kg × 8');
  });

  test('an unknown URL goes to Train', async () => {
    await start('/no/such/page');
    expect(url()).toBe('/train');
  });
});

test('asking for a change opens it for the program on screen', async () => {
  await start('/program/programs');
  await tap('#prpick [data-p="hinge-focus"]');
  await tap('#predit [data-a="change"]');
  expect(url()).toBe('/program/change/hinge-focus');
  expect($('#cform h2')!.textContent).toBe('Change Hinge focus');
  expect(activeTab()).toEqual(['program']);
});

describe('a new install', () => {
  test('Train points to making a program or importing; a new program can be trained', async () => {
    await start('/', () => {}, newData());
    expect($('#train .entry')).toBeNull();
    await tap('#start [data-a="import"]');
    expect(url()).toBe('/app');
    await back();
    await tap('#start [data-a="suggest"]');
    expect(url()).toBe('/program/suggest');
    expect(activeTab()).toEqual(['program']);
    expect($('#sform')).not.toBeNull();
    await back();
    await tap('#start [data-a="programs"]');
    expect(url()).toBe('/program/programs');
    await tap('[data-a="newprog"]');
    await tap('[data-a="newslot"]');
    await tap('.flist [data-x]');
    await tap('#prsave');
    for (let i = 0; i < 4; i++) await tap('#prpick'); // the questions after each other
    await tap('#nav a[data-v="train"]');
    expect($('#start')).toBeNull();
    expect(document.querySelectorAll('#train .prog').length).toBe(1);
    expect(document.querySelectorAll('#train .entry').length).toBe(1);
  });
});

test('without an account there’s only the way to one, and a way to export what’s here', async () => {
  const [needed, setNeeded] = createSignal(true);
  await start('/train', undefined, undefined, needed);
  expect([$('#welcome')?.querySelector('#alogin')?.textContent, $('#nav'), $('#train')]).toEqual([
    'Log in with Google',
    null,
    null,
  ]);
  expect($('#wmine')!.textContent).toContain('3 programs');
  await tap('#wmine button');
  expect(url()).toBe('/app');
  expect([$('#welcome'), !!$('#bout')]).toEqual([null, true]);
  await back();
  setNeeded(false); // logged in
  await settle();
  expect([$('#welcome'), !!$('#nav'), !!$('#train .entry')]).toEqual([null, true, true]);
});
