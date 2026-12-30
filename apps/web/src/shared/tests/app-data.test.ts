import { describe, expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import type { Data, Session } from '@trana/core/types';
import { createMemo, createRoot, flush } from 'solid-js';
import { createAppData } from '../app-data';

const session = (id: string): Session => ({
  id,
  date: id.slice(0, 10),
  started: 0,
  program: 'squat-focus',
  programName: 'Squat focus',
  entries: [],
});

function setUp() {
  const saved: Data[] = [];
  const app = createAppData(exampleData(), (d) => {
    saved.push(d);
    return true;
  });
  return { app, saved };
}

describe('app data store', () => {
  test('update changes the data and saves a plain copy', () => {
    const { app, saved } = setUp();
    expect(
      app.update((d) => {
        d.sessions['2026-12-01_a'] = session('2026-12-01_a');
      }),
    ).toBe(true);
    expect(Object.keys(app.data.sessions)).toEqual(['2026-12-01_a']);
    expect(saved.length).toBe(1);
    expect(JSON.parse(JSON.stringify(saved[0]))).toEqual(saved[0]!); // plain data, nothing reactive
    expect(saved[0]!.sessions['2026-12-01_a']!.program).toBe('squat-focus');
  });

  test('reads in a memo follow updates and replacements', () => {
    const { app } = setUp();
    const count = createRoot(() => createMemo(() => Object.keys(app.data.sessions).length));
    flush();
    expect(count()).toBe(0);
    app.update((d) => {
      d.sessions['2026-12-01_a'] = session('2026-12-01_a');
    });
    expect(count()).toBe(1);
    app.update((d) => {
      delete d.sessions['2026-12-01_a'];
    });
    expect(count()).toBe(0);
    const next = exampleData();
    next.sessions['2026-12-02_b'] = session('2026-12-02_b');
    next.sessions['2026-12-03_c'] = session('2026-12-03_c');
    app.replace(next);
    expect(count()).toBe(2);
  });

  test('replace keeps no link to the object passed in, and can skip saving', () => {
    const { app, saved } = setUp();
    const next = exampleData();
    expect(app.replace(next, { persist: false })).toBe(true);
    expect(saved.length).toBe(0);
    next.programs['squat-focus']!.name = 'Changed outside';
    expect(app.data.programs['squat-focus']!.name).toBe('Squat focus');
  });

  test('a failed save is reported', () => {
    const app = createAppData(exampleData(), () => false);
    expect(
      app.update((d) => {
        d.settings.lastBackup = 1;
      }),
    ).toBe(false);
    expect(app.data.settings.lastBackup).toBe(1); // still changed in memory
  });
});
