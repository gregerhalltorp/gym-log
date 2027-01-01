// Component tests for the Programs screen, in happy-dom (see test/solid-setup.ts).

import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test';
import { type JSX, render } from '@solidjs/web';
import { exampleData } from '@trana/core/testing';
import type { Slot } from '@trana/core/types';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { answered, type FakeLatest, fakeLatest } from '../../../../test/fake-latest';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../Programs';

let fake: FakeContext;
let server: FakeLatest;
let view: Screen;
const data = () => fake.ctx.data();

/** A made-up server: as many hard sets for the quads as the first exercise has sets. */
const overview: FakeLatest['answer'] = (_, body) => {
  const { sets } = (body as { slots: Slot[] }).slots[0]!;
  const from = [{ name: 'Hack squat', sets }];
  const muscles = [{ muscle: 'quads', sets, step: 3, main: true, from }];
  return [200, { minutes: 50, worked: { scale: [0, 2, 3, 4, 5], muscles, unknown: [] } }];
};

beforeEach(() => {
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
  server = fakeLatest(overview);
  view = screen(create(fake.ctx, server.latest));
  view.show();
  flush();
});
afterEach(() => {
  view.hide();
  setSystemTime();
});

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tabs = () => all('#prpick [data-p]').map((b) => b.textContent);
const pressed = () => all('#prpick [aria-pressed="true"]').map((b) => b.dataset.p);
const exercises = () => all('#predit .pex .slotex b').map((b) => b.textContent);
/** Change a slot's exercise through the list. */
function pick(slot: string, exercise: string): void {
  all('#predit .pex')
    .find((p) => p.querySelector(`#pn-${slot}`))!
    .querySelector<HTMLElement>('[data-a="pick"]')!
    .click();
  flush();
  click(`.flist [data-x="${exercise}"]`);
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
  test('shows the first program and its slots', () => {
    expect(tabs()).toEqual(['Squat focus', 'Hinge focus', 'Strength and carries']);
    expect(pressed()).toEqual(['squat-focus']);
    expect($<HTMLInputElement>('#prname').value).toBe('Squat focus');
    expect(exercises()[0]).toBe('Hack squat');
    expect($<HTMLButtonElement>('#predit .pex [data-a="up"]').disabled).toBe(true);
  });

  test('edits are a draft until Save', () => {
    type('#prname', 'Legs');
    type('#ps-s1', '');
    expect($<HTMLInputElement>('#ps-s1').value).toBe(''); // no snapping back to 1 while typing
    type('#ps-s1', '5');
    pick('s1', 'goblet-squat');
    expect(status()).toBe('Unsaved changes');
    expect(data().programs['squat-focus']!.name).toBe('Squat focus');
    click('#prsave');
    const p = data().programs['squat-focus']!;
    expect([p.name, p.slots[0]!.sets, p.slots[0]!.exercise]).toEqual(['Legs', 5, 'goblet-squat']);
    expect(fake.saves()).toBe(1);
    expect(status()).toBe('Saved');
    expect(tabs()[0]).toBe('Legs');
  });

  test('Discard goes back to what was saved', () => {
    type('#prname', 'Legs');
    click('#prundo');
    expect($<HTMLInputElement>('#prname').value).toBe('Squat focus');
    expect(status()).toBe('');
  });

  test('move, remove and add slots', () => {
    const start = exercises();
    click('#predit .pex [data-a="down"]');
    expect(exercises().slice(0, 2)).toEqual([start[1], start[0]]);
    click('#predit .pex [data-a="rm"]');
    expect(exercises().length).toBe(start.length - 1);
    click('#predit [data-a="newslot"]');
    expect(exercises().length).toBe(start.length);
    click('.flist [data-x="push-ups"]'); // the list opens by itself for a new slot
    expect(exercises().at(-1)).toBe('Push-ups');
    click('#prsave');
    expect(data().programs['squat-focus']!.slots.map((s) => s.id)).toEqual([
      's1',
      's3',
      's4',
      's5',
      's6',
      's2',
    ]);
  });

  test('a new program is picked and can be named', () => {
    click('#prpick [data-a="newprog"]');
    expect(pressed()).toEqual(['new-program']);
    // The suggested name is only a hint, so typing doesn't add to it.
    const { value, placeholder } = $<HTMLInputElement>('#prname');
    expect([value, placeholder]).toEqual(['', 'New program']);
    expect($('[data-p="new-program"]').textContent).toContain('New program');
    type('#prname', 'Arms');
    click('#prsave');
    expect(data().programs['new-program']!.name).toBe('Arms');
  });

  test('a new program saved without a name is called “New program”', () => {
    click('#prpick [data-a="newprog"]');
    click('#prsave');
    expect(data().programs['new-program']!.name).toBe('New program');
    expect($<HTMLButtonElement>('#prsave').disabled).toBe(true);
  });

  test('Save and Discard can only be used when there’s something to save', () => {
    const off = () => ['#prsave', '#prundo'].map((b) => $<HTMLButtonElement>(b).disabled);
    expect(off()).toEqual([true, true]);
    type('#prname', 'Legs');
    expect(off()).toEqual([false, false]);
    type('#prname', 'Squat focus');
    expect([off(), status()]).toEqual([[true, true], '']);
    type('#prname', 'Legs');
    click('#prpick [data-p="hinge-focus"]'); // another program: nothing to save there
    expect(off()).toEqual([true, true]);
    expect(all('#prpick [data-unsaved]').map((b) => b.dataset.p)).toEqual(['squat-focus']);
    click('#prpick [data-p="squat-focus"]');
    click('#prsave');
    expect([off(), status()]).toEqual([[true, true], 'Saved']);
  });

  /** Tap the button in the last notice. */
  function tapNotice(): void {
    const root = document.body.appendChild(document.createElement('div'));
    const stop = render(() => fake.toasts.at(-1) as JSX.Element, root);
    flush();
    root.querySelector('button')!.click();
    flush();
    stop();
    root.remove();
  }

  test('a program with history is archived, at once; restored or undone', () => {
    type('#prname', 'Legs');
    expect($('#predit [data-a="delete"]')).toBeNull();
    click('#predit [data-a="archive"]');
    expect(data().programs['squat-focus']).toMatchObject({ name: 'Squat focus', archived: true });
    expect(tabs()[0]).toBe('Legs (archived)');
    click('#predit [data-a="unarchive"]');
    expect(data().programs['squat-focus']!.archived).toBe(false);
    click('#predit [data-a="archive"]');
    tapNotice();
    expect(data().programs['squat-focus']!.archived).toBe(false);
    expect($<HTMLInputElement>('#prname').value).toBe('Legs');
  });

  test('a program without history is deleted, at once; undo brings back unsaved changes too', () => {
    click('#prpick [data-p="hinge-focus"]');
    type('#prname', 'Hinge');
    click('#predit [data-a="delete"]');
    expect(Object.keys(data().programs)).not.toContain('hinge-focus');
    expect(tabs()).toEqual(['Squat focus', 'Strength and carries']);
    tapNotice();
    expect(data().programs['hinge-focus']!.name).toBe('Hinge focus');
    expect([pressed(), $<HTMLInputElement>('#prname').value, status()]).toEqual([
      ['hinge-focus'],
      'Hinge',
      'Unsaved changes',
    ]);
  });

  test('archived programs are folded away', () => {
    view.hide();
    fake.ctx.update((d) => {
      d.programs['squat-focus']!.archived = true;
      d.programs['hinge-focus']!.archived = true;
    });
    view.show();
    flush();
    expect(tabs()).toEqual(['Strength and carries']);
    expect($('#prpick [data-a="archived"]').textContent).toBe('Archived (2)');
    click('#prpick [data-a="archived"]');
    expect(tabs().length).toBe(3);
    click('#prpick [data-p="hinge-focus"]');
    click('#predit [data-a="delete"]'); // never done, so it can go
    expect(tabs().length).toBe(2);
  });

  test('leaving with unsaved changes says so, and can save them', () => {
    type('#prname', 'Legs');
    view.hide();
    tapNotice();
    expect(data().programs['squat-focus']!.name).toBe('Legs');
    view.show();
    view.hide();
    expect(fake.toasts.length).toBe(1);
  });

  test('Show muscles: how long it takes and what it works, and follows the draft', async () => {
    click('#predit [data-a="muscles"]');
    await answered(flush);
    expect(server.asked).toEqual(['/v1/overview']);
    expect($('#prminutes').textContent).toBe('About 50 min with warm-up');
    click('#prmuscles [data-m="quads"]');
    expect($('#prmuscles .detail').textContent).toBe('Quads: 4 hard sets · Hack squat 4');
    // Asks once when you pause; until then what was there stays.
    type('#ps-s1', '');
    type('#ps-s1', '2');
    await answered(flush);
    expect(server.asked).toHaveLength(1);
    expect($('#prminutes').textContent).toBe('About 50 min with warm-up');
    await Bun.sleep(510);
    await answered(flush);
    expect(server.asked).toHaveLength(2);
    expect($('#prmuscles .detail').textContent).toBe('Quads: 2 hard sets · Hack squat 2');
    click('#predit [data-a="muscles"]');
    expect($('#prmuscles')).toBeNull();
  });
  test('Show muscles without a connection: says that it doesn’t count the latest changes', async () => {
    click('#predit [data-a="muscles"]');
    await answered(flush);
    server.answer = () => 'offline';
    type('#ps-s1', '2');
    await Bun.sleep(510);
    await answered(flush);
    expect($('#prwhy').textContent).toBe('No connection. This was before your latest changes.');
    expect($('#prminutes')).not.toBeNull();
    click('#prpick [data-p="hinge-focus"]'); // never asked about
    await answered(flush);
    expect($('#prwhy').textContent).toBe('No connection. The muscles come when there is one.');
    expect($('#prminutes')).toBeNull();
  });

  test('a planned exercise to avoid is marked, with a swap that fits', () => {
    fake.ctx.update((d) => {
      d.exercises['hack-squat']!.feels = 'hurts';
    });
    const slot = () => all('#predit .pex')[0]!;
    expect(slot().querySelector('.warn')!.textContent).toBe('Avoid: you’ve marked it as hurting');
    expect(slot().querySelector('[data-a="swap"]')!.textContent).toBe('Swap to Leg press');
    click('#predit [data-a="swap"]');
    expect(exercises()[0]).toBe('Leg press');
    expect(slot().querySelector('.warn')).toBeNull();
    expect(data().programs['squat-focus']!.slots[0]!.exercise).toBe('hack-squat'); // a draft until Save
  });

  test('unsaved changes survive leaving and coming back; new exercises show up', () => {
    type('#prname', 'Legs');
    view.hide(); // to another tab…
    fake.ctx.update((d) => {
      d.exercises['belt-squat'] = {
        ...d.exercises['plank']!,
        id: 'belt-squat',
        name: 'Belt squat',
      };
    });
    view.show(); // …and back
    expect($<HTMLInputElement>('#prname').value).toBe('Legs');
    click('#predit [data-a="newslot"]');
    expect($('.flist [data-x="belt-squat"]')).not.toBeNull();
  });
});

describe('programs that change elsewhere while there are unsaved changes here', () => {
  test('are shown, and saving doesn’t remove them', () => {
    type('#prname', 'Legs');
    view.hide();
    fake.ctx.update((d) => {
      for (const p of Object.values(d.programs)) p.archived = true;
      d.programs['upper'] = { id: 'upper', name: 'Upper', order: 9, archived: false, slots: [] };
    });
    view.show();
    flush();
    expect(tabs()).toEqual(['Legs (archived)', 'Upper']);
    click('#prpick [data-p="squat-focus"]');
    click('#prsave');
    expect(Object.keys(data().programs)).toContain('upper');
    expect(data().programs['squat-focus']).toMatchObject({ name: 'Legs', archived: true });
  });
});

describe('after a change that was asked for', () => {
  beforeEach(() => {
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
    view.show();
    flush();
  });
  test('it can go back to how it was, saved at once', () => {
    expect($('#prprev').textContent).toContain('28 Dec: “shorter”');
    click('[data-a="goback"]');
    const p = data().programs['squat-focus']!;
    expect([p.name, p.slots.length, 'previous' in p]).toEqual(['Squat focus', 6, false]);
    expect([exercises().length, !!$('#prprev')]).toEqual([6, false]);
  });
  test('or be kept; an ordinary edit doesn’t lose the way back', () => {
    type('#prname', 'Quick squats');
    expect($<HTMLButtonElement>('[data-a="goback"]').disabled).toBe(true);
    expect($<HTMLButtonElement>('[data-a="change"]').disabled).toBe(true);
    click('#prsave');
    expect(data().programs['squat-focus']!.previous!.name).toBe('Squat focus');
    click('[data-a="keep"]');
    expect([
      data().programs['squat-focus']!.name,
      'previous' in data().programs['squat-focus']!,
      !!$('#prprev'),
    ]).toEqual(['Quick squats', false, false]);
  });
  test('asking for a change is for the program on screen', () => {
    click('#prpick [data-p="hinge-focus"]');
    click('[data-a="change"]');
    expect(fake.went.at(-1)).toEqual(['change', { program: 'hinge-focus' }]);
  });
});
