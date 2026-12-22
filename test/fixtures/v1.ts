// Made-up version 1 data covering the cases seen in real use. Not real workout data.

import type { V1Data, V1Exercise } from '../../src/shared/types';

const set = (w: number | null, r: number | null) => ({ w, r });

/** A small version 1 data set covering the cases seen in real use. */
export function v1Fixture(): V1Data & { app: 'gym-log'; version: 1 } {
  const s = (id: string, name: string, sets: number, reps: string, rest: string, unit: V1Exercise['unit'] = 'reps', weighted = true): V1Exercise => ({ id, name, sets, reps, rest, unit, weighted });
  return {
    app: 'gym-log', version: 1, lastBackup: 1797000000000,
    program: { days: {
      A: { name: 'Squat focus', exercises: [
        s('a1', 'Hack squat', 4, '6–8', '2–3 min'),
        s('a5', "Captain's chair knee raises or reverse crunch", 3, '12', 'Straight into plank', 'reps', false),
        s('x1', 'Sled push', 3, '20 m', '90 s', 'm'),
      ] },
      B: { name: 'Hinge focus', exercises: [
        s('b3', 'Pull-ups or lat pulldown', 3, '8–10', '60–90 s'),
      ] },
      C: { name: 'Strength and carries', exercises: [
        s('c4', 'Leg press or goblet squat', 3, '12', '60–90 s'),
        s('c7', "Farmer's carry (per hand)", 3, '30–40 m', 'Straight into side plank', 'm'),
      ] },
    } },
    sessions: {
      '2026-12-07_A': { date: '2026-12-07', day: 'A', updated: 1797100000000, entries: {
        a1: { name: 'Front squat', sets: [set(40, 8), set(40, 8)], note: '' },
        a5: { name: 'Hanging knee raises', sets: [], note: 'Skipped' },
      } },
      '2026-12-10_B': { date: '2026-12-10', day: 'B', entries: {
        b3: { name: 'Pull-ups or lat pulldown', sets: [set(45, 10), set(45, 9)], note: 'Höj' },
      } },
      '2026-12-13_C': { date: '2026-12-13', day: 'C', entries: {
        c4: { name: 'Leg press or goblet squat', sets: [set(18, 12)], note: '' },
        c7: { name: "Farmer's carry (per hand)", sets: [set(24, null)], note: '' },
      } },
      '2026-12-17_A': { date: '2026-12-17', day: 'A', entries: {
        a1: { name: 'Hack squat', sets: [set(15, 8), set(15, 8)], note: '' },
        a5: { name: "Captain's chair knee raises or reverse crunch", sets: [set(null, null)], note: '' },
        x1: { name: 'Sled push', sets: [set(40, 20)], note: '' },
      } },
    },
  };
}
