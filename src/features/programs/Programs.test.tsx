// Component tests for the Programs screen, in happy-dom (see test/solid-setup.ts).

import { test, describe, expect, beforeEach } from 'bun:test';
import { flush } from 'solid-js';
import { seedData } from '@shared/upgrade';
import type { AppContext, SliceView } from '@shared/context';
import type { Data } from '@shared/types';
import { mount } from './Programs';

let data: Data, saves: number, view: SliceView;

beforeEach(() => {
  document.body.innerHTML = '<div id="programs"></div>';
  data = seedData();
  data.sessions['2026-12-01_squat-focus'] = {
    id: '2026-12-01_squat-focus', date: '2026-12-01', program: 'squat-focus', programName: 'Squat focus',
    entries: [{ slot: 's1', exercise: 'hack-squat', name: 'Hack squat', note: '', skipped: false, sets: [{ w: 30, r: 8 }] }],
  };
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
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tabs = () => all('#prpick [data-p]').map(b => b.textContent);
const pressed = () => all('#prpick [aria-pressed="true"]').map(b => b.dataset.p);
const exercises = () => all('#predit .pex select').map(s => (s as HTMLSelectElement).value);
const status = () => $('#prstat').textContent;
function click(sel: string): void { $(sel).click(); flush(); }
function type(sel: string, text: string): void {
  const el = $<HTMLInputElement>(sel);
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
}
function choose(sel: string, value: string): void {
  const el = $<HTMLSelectElement>(sel);
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  flush();
}

describe('Programs screen', () => {
  test('shows the first program and its slots', () => {
    expect(tabs()).toEqual(['Squat focus', 'Hinge focus', 'Strength and carries']);
    expect(pressed()).toEqual(['squat-focus']);
    expect($<HTMLInputElement>('#prname').value).toBe('Squat focus');
    expect(exercises()[0]).toBe('hack-squat');
    expect($<HTMLButtonElement>('#predit .pex [data-a="up"]').disabled).toBe(true);
  });

  test('edits are a draft until Save', () => {
    type('#prname', 'Legs');
    type('#ps-s1', '');
    expect($<HTMLInputElement>('#ps-s1').value).toBe(''); // no snapping back to 1 while typing
    type('#ps-s1', '5');
    choose('#pe-s2', 'goblet-squat');
    expect(status()).toBe('Unsaved changes');
    expect(data.programs['squat-focus']!.name).toBe('Squat focus');
    click('#prsave');
    const p = data.programs['squat-focus']!;
    expect([p.name, p.slots[0]!.sets, p.slots[1]!.exercise]).toEqual(['Legs', 5, 'goblet-squat']);
    expect(saves).toBe(1);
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
    click('#prsave');
    expect(data.programs['squat-focus']!.slots.map(s => s.id)).toEqual(['s1', 's3', 's4', 's5', 's6', 's2']);
  });

  test('a new program is picked and can be named', () => {
    click('#prpick [data-a="newprog"]');
    expect(pressed()).toEqual(['new-program']);
    type('#prname', 'Arms');
    click('#prsave');
    expect(data.programs['new-program']!.name).toBe('Arms');
  });

  test('a program with history is archived; one without is deleted', () => {
    expect($('#predit [data-a="archive"]').textContent).toBe('Archive program');
    click('#predit [data-a="archive"]');
    expect(tabs()[0]).toBe('Squat focus (archived)');
    click('#predit [data-a="unarchive"]');
    click('#prpick [data-p="hinge-focus"]');
    expect($('#predit [data-a="archive"]').textContent).toBe('Delete program');
    click('#predit [data-a="archive"]');
    expect(tabs()).toEqual(['Squat focus', 'Strength and carries']);
    expect(pressed()).toEqual(['squat-focus']);
  });

  test('unsaved changes survive leaving and coming back; new exercises show up', () => {
    type('#prname', 'Legs');
    data.exercises['cable-crunch'] = { ...data.exercises['plank']!, id: 'cable-crunch', name: 'Cable crunch' };
    view.show();
    flush();
    expect($<HTMLInputElement>('#prname').value).toBe('Legs');
    expect([...$<HTMLSelectElement>('#pe-s1').options].map(o => o.value)).toContain('cable-crunch');
  });
});
