// Component tests for the History screen, in happy-dom (see test/solid-setup.ts).

import { test, describe, expect, beforeEach } from 'bun:test';
import { flush } from 'solid-js';
import { seedData } from '@shared/upgrade';
import type { AppContext, SliceView, View, ViewParams } from '@shared/context';
import type { Data, Session } from '@shared/types';
import { mount } from './History';

let data: Data, saves: number, view: SliceView, went: [View, ViewParams | undefined][];

const session = (date: string, program: string, w: number): Session => ({
  id: `${date}_${program}`, date, program, programName: '',
  entries: [{ slot: 's1', exercise: 'x', name: 'First lift', note: '', skipped: false, sets: [{ w, r: 8 }] }],
});

beforeEach(() => {
  document.body.innerHTML = '<section id="history"></section>';
  data = seedData();
  for (const s of [session('2026-12-01', 'squat-focus', 30), session('2026-12-03', 'hinge-focus', 50)]) data.sessions[s.id] = s;
  saves = 0; went = [];
  const ctx: AppContext = {
    data: () => data,
    save: () => { saves++; return true; },
    replaceData: next => { data = next; return true; },
    navigate: (v, p) => { went.push([v, p]); },
    toast: () => document.createElement('div'),
    flush: () => {},
  };
  view = mount(ctx);
  view.show();
  flush();
});

const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const ids = () => all('.ses').map(a => a.dataset.id);
function click(sel: string): void { document.querySelector<HTMLElement>(sel)!.click(); flush(); }

describe('History screen', () => {
  test('lists sessions newest first, with their results', () => {
    expect(ids()).toEqual(['2026-12-03_hinge-focus', '2026-12-01_squat-focus']);
    expect(all('.ses')[1]!.querySelector('.sh span')!.textContent).toBe('Squat focus');
    expect(all('.ses')[1]!.querySelector('.rows')!.textContent).toContain('30 kg × 8');
  });

  test('filters by program', () => {
    click('#hfilt [data-f="squat-focus"]');
    expect(ids()).toEqual(['2026-12-01_squat-focus']);
    expect(all('#hfilt [aria-pressed="true"]').map(b => b.textContent)).toEqual(['Squat focus']);
    click('#hfilt [data-f="strength-and-carries"]');
    expect(document.querySelector('#hlist .empty')!.textContent).toBe('No sessions logged yet.');
  });

  test('Edit opens the session in Train', () => {
    click('.ses[data-id="2026-12-01_squat-focus"] [data-a="open"]');
    expect(went).toEqual([['train', { program: 'squat-focus', date: '2026-12-01' }]]);
  });

  test('Delete asks once more; Keep cancels', () => {
    const card = '.ses[data-id="2026-12-03_hinge-focus"]';
    click(`${card} [data-a="del"]`);
    click(`${card} [data-a="cancel"]`);
    expect(ids().length).toBe(2);
    click(`${card} [data-a="del"]`);
    click(`${card} [data-a="del2"]`);
    expect(ids()).toEqual(['2026-12-01_squat-focus']);
    expect(Object.keys(data.sessions)).toEqual(['2026-12-01_squat-focus']);
    expect(saves).toBe(1);
  });

  test('shows sessions saved elsewhere when opened again', () => {
    const s = session('2026-12-05', 'squat-focus', 32.5);
    data.sessions[s.id] = s;
    view.show();
    flush();
    expect(ids()[0]).toBe('2026-12-05_squat-focus');
  });
});
