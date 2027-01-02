import { afterEach, expect, test } from 'bun:test';
import type { Account } from '@features/account';
import type { Worked } from '@trana/api';
import { PRIVACY } from '@trana/core/programs';
import { exampleData, upperLower } from '@trana/core/testing';
import { createSignal, flush } from 'solid-js';
import { fakeApi } from '../../../../test/fake-api';
import { fakeContext } from '../../../../test/fake-context';
import { fakeLatest } from '../../../../test/fake-latest';
import { fakePrograms } from '../../../../test/fake-programs';
import { type Screen, screen } from '../../../../test/screen';
import { askForPrograms } from '../asking';
import { createParts } from '../parts';
import { createSuggest } from '../Suggest';

let view: Screen;
afterEach(() => view.hide());
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const click = (sel: string) => {
  $(sel)!.click();
  flush();
};
const settle = async () => {
  for (let i = 0; i < 12; i++) {
    await Bun.sleep(1);
    flush();
  }
};

function setUp(loggedIn = true) {
  const [email, setEmail] = createSignal<string | null>(loggedIn ? 'me@example.com' : null);
  const bodies: any[] = [];
  const went: string[] = [];
  const fake = fakeContext(exampleData());
  let stored = '';
  const asking = askForPrograms({
    storage: {
      getItem: () => stored,
      setItem: (_, v) => {
        stored = v;
      },
    },
    ready: async () => true,
    catalogue: () => 2,
    api: fakeApi((_, body) => {
      bodies.push(body);
      const answer = { ...upperLower(), summary: 'Four days.', missing: ['No muscle-ups.'] };
      const minutes = answer.programs.map(() => 55);
      const from = [{ name: 'Bench press', sets: 8 }];
      const worked: Worked = {
        scale: [0, 4, 7, 10, 13],
        muscles: [{ muscle: 'chest', sets: 8, step: 3, main: true, from }],
        unknown: [],
      };
      return [200, { status: 'done', kind: 'programs', answer, minutes, worked, warnings: [] }];
    }),
    now: Date.now,
    newId: () => `q${bodies.length}`,
    wait: async () => {},
    onAnswer: () => {},
  });
  const account = {
    email,
    busy: createSignal(false)[0],
    problem: createSignal('')[0],
    logIn: (back: string) => went.push(back),
  } as unknown as Account;
  const programs = fakePrograms(fake);
  const { latest } = fakeLatest((path, body, method) => programs(path, body, method) ?? [404, {}]);
  view = screen(createSuggest(createParts(fake.ctx, { account, asking, latest })));
  view.show();
  return { fake, bodies, went, setEmail, stored: () => stored };
}

test('from the form to programs of your own', async () => {
  const { fake, bodies } = setUp();
  click('#sdays [data-v="4"]');
  click('#swhat [data-v=running]');
  click('#sphase [data-v=keep]');
  click('#swhat [data-v=muscle]');
  expect($('#sphase')).toBeNull();
  click('#ssubmit');
  // The first time: nothing is sent before a yes.
  expect($('#sconsent')).not.toBeNull();
  click('#sno');
  expect($('#sform')).not.toBeNull();
  expect(bodies).toEqual([]);
  click('#ssubmit');
  click('#syes');
  expect(fake.ctx.data().settings.privacy!.version).toBe(PRIVACY);
  await settle();
  expect(bodies[0].request).toMatchObject({ days: 4, goal: 'muscle' });
  expect($('#ssummary')!.textContent).toBe('Four days.');
  expect($('#smissing')!.textContent).toContain('No muscle-ups.');
  expect($('.sprog')!.textContent).toContain('about 55 min');
  expect($('#smuscles .mainly')!.textContent).toBe('MainlyChest');
  expect(document.querySelectorAll('.sprog').length).toBe(4);
  expect($('.sprog li')!.textContent).toContain('Bench press');
  click('#suse');
  await settle();
  const programs = Object.values(fake.ctx.data().programs);
  expect(programs.filter((p) => !p.archived).map((p) => p.name)).toEqual([
    'Upper 1',
    'Lower 1',
    'Upper 2',
    'Lower 2',
  ]);
  expect(programs.filter((p) => p.archived).length).toBe(3);
  expect(fake.went.at(-1)![0]).toBe('train');
  await settle();
  expect($('#sform')).not.toBeNull();
});

test('keeping the old programs; trying again; discarding', async () => {
  const { fake, bodies } = setUp();
  click('#ssubmit');
  click('#syes');
  await settle();
  const box = $('#scomment') as HTMLTextAreaElement;
  box.value = 'No dips';
  box.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
  click('#sagain');
  await settle();
  expect(bodies[1].request.again.comment).toBe('No dips');
  const keep = $('#skeep') as HTMLInputElement;
  keep.checked = true;
  keep.dispatchEvent(new Event('change', { bubbles: true }));
  flush();
  click('#suse');
  await settle();
  expect(Object.values(fake.ctx.data().programs).filter((p) => !p.archived).length).toBe(7);
  await settle();
  click('#ssubmit'); // yes was said before
  await settle();
  click('#sdiscard');
  expect([Object.keys(fake.ctx.data().programs).length, !!$('#sform')]).toEqual([7, true]);
});

test('logged out: log in first, and what was filled in is kept', () => {
  const { went, bodies, stored } = setUp(false);
  click('#sminutes [data-v="45"]');
  click('#ssubmit');
  expect([went, bodies]).toEqual([['#/program/suggest'], []]);
  expect(JSON.parse(stored()).form.minutes).toBe(45);
});

test('equipment has to be chosen when it’s only some things', () => {
  const { bodies } = setUp();
  click('#skit [data-v=some]');
  click('#ssubmit');
  expect($('#sproblem')!.textContent).toContain('Choose what equipment');
  click('#sequipment [data-v=dumbbells]');
  expect($('#sproblem')).toBeNull();
  expect(bodies).toEqual([]);
});
