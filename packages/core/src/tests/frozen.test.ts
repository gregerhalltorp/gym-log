import { expect, test } from 'bun:test';
import { catalogue, newData } from '../catalogue';
import { frozen, MUSCLES } from '../data';
import { PROFILES } from '../programs';

test('shared data can’t be changed by mistake, not even deep inside', () => {
  expect(() => (MUSCLES as string[]).push('x')).toThrow(TypeError);
  expect(() => {
    PROFILES.running.name = 'x';
  }).toThrow(TypeError);
  const o = frozen({ a: [{ b: 1 }] });
  expect(() => {
    o.a[0]!.b = 2;
  }).toThrow(TypeError);
});

test('what’s copied from it can: a new install has data of its own', () => {
  const first = catalogue()[0]!;
  first.equipment!.push('barbell');
  const other = catalogue()[0]!;
  expect(other.equipment).not.toEqual(first.equipment);
  newData().exercises[other.id]!.name = 'Mine';
  expect(newData().exercises[other.id]!.name).toBe(other.name);
});
