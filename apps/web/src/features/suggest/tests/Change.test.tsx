import { afterEach, expect, test } from 'bun:test';
import type { Account } from '@features/account';
import type { ChangeBody } from '@trana/core/programs';
import { applyChanges, type ChangeAnswer } from '@trana/core/programs';
import { change, exampleData } from '@trana/core/testing';
import { createSignal, flush } from 'solid-js';
import { fakeContext } from '../../../../test/fake-context';
import { type Screen, screen } from '../../../../test/screen';
import { askForChange } from '../asking';
import { createChange } from '../Change';
import { createParts } from '../parts';

let view: Screen;
afterEach(() => {
  view.hide();
  document.body.innerHTML = '';
});
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const click = (sel: string) => {
  $(sel)!.click();
  flush();
};
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await Bun.sleep(1);
    flush();
  }
};

const legPress: ChangeAnswer = {
  changes: [
    change({
      do: 'replace',
      slot: 's1',
      exercise: 'leg-press',
      sets: 4,
      from: 8,
      to: 10,
      rest: 120,
      why: 'Easier on your knees.',
    }),
  ],
  name: '',
  summary: 'One swap.',
  missing: [],
};

function setUp(answer: ChangeAnswer = legPress) {
  window.scrollTo = () => {};
  const bodies: ChangeBody[] = [];
  const fake = fakeContext(exampleData());
  fake.ctx.update((d) => {
    d.settings.privacy = { version: 1, at: 1 };
    d.programs['strength-and-carries']!.archived = true;
    d.programs['hinge-focus']!.previous = {
      name: 'Old',
      slots: [],
      wish: 'something private',
      at: 1,
    };
  });
  let stored = '';
  const changing = askForChange({
    storage: {
      getItem: () => stored,
      setItem: (_, v) => {
        stored = v;
      },
    },
    person: () => ({ catalogue: 2, exercises: [], removed: [], limits: [] }),
    async send(path, body) {
      expect(path).toBe('/v1/changes');
      const b = body as ChangeBody;
      bodies.push(b);
      return {
        status: 200,
        answer: {
          status: 'done',
          kind: 'change',
          answer,
          after: applyChanges(
            fake.ctx.data(),
            b.programs.find((p) => p.id === b.request.program)!,
            answer,
          ).program,
          warnings: [],
        },
      };
    },
    now: Date.now,
    newId: () => `q${bodies.length}`,
    wait: async () => {},
    onAnswer: () => {},
  });
  const account = {
    email: createSignal<string | null>('me@example.com')[0],
    busy: createSignal(false)[0],
    problem: createSignal('')[0],
  } as unknown as Account;
  view = screen(createChange(createParts(fake.ctx, { account, changing })), () => ({
    params: { program: 'squat-focus' },
  }));
  view.show();
  flush();
  return { fake, bodies, program: () => fake.ctx.data().programs['squat-focus']! };
}
const wish = (text: string) => {
  const box = $('#cwish') as HTMLTextAreaElement;
  box.value = text;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
};

test('ask, see what would change, make it; the program remembers how it was', async () => {
  const { fake, bodies, program } = setUp();
  const was = JSON.stringify(program().slots);
  click('#csubmit');
  expect($('#sproblem')!.textContent).toBe('Say what you want to change.');
  click('#cexamples button:nth-child(3)');
  click('#csubmit');
  await settle();
  expect(bodies[0]!.request).toEqual({
    program: 'squat-focus',
    wish: 'My knees hurt',
    equipment: 'gym',
    level: 2,
  });
  expect(bodies[0]!.programs.map((p) => p.id)).toEqual(['squat-focus', 'hinge-focus']); // only those in use
  expect(JSON.stringify(bodies)).not.toContain('private');
  expect($('#clist li')!.textContent).toBe('Hack squat → Leg press, 4 × 8–10Easier on your knees.');
  expect(program().slots[0]!.exercise).toBe('hack-squat'); // not before a yes
  click('#cmake');
  expect(program().slots[0]!.exercise).toBe('leg-press');
  expect(program().previous).toMatchObject({ name: 'Squat focus', wish: 'My knees hurt' });
  expect(JSON.stringify(program().previous!.slots)).toBe(was);
  expect(fake.went.at(-1)![0]).toBe('programs');
});

test('something else keeps what was written; never mind goes back', async () => {
  const { fake, program } = setUp();
  wish('No squats');
  click('#csubmit');
  await settle();
  click('#cother');
  expect(($('#cwish') as HTMLTextAreaElement).value).toBe('No squats');
  click('#cnever');
  expect([fake.went.at(-1)![0], program().slots[0]!.exercise, program().previous]).toEqual([
    'programs',
    'hack-squat',
    undefined,
  ]);
});

test('nothing to change: says why, and there’s nothing to make', async () => {
  setUp({ changes: [], name: '', summary: '', missing: ['I can only help with your training.'] });
  wish('Write a poem');
  click('#csubmit');
  await settle();
  expect($('#smissing')!.textContent).toContain('only help with your training');
  expect($('#cmake')).toBeNull();
});

test('the program was changed meanwhile: the suggestion no longer fits', async () => {
  const { fake } = setUp();
  wish('No squats');
  click('#csubmit');
  await settle();
  fake.ctx.update((d) => {
    d.programs['squat-focus']!.slots.pop();
  });
  flush();
  expect([$('#cmake'), !!$('#cstale')]).toEqual([null, true]);
});
