// Component tests for the App page (backup), in happy-dom (see test/solid-setup.ts).

import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Session } from '@trana/core/types';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../Backup';
import { backupOf } from '../backup-file';

let fake: FakeContext;
let view: Screen;
const data = () => fake.ctx.data();
const session = (date: string, program: string): Session => ({
  id: `${date}_${program}`,
  date,
  started: 0,
  program,
  programName: '',
  entries: [],
});

beforeEach(() => {
  setSystemTime(new Date(2026, 11, 30)); // dates this year are shown without it
  const initial = exampleData();
  initial.sessions['2026-12-01_squat-focus'] = session('2026-12-01', 'squat-focus');
  fake = fakeContext(initial);
  view = screen(create(fake.ctx));
  view.show();
  flush();
});
afterEach(() => {
  view.hide();
  setSystemTime();
});

const text = (sel: string) => document.querySelector(sel)?.textContent ?? null;
function click(sel: string): void {
  document.querySelector<HTMLElement>(sel)!.click();
  flush();
}

/** Pick a file in the hidden file input. */
async function pick(content: string): Promise<void> {
  if (!document.querySelector('#bfile')) click('#bin');
  const input = document.querySelector<HTMLInputElement>('#bfile')!;
  const file = new File([content], 'backup.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20)); // reading the file
  flush();
}

describe('App page', () => {
  test('says how many sessions are on the device, and shows the version', () => {
    expect(text('#bwhen')).toBe('1 session on this device. Not exported yet.');
    expect(text('#ver')).toBe('Gym log, version dev');
  });

  test('follows the data: a new session shows in the count at once', () => {
    fake.ctx.update((d) => {
      d.sessions['2026-12-02_hinge-focus'] = session('2026-12-02', 'hinge-focus');
    });
    expect(text('#bwhen')).toBe('2 sessions on this device. Not exported yet.');
  });

  test('import: summary first, then Import merges the file in', async () => {
    const other = exampleData();
    other.sessions['2026-11-07_hinge-focus'] = session('2026-11-07', 'hinge-focus');
    other.sessions['2026-12-22_squat-focus'] = session('2026-12-22', 'squat-focus');
    await pick(JSON.stringify(backupOf(other)));
    expect(text('#bfound')).toStartWith(
      'This file has 2 sessions (7 Nov – 22 Dec), 3 programs and',
    );
    click('#bdo');
    const days = () => Object.values(data().sessions).map((s) => `${s.date} ${s.program}`);
    expect(days().sort()).toEqual([
      '2026-11-07 hinge-focus',
      '2026-12-01 squat-focus',
      '2026-12-22 squat-focus',
    ]);
    expect(text('#bstat')).toBe('Import done.');
    expect(text('#bfound')).toBeNull();
  });

  test('import: Cancel leaves the data alone; a wrong file is refused', async () => {
    await pick(JSON.stringify(backupOf(exampleData())));
    click('#bno');
    expect(text('#bfound')).toBeNull();
    expect(Object.keys(data().sessions).length).toBe(1);
    await pick('{"not":"a backup"}');
    expect(text('#bstat')).toBe('That file isn’t a Gym log backup.');
    expect(text('#bfound')).toBeNull();
  });
});
