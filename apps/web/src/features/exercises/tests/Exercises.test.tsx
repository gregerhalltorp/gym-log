// Component tests for the Exercises screen, in happy-dom (see test/solid-setup.ts).

import { beforeEach, describe, expect, test } from 'bun:test';
import { clone } from '@trana/core/data';
import { exampleData } from '@trana/core/testing';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../Exercises';

let fake: FakeContext;
let view: Screen | undefined;
const data = () => fake.ctx.data();

beforeEach(() => {
  view?.hide();
  document.body.innerHTML = '';
  const initial = exampleData();
  fake = fakeContext(initial);
  view = screen(create(fake.ctx));
  view.show();
  flush();
});

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const value = (sel: string) => $<HTMLInputElement>(sel).value;
const alts = () => $('.alts').textContent;
const status = () => $('#exstat').textContent;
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
function choose(sel: string, v: string): void {
  const el = $<HTMLSelectElement>(sel);
  el.value = v;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  flush();
}
function tick(sel: string, on: boolean): void {
  const el = $<HTMLInputElement>(sel);
  el.checked = on;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  flush();
}

/** Open an exercise from the list. */
function open(id: string): void {
  document.querySelector<HTMLElement>('#expick [data-a="list"]')?.click();
  flush();
  click(`.flist [data-x="${id}"]`);
}

describe('Exercises screen', () => {
  test('search and filter, then open an exercise and go back to the same list', () => {
    const list = () =>
      [...document.querySelectorAll<HTMLElement>('.flist button')].map((b) => b.dataset.x);
    expect(list().length).toBe(Object.keys(data().exercises).length);
    choose('.fpattern', 'horizontal-pull');
    type('.ftext', 'cable');
    expect(list()).toEqual(['seated-cable-row', 'single-arm-cable-row']);
    click('[data-x="seated-cable-row"]');
    expect(value('#ex-name')).toBe('Seated cable row');
    expect(value('#ex-pattern')).toBe('horizontal-pull');
    expect(alts()).toContain('Barbell row');
    click('#expick [data-a="list"]');
    expect(list()).toEqual(['seated-cable-row', 'single-arm-cable-row']);
  });

  test('equipment, positions, joints and how it feels', () => {
    open('bench-press');
    click('#ex-equipment [data-t="rack"]');
    click('#ex-positions [data-t="arms-back"]');
    choose('#exj-shoulder', '3');
    choose('#ex-feels', 'hurts');
    click('#exsave');
    expect(clone(data().exercises['bench-press'])).toMatchObject({
      equipment: ['barbell', 'bench'],
      positions: ['arms-back'],
      joints: { shoulder: 3 },
      feels: 'hurts',
    });
    open('incline-dumbbell-press');
    expect(alts()).not.toContain('Bench press (');
  });

  test('a verdict given elsewhere isn’t lost when an open draft is saved', () => {
    open('plank');
    type('#ex-notes', 'Squeeze glutes');
    view!.hide(); // to Train…
    fake.ctx.update((d) => {
      d.exercises['bench-press']!.feels = 'hurts';
    });
    view!.show(); // …and back
    click('#exsave');
    expect([data().exercises['plank']!.notes, data().exercises['bench-press']!.feels]).toEqual([
      'Squeeze glutes',
      'hurts',
    ]);
  });

  test('alternatives follow the draft as you edit', () => {
    open('reverse-crunch');
    const before = alts();
    choose('#ex-pattern', '');
    expect(alts()).toBe('Alternatives: none with this pattern and muscle profile');
    choose('#ex-pattern', 'trunk-flexion');
    expect(alts()).toBe(before);
  });

  test('edits are a draft until Save', () => {
    open('plank');
    type('#ex-notes', 'Squeeze glutes');
    choose('#ex-measure', 'time');
    tick('#ex-weighted', false);
    choose('#exa-0', '2');
    expect(status()).toBe('Unsaved changes');
    expect(data().exercises['plank']!.notes).not.toBe('Squeeze glutes');
    click('#exsave');
    const x = data().exercises['plank']!;
    expect([x.notes, x.measure, x.weighted, x.muscles[0]!.activation]).toEqual([
      'Squeeze glutes',
      'time',
      false,
      2,
    ]);
    expect(fake.saves()).toBe(1);
    expect(status()).toBe('Saved');
  });

  test('a new exercise is named, given muscles, and saved under an id from its name', () => {
    click('#expick [data-a="newex"]');
    expect(value('#ex-name')).toBe('New exercise');
    type('#ex-name', 'Belt squat');
    choose('#ex-pattern', 'trunk-flexion');
    click('#exedit [data-a="addmuscle"]');
    choose('#exm-0', 'abs');
    choose('#exa-0', '4');
    click('#exsave');
    expect(clone(data().exercises['belt-squat'])).toMatchObject({
      name: 'Belt squat',
      pattern: 'trunk-flexion',
      muscles: [{ muscle: 'abs', activation: 4 }],
    });
    expect(value('#ex-name')).toBe('Belt squat'); // still showing it under its new id
  });

  test('remove a muscle; Discard brings it back', () => {
    open('plank');
    const n = document.querySelectorAll('.mrow').length;
    click('.mrow [data-a="rmmuscle"]');
    expect(document.querySelectorAll('.mrow').length).toBe(n - 1);
    click('#exundo');
    expect(document.querySelectorAll('.mrow').length).toBe(n);
    expect(status()).toBe('');
  });

  test('only exercises not in use can be deleted', () => {
    open('hack-squat');
    expect(document.querySelector('[data-a="delex"]')).toBeNull();
    open('goblet-squat');
    click('[data-a="delex"]');
    expect(document.querySelector('.flist')).not.toBeNull();
    click('#exsave');
    expect(data().exercises['goblet-squat']).toBeUndefined();
  });
});
