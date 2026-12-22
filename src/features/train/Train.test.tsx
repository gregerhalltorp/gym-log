// Component tests for the Train screen, in happy-dom (see test/solid-setup.ts).
// The screen is shown with a fake shell; data is the seed program plus made-up sessions.

import { test, describe, expect, beforeEach } from 'bun:test';
import { flush } from 'solid-js';
import { seedData } from '@shared/upgrade';
import { sessionId } from '@shared/data';
import { today } from '@shared/format';
import type { Data } from '@shared/types';
import { createSignal } from 'solid-js';
import type { Slice } from '@shared/context';
import { create, type TrainProps } from './Train';
import { screen, type Screen } from '../../../test/screen';
import { fakeContext, type FakeContext } from '../../../test/fake-context';

let fake: FakeContext, view: Screen | undefined, train: Slice<TrainProps>;
/** The route params Train is shown with (#/train/:program/:date). */
const [params, setParams] = createSignal<TrainProps['params']>({});
const data = () => fake.ctx.data();

async function setUp(prepare: (d: Data) => void = () => {}): Promise<void> {
  view?.hide();
  document.body.innerHTML = '';
  setParams({});
  const initial = seedData();
  prepare(initial);
  fake = fakeContext(initial);
  train = create(fake.ctx);
  view = screen(train, () => ({ params: params() }));
  view.show();
  await settle(); // Train opens what the URL asks for as its own task
}

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const pressed = () => all('.prog').filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.querySelector('b')!.textContent);
function type(sel: string, text: string): void {
  const el = $<HTMLInputElement>(sel);
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
}
/** Let a URL change be handled (it runs as its own task, like a tap). */
async function settle(): Promise<void> { flush(); await Promise.resolve(); flush(); }
function click(sel: string): void { $<HTMLButtonElement>(sel).click(); flush(); }

describe('Train screen', () => {
  beforeEach(() => setUp());

  test('opens the program up next, marked, with a card per exercise', () => {
    expect(all('.prog').map(b => b.querySelector('b')!.textContent)).toEqual(['Squat focus', 'Hinge focus', 'Strength and carries']);
    expect(pressed()).toEqual(['Squat focus']);
    expect($('.prog .nx').textContent).toBe('Up next');
    expect(all('.card h3').map(h => h.textContent)).toContain('Hack squat');
    expect($<HTMLInputElement>('#date').value).toBe(today());
  });

  test('switching program shows its exercises', () => {
    click('.prog[data-p="hinge-focus"]');
    expect(pressed()).toEqual(['Hinge focus']);
    expect($('.card h3').textContent).toBe('Romanian deadlift');
  });

  test('typed text is kept as typed, and saved as numbers', () => {
    type('#w-0-0', '17,');
    expect($<HTMLInputElement>('#w-0-0').value).toBe('17,');
    type('#w-0-0', '17,5');
    type('#r-0-0', '8');
    train.leave!();
    flush();
    const s = data().sessions[sessionId(today(), 'squat-focus')]!;
    expect(s.entries[0]!.sets[0]).toEqual({ w: 17.5, r: 8 });
    expect(fake.saves()).toBe(1);
    expect($('#status').textContent).toBe('Saved');
  });

  test('nothing is saved for an untouched session', () => {
    train.leave!();
    flush();
    expect(Object.keys(data().sessions)).toEqual([]);
    expect(fake.saves()).toBe(0);
  });

  test('adding a set carries the last set’s weight over; removing takes it away', () => {
    const sets = () => all('.card[data-e="0"] .set').length;
    const before = sets();
    type(`#w-0-${before - 1}`, '20');
    click('.card[data-e="0"] [data-a="add"]');
    expect(sets()).toBe(before + 1);
    expect($<HTMLInputElement>(`#w-0-${before}`).value).toBe('20');
    click('.card[data-e="0"] [data-a="del"]');
    expect(sets()).toBe(before);
  });

  test('follows the data: a renamed program and the first save show at once', () => {
    fake.ctx.update(d => { d.programs['hinge-focus']!.name = 'Hinge day'; });
    expect(all('.prog b').map(b => b.textContent)).toContain('Hinge day');
    expect($('.prog[data-p="squat-focus"] .nx')).not.toBeNull();
    type('#w-0-0', '20');
    train.leave!();
    flush();
    expect($('.prog[data-p="squat-focus"]').textContent).toContain('Last');
    expect(document.querySelector('.panel.notice')).toBeNull(); // the "New here?" note goes away
  });

  test('skip and undo', () => {
    click('.card[data-e="1"] [data-a="skip"]');
    expect(all('.card.skipped').length).toBe(1);
    click('.card[data-e="1"] [data-a="unskip"]');
    expect(all('.card.skipped').length).toBe(0);
  });
});

describe('Train screen with history', () => {
  beforeEach(() => setUp(d => {
    d.sessions['2026-12-01_squat-focus'] = {
      id: '2026-12-01_squat-focus', date: '2026-12-01', program: 'squat-focus', programName: 'Squat focus', updated: 1,
      entries: [{ slot: 's1', exercise: 'hack-squat', name: 'Hack squat', note: 'Djupare', skipped: false,
        sets: [{ w: 30, r: 8 }, { w: 32.5, r: 8 }] }],
    };
  }));

  test('the program done least recently is up next', () => {
    expect(pressed()).toEqual(['Hinge focus']);
  });

  test('shows last time and fills empty weights from it', () => {
    click('.prog[data-p="squat-focus"]');
    expect($('.card[data-e="0"] .last').textContent).toContain('Djupare');
    expect($<HTMLInputElement>('#w-0-0').placeholder).toBe('30');
    type('#w-0-1', '35');
    click('.card[data-e="0"] [data-a="copy"]');
    const ws = all('.card[data-e="0"] .set input[id^="w-"]').map(i => (i as HTMLInputElement).value);
    expect(ws).toEqual(['30', '35', '32,5', '32,5']);
  });

  test('opens a past session from History', async () => {
    setParams({ program: 'squat-focus', date: '2026-12-01' });
    await settle();
    expect(pressed()).toEqual(['Squat focus']);
    expect($<HTMLInputElement>('#date').value).toBe('2026-12-01');
    expect($<HTMLInputElement>('#w-0-1').value).toBe('32,5');
    expect($('#status').textContent).toBe('Saved');
  });
});
