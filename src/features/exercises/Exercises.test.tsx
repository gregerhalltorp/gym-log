// Component tests for the Exercises screen, in happy-dom (see test/solid-setup.ts).

import { test, describe, expect, beforeEach } from 'bun:test';
import { flush } from 'solid-js';
import { seedData } from '@shared/upgrade';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import { mount } from './Exercises';

let data: Data, saves: number, view: SliceView;

beforeEach(() => {
  document.body.innerHTML = '<div id="exercises"></div>';
  data = seedData();
  saves = 0;
  const ctx: AppContext = {
    data: () => data,
    save: () => { saves++; return true; },
    replaceData: next => { data = next; return true; },
    navigate: () => {},
    toast: () => document.createElement('div'),
    flush: () => {},
  };
  view = mount(ctx);
  view.show();
  flush();
});

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const value = (sel: string) => $<HTMLInputElement>(sel).value;
const alts = () => $('.alts').textContent;
const status = () => $('#exstat').textContent;
function click(sel: string): void { $(sel).click(); flush(); }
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

describe('Exercises screen', () => {
  test('shows the first exercise by name, with its muscles and alternatives', () => {
    const first = Object.values(data.exercises).sort((a, b) => a.name.localeCompare(b.name))[0]!;
    expect(value('#exsel')).toBe(first.id);
    expect(value('#ex-name')).toBe(first.name);
    expect(value('#ex-pattern')).toBe(first.pattern ?? '');
    expect(document.querySelectorAll('.mrow').length).toBe(first.muscles.length);
    choose('#exsel', 'barbell-row');
    expect(value('#ex-pattern')).toBe('horizontal-pull');
    expect(alts()).toContain('Seated cable row');
  });

  test('alternatives follow the draft as you edit', () => {
    choose('#exsel', 'reverse-crunch');
    const before = alts();
    choose('#ex-pattern', '');
    expect(alts()).toBe('Alternatives: none with this pattern and muscle profile');
    choose('#ex-pattern', 'trunk-flexion');
    expect(alts()).toBe(before);
  });

  test('edits are a draft until Save', () => {
    choose('#exsel', 'plank');
    type('#ex-notes', 'Squeeze glutes');
    choose('#ex-measure', 'time');
    tick('#ex-weighted', false);
    choose('#exa-0', '2');
    expect(status()).toBe('Unsaved changes');
    expect(data.exercises['plank']!.notes).not.toBe('Squeeze glutes');
    click('#exsave');
    const x = data.exercises['plank']!;
    expect([x.notes, x.measure, x.weighted, x.muscles[0]!.activation]).toEqual(['Squeeze glutes', 'time', false, 2]);
    expect(saves).toBe(1);
    expect(status()).toBe('Saved');
  });

  test('a new exercise is named, given muscles, and saved under an id from its name', () => {
    click('#expick [data-a="newex"]');
    expect(value('#ex-name')).toBe('New exercise');
    type('#ex-name', 'Cable crunch');
    choose('#ex-pattern', 'trunk-flexion');
    click('#exedit [data-a="addmuscle"]');
    choose('#exm-0', 'abs');
    choose('#exa-0', '4');
    click('#exsave');
    expect(data.exercises['cable-crunch']).toMatchObject({ name: 'Cable crunch', pattern: 'trunk-flexion', muscles: [{ muscle: 'abs', activation: 4 }] });
    expect(value('#exsel')).toBe('cable-crunch'); // still showing it under its new id
  });

  test('remove a muscle; Discard brings it back', () => {
    choose('#exsel', 'plank');
    const n = document.querySelectorAll('.mrow').length;
    click('.mrow [data-a="rmmuscle"]');
    expect(document.querySelectorAll('.mrow').length).toBe(n - 1);
    click('#exundo');
    expect(document.querySelectorAll('.mrow').length).toBe(n);
    expect(status()).toBe('');
  });

  test('only exercises not in use can be deleted', () => {
    choose('#exsel', 'hack-squat');
    expect(document.querySelector('[data-a="delex"]')).toBeNull();
    choose('#exsel', 'goblet-squat');
    click('[data-a="delex"]');
    click('#exsave');
    expect(data.exercises['goblet-squat']).toBeUndefined();
  });
});
