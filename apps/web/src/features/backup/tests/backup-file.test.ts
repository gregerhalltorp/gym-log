import { describe, test } from 'bun:test';
import assert from 'node:assert/strict';
import { exampleData } from '@trana/core/testing';
import * as B from '../backup-file';

const seed = () => exampleData();

describe('backups', () => {
  test('round trip', () => {
    const d = seed();
    const b = JSON.parse(JSON.stringify(B.backupOf(d, new Date('2026-12-21T10:00:00Z'))));
    assert.equal(b.schema, 2);
    assert.equal(b.exported, '2026-12-21T10:00:00.000Z');
    assert.deepEqual(B.readBackup(b), d);
  });
  test('importing merges limits, one per thing', () => {
    const mine = seed();
    const theirs = seed();
    mine.limits = [
      { on: { joint: 'knee' }, level: 'careful', note: 'mine' },
      { on: { joint: 'hip' }, level: 'avoid', note: '' },
    ];
    theirs.limits = [{ on: { joint: 'knee' }, level: 'avoid', note: 'theirs' }];
    assert.deepEqual(B.mergeData(mine, theirs).limits, [mine.limits[1], theirs.limits[0]]);
    assert.deepEqual(B.mergeData(mine, seed()).limits, mine.limits);
  });
  test('other files are refused', () => {
    assert.throws(() => B.readBackup(null));
    assert.throws(() => B.readBackup({ app: 'other' }));
    assert.throws(() => B.readBackup({ app: 'gym-log', schema: 2, data: {} }));
    assert.throws(
      () => B.readBackup({ app: 'gym-log', version: 1, program: {}, sessions: {} }),
      /another version/,
    );
  });
  test('merging replaces same ids and keeps the rest', () => {
    const a = seed();
    const b = seed();
    a.sessions.x = {
      id: 'x',
      date: '2026-01-01',
      started: 0,
      program: 'squat-focus',
      programName: 'Squat focus',
      entries: [],
    };
    b.sessions.y = {
      id: 'y',
      date: '2026-01-02',
      started: 0,
      program: 'squat-focus',
      programName: 'Squat focus',
      entries: [],
    };
    b.exercises.plank.name = 'Front plank';
    const m = B.mergeData(a, b);
    assert.deepEqual(Object.keys(m.sessions).sort(), ['x', 'y']);
    assert.equal(m.exercises.plank.name, 'Front plank');
    assert.equal(a.exercises.plank.name, 'Plank');
  });
});

test('a backup from another version is told apart from other files', () => {
  const thrown = (o: unknown) => {
    try {
      B.readBackup(o);
    } catch (e) {
      return e;
    }
  };
  assert.ok(thrown({ app: 'gym-log', version: 1 }) instanceof B.OtherVersion);
  assert.ok(!(thrown({ app: 'other' }) instanceof B.OtherVersion));
});
