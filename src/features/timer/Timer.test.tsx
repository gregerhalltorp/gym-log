// Component test for the rest timer bar, in happy-dom (see test/solid-setup.ts).

import { test, describe, expect, beforeAll, afterEach, setSystemTime } from 'bun:test';
import { flush } from 'solid-js';
import { mount, start } from './Timer';

beforeAll(() => {
  document.body.innerHTML = '<div id="timer-root"></div>';
  mount();
});
afterEach(() => { document.querySelector<HTMLElement>('#tstop')!.click(); flush(); setSystemTime(); });

const bar = () => document.querySelector<HTMLElement>('#timer')!;
const shown = () => document.querySelector('#tleft')!.textContent;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('rest timer', () => {
  test('start shows the bar with the time left; Stop hides it', () => {
    start(90);
    flush();
    expect(bar().classList.contains('on')).toBe(true);
    expect(document.body.classList.contains('timing')).toBe(true);
    expect(shown()).toBe('1:30');
    document.querySelector<HTMLElement>('#tstop')!.click();
    flush();
    expect(bar().classList.contains('on')).toBe(false);
    expect(document.body.classList.contains('timing')).toBe(false);
  });

  test('+30 s adds to the time left', () => {
    start(60);
    flush();
    document.querySelector<HTMLElement>('#tplus')!.click();
    flush();
    expect(shown()).toBe('1:30');
  });

  test('says "Rest done" when the time is up', async () => {
    start(5);
    setSystemTime(new Date(Date.now() + 6_000));
    await wait(300); // the next tick
    flush();
    expect(shown()).toBe('Rest done');
    expect(bar().classList.contains('done')).toBe(true);
  });
});
