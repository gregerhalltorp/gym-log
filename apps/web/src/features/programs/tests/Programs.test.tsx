// Component tests for the Programs screen, in happy-dom (see test/solid-setup.ts).

import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test';
import { type JSX, render } from '@solidjs/web';
import { exampleData } from '@trana/core/testing';
import type { Slot } from '@trana/core/types';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { answered, type FakeLatest, fakeLatest } from '../../../../test/fake-latest';
import { fakePrograms } from '../../../../test/fake-programs';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../Programs';

let fake: FakeContext;
let server: FakeLatest;
let view: Screen;
let online: FakeLatest['answer'];
const data = () => fake.ctx.data();

/** As many hard sets for the quads as the first exercise has sets, and as many minutes as ten times that. */
function overview(body: unknown): [number, unknown] {
  const { slots, before } = body as { slots: Slot[]; before?: Slot[] };
  const sets = slots[0]?.sets ?? 0;
  const from = [{ name: 'Hack squat', sets }];
  const muscles = [{ muscle: 'quads', sets, step: 3, main: true, from }];
  const was = before?.[0]?.sets;
  return [
    200,
    {
      minutes: sets * 10,
      worked: { scale: [0, 2, 3, 4, 5], muscles, unknown: [] },
      before: was ? { minutes: was * 10, muscles: [{ muscle: 'quads', sets: was }] } : null,
    },
  ];
}

beforeEach(async () => {
  setSystemTime(new Date(2026, 11, 30)); // dates this year are shown without it
  const initial = exampleData();
  initial.sessions['2026-12-01_squat-focus'] = {
    id: '2026-12-01_squat-focus',
    date: '2026-12-01',
    started: 0,
    program: 'squat-focus',
    programName: 'Squat focus',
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
  fake = fakeContext(initial);
  const programs = fakePrograms(fake);
  online = (path, body, method) =>
    path === '/v1/overview' ? overview(body) : (programs(path, body, method) ?? [404, {}]);
  server = fakeLatest(online);
  view = screen(create(fake.ctx, server.latest));
  await show();
});
afterEach(() => {
  view.hide();
  setSystemTime();
});

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tabs = () => all('#prpick [data-p]').map((b) => b.textContent);
const pressed = () => all('#prpick [aria-pressed="true"]').map((b) => b.dataset.p);
const exercises = () => all('#predit .slot .line > span').map((b) => b.textContent);
const saved = (id: string) => data().programs[id]!;
/** Saving is some questions after each other. */
async function come(): Promise<void> {
  for (let i = 0; i < 4; i++) await answered(flush);
}
async function show(): Promise<void> {
  view.show();
  await come();
}
async function tap(sel: string): Promise<void> {
  click(sel);
  await come();
}
const openSlot = (id: string) => click(`.slot[data-slot="${id}"] [data-a="open"]`);
/** The name is a heading until it's to be changed. */
function rename(name: string): void {
  if (!$('#prname')) click('#predit [data-a="rename"]');
  type('#prname', name);
}
const status = () => $('#prstat').textContent;
function click(sel: string): void {
  $(sel).click();
  flush();
}
function type(sel: string, text: string): void {
  const el = $<HTMLInputElement>(sel);
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
}
describe('Programs screen', () => {
  test('shows the first program, with a line for each exercise', () => {
    expect(tabs()).toEqual(['Squat focus', 'Hinge focus', 'Strength and carries']);
    expect(pressed()).toEqual(['squat-focus']);
    expect($('.ptitle h2').textContent).toBe('Squat focus');
    expect($('.slot .line').textContent).toBe('Hack squat4 × 6–8');
    expect(!$('.slot .under')).toBe(true);
    openSlot('s1');
    openSlot('s2'); // one at a time
    expect(all('.slot.open').map((x) => x.dataset['slot'])).toEqual(['s2']);
  });

  test('without a connection, what was seen last time; or it says why there’s nothing', async () => {
    view.hide();
    server.answer = () => 'offline';
    await show();
    expect(tabs()).toHaveLength(3);
    view.hide();
    view = screen(create(fake.ctx, fakeLatest(() => 'offline').latest));
    await show();
    expect($('#predit .empty').textContent).toContain('No connection.');
  });

  test('edits are a draft until Save', async () => {
    rename('Legs');
    openSlot('s1');
    click('.slot [data-a="more"]');
    click('.slot [data-a="pick"]');
    click('.flist [data-x="goblet-squat"]');
    type('#pr-0', '12');
    expect($('#ps-0').textContent).toBe('5');
    expect(saved('squat-focus').name).toBe('Squat focus');
    await tap('#prsave');
    const p = saved('squat-focus');
    expect([p.name, p.slots[0]]).toMatchObject([
      'Legs',
      { id: 's1', sets: 5, reps: '12', exercise: 'goblet-squat' },
    ]);
    expect([fake.toasts.at(-1), tabs()[0], !$('#prsave')]).toEqual(['Saved.', 'Legs', true]);
  });

  test('at least one set', () => {
    openSlot('s1');
    for (let i = 0; i < 3; i++) click('.slot [data-a="less"]');
    expect($('#ps-0').textContent).toBe('1');
    expect($<HTMLButtonElement>('.slot [data-a="less"]').disabled).toBe(true);
  });

  test('Discard goes back to what was saved', () => {
    rename('Legs');
    click('#prundo');
    expect($('.ptitle h2').textContent).toBe('Squat focus');
    expect(!$('#prundo')).toBe(true);
  });

  test('without a connection it can’t be saved, and the changes stay', async () => {
    rename('Legs');
    server.answer = () => 'offline';
    await tap('#prsave');
    expect(status()).toBe('No connection. Try again when there is one.');
    expect($<HTMLButtonElement>('#prsave').disabled).toBe(false);
    server.answer = online;
    await tap('#prsave');
    expect(saved('squat-focus').name).toBe('Legs');
  });

  test('changed on another phone too: it says so, and saving again uses this one', async () => {
    rename('Legs');
    fake.ctx.update((d) => {
      d.programs['squat-focus']!.name = 'Theirs';
    });
    await tap('#prsave');
    expect(status()).toContain('changed on another phone');
    expect(saved('squat-focus').name).toBe('Theirs');
    await tap('#prsave');
    expect(saved('squat-focus').name).toBe('Legs');
  });

  test('typing while it’s being saved isn’t lost', async () => {
    rename('Legs');
    const { promise, resolve } = Promise.withResolvers<void>();
    server.wait = promise;
    click('#prsave');
    expect($('#prsave').textContent).toBe('Saving…');
    click('#predit [data-a="rename"]');
    type('#prname', 'Legs and more');
    resolve();
    await come();
    expect(saved('squat-focus').name).toBe('Legs');
    expect($<HTMLInputElement>('#prname').value).toBe('Legs and more');
    expect(!!$('#prsave')).toBe(true);
  });

  test('move, remove and add exercises', async () => {
    const start = exercises();
    openSlot('s1');
    click('.slot [data-a="move"]');
    expect($<HTMLButtonElement>('.slot [data-a="up"]').disabled).toBe(true);
    click('.slot [data-a="down"]');
    expect(exercises().slice(0, 2)).toEqual([start[1]!, start[0]!]);
    click('.slot [data-a="moved"]');
    click('.slot.open [data-a="rm"]');
    expect(exercises().length).toBe(start.length - 1);
    click('#predit [data-a="newslot"]');
    expect(exercises().length).toBe(start.length - 1); // not before one is picked
    click('.flist [data-x="push-ups"]');
    expect(exercises().at(-1)).toBe('Push-ups');
    await tap('#prsave');
    expect(
      saved('squat-focus')
        .slots.map((s) => s.exercise)
        .at(-1),
    ).toBe('push-ups');
    expect(saved('squat-focus').slots.map((s) => s.id)).toEqual([
      's2',
      's3',
      's4',
      's5',
      's6',
      's7',
    ]);
  });

  test('a hint can be added and emptied', () => {
    openSlot('s1');
    if (!$('#ph-0')) click('.slot [data-a="hint"]');
    type('#ph-0', 'Slowly');
    type('#ph-0', '');
    expect(!!$('#ph-0')).toBe(true);
  });

  test('a new program gets its id from the server, and stays on screen', async () => {
    click('#prpick [data-a="newprog"]');
    // The suggested name is only a hint, so typing doesn't add to it.
    const { value, placeholder } = $<HTMLInputElement>('#prname');
    expect([value, placeholder, tabs().at(-1)]).toEqual(['', 'New program', 'New program']);
    type('#prname', 'Arms');
    await tap('#prsave');
    expect(saved('arms').name).toBe('Arms');
    expect([pressed(), tabs().length, !$('#prsave')]).toEqual([['arms'], 4, true]);
  });

  test('a new program can be thrown away', async () => {
    click('#prpick [data-a="newprog"]');
    await tap('#predit [data-a="delete"]');
    expect(tabs()).toHaveLength(3);
    expect(Object.keys(data().programs)).toHaveLength(3);
  });

  test('Save and Discard are there only when there’s something to save', () => {
    const there = () => !!$('#prsave');
    expect(there()).toBe(false);
    rename('Legs');
    expect(there()).toBe(true);
    type('#prname', 'Squat focus');
    expect(there()).toBe(false);
    type('#prname', 'Legs');
    click('#prpick [data-p="hinge-focus"]'); // another program: nothing to save there
    expect(there()).toBe(false);
    expect(all('#prpick [data-unsaved]').map((b) => b.dataset['p'])).toEqual(['squat-focus']);
  });

  /** Tap the button in the last notice. */
  async function tapNotice(): Promise<void> {
    const root = document.body.appendChild(document.createElement('div'));
    const stop = render(() => fake.toasts.at(-1) as JSX.Element, root);
    flush();
    root.querySelector('button')!.click();
    await come();
    stop();
    root.remove();
  }

  test('a program with workouts is archived, at once; used again or undone', async () => {
    rename('Legs');
    expect(!$('#predit [data-a="delete"]')).toBe(true);
    await tap('#predit [data-a="archive"]');
    expect(saved('squat-focus')).toMatchObject({ name: 'Squat focus', archived: true });
    expect(tabs()[0]).toBe('Legs (archived)');
    await tap('#predit [data-a="unarchive"]');
    expect(saved('squat-focus').archived).toBe(false);
    await tap('#predit [data-a="archive"]');
    await tapNotice();
    expect(saved('squat-focus').archived).toBe(false);
    expect($('.ptitle h2').textContent).toBe('Legs');
  });

  test('a program without workouts is deleted, at once; undo brings back unsaved changes too', async () => {
    click('#prpick [data-p="hinge-focus"]');
    rename('Hinge');
    await tap('#predit [data-a="delete"]');
    expect(Object.keys(data().programs)).not.toContain('hinge-focus');
    expect(tabs()).toEqual(['Squat focus', 'Strength and carries']);
    await tapNotice();
    expect(saved('hinge-focus').name).toBe('Hinge focus');
    expect([pressed(), tabs(), !!$('#prsave')]).toEqual([
      ['hinge-focus'],
      ['Squat focus', 'Hinge', 'Strength and carries'],
      true,
    ]);
  });

  test('archived programs are folded away', async () => {
    view.hide();
    fake.ctx.update((d) => {
      d.programs['squat-focus']!.archived = true;
      d.programs['hinge-focus']!.archived = true;
    });
    await show();
    expect(tabs()).toEqual(['Strength and carries']);
    expect($('#prpick [data-a="archived"]').textContent).toBe('Archived (2)');
    click('#prpick [data-a="archived"]');
    expect(tabs().length).toBe(3);
    click('#prpick [data-p="hinge-focus"]');
    await tap('#predit [data-a="delete"]'); // never done, so it can go
    expect(tabs().length).toBe(2);
  });

  test('leaving with unsaved changes says so, and can save them', async () => {
    rename('Legs');
    view.hide();
    await tapNotice();
    expect(saved('squat-focus').name).toBe('Legs');
    await show();
    view.hide();
    expect(fake.toasts.at(-1)).toBe('Saved.'); // nothing more to say
  });

  test('a planned exercise to avoid is marked, with a swap that fits', () => {
    fake.ctx.update((d) => {
      d.exercises['hack-squat']!.feels = 'hurts';
    });
    flush();
    expect($('.slot .line .warn').textContent).toBe('Avoid');
    openSlot('s1');
    expect($('.slot .under .warn').textContent).toBe('Avoid: you’ve marked it as hurting');
    expect($('.slot [data-a="swap"]').textContent).toBe('Swap to Leg press');
    click('.slot [data-a="swap"]');
    expect(exercises()[0]).toBe('Leg press');
    expect(!$('.slot .warn')).toBe(true);
    expect(saved('squat-focus').slots[0]!.exercise).toBe('hack-squat'); // a draft until Save
  });

  test('unsaved changes survive leaving and coming back; new exercises show up', async () => {
    rename('Legs');
    view.hide(); // to another tab…
    fake.ctx.update((d) => {
      d.exercises['belt-squat'] = {
        ...d.exercises['plank']!,
        id: 'belt-squat',
        name: 'Belt squat',
      };
    });
    await show(); // …and back
    expect($('.ptitle h2').textContent).toBe('Legs');
    click('#predit [data-a="newslot"]');
    expect(!!$('.flist [data-x="belt-squat"]')).toBe(true);
  });
});

describe('what it works, at the bottom', () => {
  const tile = () => $('.tile').textContent;
  const asks = () => server.asked.filter((p) => p === '/v1/overview').length;

  test('follows the draft when you pause, with what it was', async () => {
    expect([tile(), $('#prminutes').textContent]).toEqual(['Quads4', 'about 40 min']);
    openSlot('s1');
    click('.slot [data-a="more"]');
    click('.slot [data-a="more"]');
    await come();
    expect([asks(), tile()]).toEqual([1, 'Quads4']); // what was there stays
    await Bun.sleep(510);
    await come();
    expect([asks(), tile()]).toEqual([2, 'Quads6was 4']);
    expect($('#prminutes').textContent).toBe('about 60 min, was 40');
    click('#prundo');
    expect(tile()).not.toContain('was');
  });

  test('a tap shows the map', () => {
    click('#pbar [data-a="muscles"]');
    click('#prmuscles [data-m="quads"]');
    expect($('#prmuscles .detail').textContent).toBe('Quads: 4 hard sets · Hack squat 4');
    click('#pbar [data-a="muscles"]');
    expect(!$('#prmuscles')).toBe(true);
  });

  test('without a connection it says that it doesn’t count the latest changes', async () => {
    server.answer = () => 'offline';
    openSlot('s1');
    click('.slot [data-a="more"]');
    await Bun.sleep(510);
    await come();
    expect($('#prwhy').textContent).toBe('No connection. This was before your latest changes.');
    click('#prpick [data-p="hinge-focus"]'); // never asked about
    await come();
    expect($('#prwhy').textContent).toBe('No connection. The muscles come when there is one.');
    expect(!$('#prminutes')).toBe(true);
  });
});

test('programs that change elsewhere show, also while there are unsaved changes here', async () => {
  rename('Legs');
  view.hide();
  fake.ctx.update((d) => {
    for (const p of Object.values(d.programs)) p.archived = true;
    d.programs['upper'] = { id: 'upper', name: 'Upper', order: 9, archived: false, slots: [] };
  });
  await show();
  expect(tabs()).toEqual(['Legs (archived)', 'Upper']);
  click('#prpick [data-p="squat-focus"]');
  await tap('#prsave');
  expect(Object.keys(data().programs)).toContain('upper');
  expect(saved('squat-focus')).toMatchObject({ name: 'Legs', archived: true });
});

describe('after a change that was asked for', () => {
  beforeEach(async () => {
    view.hide();
    fake.ctx.update((d) => {
      const p = d.programs['squat-focus']!;
      p.previous = {
        name: p.name,
        slots: p.slots.map((s) => ({ ...s })),
        wish: 'shorter',
        at: Date.UTC(2026, 11, 28, 12),
      };
      p.name = 'Short squats';
      p.slots = p.slots.slice(0, 3);
    });
    await show();
  });
  test('it can go back to how it was, saved at once', async () => {
    expect($('#prprev').textContent).toContain('28 Dec: “shorter”');
    await tap('[data-a="goback"]');
    const p = saved('squat-focus');
    expect([p.name, p.slots.length, 'previous' in p]).toEqual(['Squat focus', 6, false]);
    expect([exercises().length, !$('#prprev')]).toEqual([6, true]);
  });
  test('or be kept; an ordinary edit doesn’t lose the way back', async () => {
    rename('Quick squats');
    expect($<HTMLButtonElement>('[data-a="goback"]').disabled).toBe(true);
    await tap('#prsave');
    expect(saved('squat-focus').previous!.name).toBe('Squat focus');
    await tap('[data-a="keep"]');
    const p = saved('squat-focus');
    expect([p.name, 'previous' in p, !$('#prprev')]).toEqual(['Quick squats', false, true]);
  });
  test('asking for a change is for the program on screen, and not with something unsaved', () => {
    click('#prpick [data-p="hinge-focus"]');
    click('[data-a="change"]');
    expect(fake.went.at(-1)).toEqual(['change', { program: 'hinge-focus' }]);
    openSlot('s1');
    click('.slot [data-a="more"]');
    expect($<HTMLButtonElement>('[data-a="change"]').disabled).toBe(true);
  });
});
