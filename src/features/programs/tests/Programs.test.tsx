// Component tests for the Programs screen, in happy-dom (see test/solid-setup.ts).

import { test, describe, expect, beforeEach } from 'bun:test';
import { flush } from 'solid-js';
import { exampleData } from '../../../../test/fixtures/programs';
import { create } from '../Programs';
import { screen, type Screen } from '../../../../test/screen';
import { fakeContext, type FakeContext } from '../../../../test/fake-context';

let fake: FakeContext, view: Screen | undefined;
const data = () => fake.ctx.data();

beforeEach(() => {
  view?.hide();
  document.body.innerHTML = '';
  const initial = exampleData();
  initial.sessions['2026-12-01_squat-focus'] = {
    id: '2026-12-01_squat-focus', date: '2026-12-01', program: 'squat-focus', programName: 'Squat focus',
    entries: [{ slot: 's1', exercise: 'hack-squat', name: 'Hack squat', note: '', skipped: false, sets: [{ w: 30, r: 8 }] }],
  };
  fake = fakeContext(initial);
  view = screen(create(fake.ctx));
  view.show();
  flush();
});

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tabs = () => all('#prpick [data-p]').map(b => b.textContent);
const pressed = () => all('#prpick [aria-pressed="true"]').map(b => b.dataset.p);
const exercises = () => all('#predit .pex .slotex b').map(b => b.textContent);
/** Change a slot's exercise through the list. */
function pick(slot: string, exercise: string): void {
  all('#predit .pex').find(p => p.querySelector(`#pn-${slot}`))!.querySelector<HTMLElement>('[data-a="pick"]')!.click();
  flush();
  click(`.flist [data-x="${exercise}"]`);
}
const status = () => $('#prstat').textContent;
function click(sel: string): void { $(sel).click(); flush(); }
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
    expect(data().programs['squat-focus']!.slots.map(s => s.id)).toEqual(['s1', 's3', 's4', 's5', 's6', 's2']);
  });

  test('a new program is picked and can be named', () => {
    click('#prpick [data-a="newprog"]');
    expect(pressed()).toEqual(['new-program']);
    type('#prname', 'Arms');
    click('#prsave');
    expect(data().programs['new-program']!.name).toBe('Arms');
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

  test('Show muscles follows the draft; tapping a muscle shows what works it', () => {
    click('#predit [data-a="muscles"]');
    const quads = () => $('#prmuscles .detail').textContent;
    click('#prmuscles .mainly [data-m="quads"]');
    expect(quads()).toBe('Quads: 6,4 hard sets · Hack squat 4, Walking lunges 2,4');
    type('#ps-s1', '1');
    expect(quads()).toBe('Quads: 3,4 hard sets · Walking lunges 2,4, Hack squat 1');
    expect(document.querySelector('#prmuscles [data-muscle="quads"]')!.classList.contains('m3')).toBe(true);
    click('#predit [data-a="muscles"]');
    expect($('#prmuscles')).toBeNull();
  });

  test('a planned exercise to avoid is marked, with a swap that fits', () => {
    fake.ctx.update(d => { d.exercises['hack-squat']!.feels = 'hurts'; });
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
    view!.hide(); // to another tab…
    fake.ctx.update(d => { d.exercises['belt-squat'] = { ...d.exercises['plank']!, id: 'belt-squat', name: 'Belt squat' }; });
    view!.show(); // …and back
    expect($<HTMLInputElement>('#prname').value).toBe('Legs');
    click('#predit [data-a="newslot"]');
    expect($('.flist [data-x="belt-squat"]')).not.toBeNull();
  });
});
