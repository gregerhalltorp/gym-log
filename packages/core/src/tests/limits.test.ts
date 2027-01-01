import { describe, expect, test } from 'bun:test';
import { JOINTS, POSITIONS } from '../data';
import {
  JOINT_POSITIONS,
  limitLabel,
  reasonText,
  removeLimit,
  setLimit,
  suggestion,
  verdict,
  verdictText,
} from '../limits';
import { exampleData } from '../testing';
import type { Limit, LimitLevel, Position } from '../types';

const bank = () => exampleData().exercises;
const position = (p: Position, level: LimitLevel, note = ''): Limit => ({
  on: { position: p },
  level,
  note,
});

describe('verdict', () => {
  test('without limits everything is ok', () => {
    for (const x of Object.values(bank())) expect(verdict(x).level).toBe('ok');
  });
  test('a position, with its note', () => {
    const b = bank();
    const v = verdict(b['kettlebell-swing']!, [
      position('bent-forward', 'careful', 'fine once warm'),
    ]);
    expect(verdictText(v)).toBe('Careful: bent forward (fine once warm)');
    expect(verdict(b['leg-press']!, [position('bent-forward', 'avoid')]).level).toBe('ok');
  });
  test('the strictest limit wins', () => {
    const v = verdict(bank()['pistol-squat']!, [
      position('deep-knee-bend', 'careful'),
      { on: { joint: 'knee' }, level: 'avoid', note: '' },
    ]);
    expect(verdictText(v)).toBe('Avoid: strain on the knee');
  });
  test('joints: only heavy strain counts in full; avoiding also marks moderate strain, to try out', () => {
    const b = bank();
    const knee = (level: LimitLevel): Limit[] => [{ on: { joint: 'knee' }, level, note: '' }];
    expect(b['leg-press']!.joints!.knee).toBe(2);
    const some = verdict(b['leg-press']!, knee('avoid'));
    expect(some).toEqual({
      level: 'careful',
      why: 'limits',
      limits: [{ on: { joint: 'knee' }, note: '' }],
      moderate: true,
    });
    expect(reasonText(some)).toBe('some strain on the knee');
    expect(verdict(b['leg-press']!, knee('careful')).level).toBe('ok');
    expect(b['leg-extension']!.joints!.knee).toBe(3);
    expect([
      verdict(b['leg-extension']!, knee('avoid')).level,
      verdict(b['leg-extension']!, knee('careful')).level,
    ]).toEqual(['avoid', 'careful']);
    // A stricter reason hides the moderate one.
    expect(
      verdict(b['leg-press']!, [...knee('avoid'), position('deep-knee-bend', 'careful')]).moderate,
    ).toBe(b['leg-press']!.positions!.includes('deep-knee-bend') ? undefined : true);
  });
  test('the person’s own verdict beats limits, both ways', () => {
    const b = bank();
    const x = b['pull-ups']!;
    expect(verdict({ ...x, feels: 'works' }, [position('hanging', 'avoid')]).level).toBe('ok');
    expect(verdict({ ...x, feels: 'hurts' }, []).level).toBe('avoid');
  });
  test('unknown is careful, never ok, once there is a limit', () => {
    const { positions, joints, ...x } = bank()['plank']!;
    expect(verdict(x, []).level).toBe('ok');
    expect(verdict(x, [position('twisting', 'avoid')]).level).toBe('careful');
  });
});

describe('limits', () => {
  test('one per thing; changing the level keeps the note', () => {
    const d = exampleData();
    setLimit(d, { position: 'twisting' }, 'careful');
    d.limits![0]!.note = 'fine when slow';
    setLimit(d, { position: 'twisting' }, 'avoid');
    setLimit(d, { joint: 'hip' }, 'careful');
    expect(d.limits!.map((l) => [limitLabel(l.on), l.level, l.note])).toEqual([
      ['Twisting', 'avoid', 'fine when slow'],
      ['Strain on the hip', 'careful', ''],
    ]);
    removeLimit(d, { position: 'twisting' });
    expect(d.limits!.length).toBe(1);
  });
  test('every joint has something to ask, and every position belongs to a joint', () => {
    for (const j of JOINTS) expect(JOINT_POSITIONS[j].length).toBeGreaterThan(0);
    expect(POSITIONS.filter((p) => !JOINTS.some((j) => JOINT_POSITIONS[j].includes(p)))).toEqual(
      [],
    );
  });
  test('suggests what hurting exercises share, until answered', () => {
    const d = exampleData();
    d.exercises['nordic-curl']!.feels = 'hurts';
    expect(suggestion(d)).toBeNull(); // one isn't a pattern
    d.exercises['bird-dog']!.feels = 'hurts';
    expect(suggestion(d)).toEqual({ position: 'kneeling', names: ['Bird dog', 'Nordic curl'] });
    d.settings.notLimits = ['kneeling'];
    expect(suggestion(d)).toBeNull();
    delete d.settings.notLimits;
    setLimit(d, { position: 'kneeling' }, 'careful');
    expect(suggestion(d)).toBeNull();
  });
  test('no suggestion when as many work as hurt', () => {
    const d = exampleData();
    for (const id of ['nordic-curl', 'bird-dog']) d.exercises[id]!.feels = 'hurts';
    for (const id of ['cable-crunch', 'ab-wheel']) d.exercises[id]!.feels = 'works';
    expect(suggestion(d)).toBeNull();
  });
});
