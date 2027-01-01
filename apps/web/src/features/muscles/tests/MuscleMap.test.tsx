import { afterEach, expect, test } from 'bun:test';
import { render } from '@solidjs/web';
import type { Worked } from '@trana/api';
import { MUSCLES } from '@trana/core/data';
import { flush } from 'solid-js';
import { BACK, FRONT } from '../body';
import { MuscleMap } from '../MuscleMap';

const worked: Worked = {
  scale: [0, 2, 3, 4, 5],
  muscles: [
    {
      muscle: 'quads',
      sets: 3.25,
      step: 3,
      main: true,
      from: [{ name: 'Hack squat', sets: 3.25 }],
    },
    { muscle: 'glutes', sets: 1, step: 1, main: false, from: [{ name: 'Hack squat', sets: 1 }] },
  ],
  unknown: ['My own'],
};
let gone: (() => void) | undefined;
function show(w: Worked, week = false): void {
  gone = render(() => <MuscleMap worked={w} week={week} />, document.body);
  flush();
}
afterEach(() => {
  gone?.();
  document.body.replaceChildren();
});
const text = (sel: string) => document.querySelector(sel)!.textContent;
const names = () => [...document.querySelectorAll('.mainly button')].map((b) => b.textContent);

test('every muscle in the catalogue has a place on the body', () => {
  const drawn = new Set([...FRONT, ...BACK].map(([m]) => m));
  expect(MUSCLES.filter((m) => !drawn.has(m))).toEqual([]);
});

test('colours by step, names the main ones, and says what’s behind a muscle', () => {
  show(worked);
  expect(names()).toEqual(['Quads']);
  const step = (m: string) => document.querySelector(`[data-muscle="${m}"]`)!.getAttribute('class');
  expect([step('quads'), step('glutes'), step('chest')].map((c) => c?.match(/m\d/)?.[0])).toEqual([
    'm3',
    'm1',
    'm0',
  ]);
  document.querySelector<HTMLElement>('[data-m="quads"]')!.click();
  flush();
  expect(text('.detail')).toBe('Quads: 3,3 hard sets · Hack squat 3,3');
  expect(text('.unknown')).toContain('My own');
});

test('the scale in words, for a workout and for a week', () => {
  show(worked);
  expect(text('.scale')).toBe('Hard setsunder 22–33–44–55 or more');
  gone?.();
  show({ scale: [0, 4, 7, 10, 13], muscles: [], unknown: [] }, true);
  expect(text('.scale')).toBe('Hard sets a weekunder 44–77–1010–1313 or more');
  expect(text('.musclemap')).toContain('No muscles to show yet.');
});
