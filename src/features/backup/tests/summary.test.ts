import { test, describe, expect } from 'bun:test';
import { deviceLine, importSummary } from '../summary';
import { emptyData } from '@shared/data';
import { exampleData } from '../../../../test/fixtures/programs';
import type { Session } from '@shared/types';

const session = (date: string): Session => ({ id: `${date}_x`, date, program: 'x', programName: '', entries: [] });

describe('App page summaries', () => {
  test('device line: count and last export', () => {
    const d = emptyData();
    expect(deviceLine(d)).toBe('0 sessions on this device. Not exported yet.');
    d.sessions['a'] = session('2026-12-01');
    d.settings.lastBackup = new Date(2026, 11, 3, 12).getTime();
    expect(deviceLine(d)).toBe('1 session on this device. Last export: 3 Dec.');
  });

  test('import summary: sessions, date range, programs and exercises', () => {
    const d = exampleData();
    for (const day of ['2026-12-22', '2026-11-07', '2026-12-01']) d.sessions[day] = session(day);
    expect(importSummary(d)).toEqual({ sessions: '3 sessions', range: ' (7 Nov – 22 Dec)', rest: `3 programs and ${Object.keys(d.exercises).length} exercises` });
    expect(importSummary(emptyData())).toEqual({ sessions: '0 sessions', range: '', rest: '0 programs and 0 exercises' });
  });
});
