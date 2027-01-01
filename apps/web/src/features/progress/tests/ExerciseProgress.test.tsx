import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test';
import { render } from '@solidjs/web';
import type { Progress } from '@trana/api';
import { flush } from 'solid-js';
import { answered, type FakeLatest, fakeLatest } from '../../../../test/fake-latest';
import { ExerciseProgress } from '../ExerciseProgress';

const progress: Progress = {
  measure: 'reps',
  load: 'total',
  weighted: true,
  points: [
    ['a', '2026-12-01', 40],
    ['b', '2026-12-08', 42.5],
    ['c', '2026-12-15', 45],
  ].map(([session, date, w]) => ({
    session: session as string,
    date: date as string,
    value: w as number,
    sets: [[{ w: w as number, r: 8 }]],
  })),
};
let server: FakeLatest;
let hide = () => {};
beforeEach(() => {
  setSystemTime(new Date(2026, 11, 30)); // dates this year are shown without it
  server = fakeLatest(() => [200, progress]);
});
afterEach(() => {
  hide();
  setSystemTime();
});
function show(quiet = false): void {
  hide();
  const root = document.body.appendChild(document.createElement('div'));
  const stop = render(
    () => <ExerciseProgress exercise="hack-squat" quiet={quiet} latest={server.latest} />,
    root,
  );
  hide = () => {
    stop();
    root.remove();
    hide = () => {};
  };
  flush();
}
const text = (sel: string) => document.querySelector(sel)?.textContent;

test('the graph; tapping a session shows what was done', async () => {
  show();
  expect(text('#pwait')).toBe('Fetching the graph…');
  await answered(flush);
  expect(server.asked).toEqual(['/v1/progress/hack-squat']);
  expect(text('.phead')).toContain('Best 45 · +5 kg since 1 Dec');
  expect(text('.pdetail')).toBe('15 Dec 45 kg × 8');
  document.querySelector('[data-s="b"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  flush();
  expect(text('.pdetail')).toBe('8 Dec 42,5 kg × 8');
});

test('without a connection: the last one there was, or that there’s none yet', async () => {
  server.answer = () => 'offline';
  show();
  await answered(flush);
  expect(text('#pwait')).toContain('No connection.');
  server.answer = () => [200, progress];
  show();
  await answered(flush);
  server.answer = () => 'offline';
  show();
  await answered(flush);
  expect(text('.pdetail')).toBe('15 Dec 45 kg × 8');
});

test('on an exercise’s page, nothing until there’s something to draw', async () => {
  server.answer = () => [200, { ...progress, points: [] }];
  show(true);
  await answered(flush);
  expect(document.querySelector('.progress, #pwait')).toBeNull();
  show();
  await answered(flush);
  expect(text('.progress')).toContain('Nothing logged yet');
});
