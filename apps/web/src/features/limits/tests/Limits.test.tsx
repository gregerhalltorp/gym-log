// Component tests for the Limits screen, in happy-dom (see test/solid-setup.ts).

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { clone } from '@trana/core/data';
import { exampleData } from '@trana/core/testing';
import type { Data } from '@trana/core/types';
import { flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { type Screen, screen } from '../../../../test/screen';
import { create } from '../Limits';

let fake: FakeContext;
let view: Screen | undefined;
const data = () => clone(fake.ctx.data()) as Data;
function setUp(prepare: (d: Data) => void = () => {}): void {
  view?.hide(); // some tests set up twice
  const initial = exampleData();
  prepare(initial);
  fake = fakeContext(initial);
  view = screen(create(fake.ctx));
  view.show();
}
afterEach(() => view?.hide());
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
function click(sel: string): void {
  $(sel)!.click();
  flush();
}
function enter(sel: string, value: string): void {
  const el = $(sel) as HTMLInputElement;
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  flush();
}

describe('Limits screen', () => {
  beforeEach(() => setUp());

  test('from a joint to a limit, saved at once; Fine takes it away', () => {
    expect($('#nolimits')).not.toBeNull();
    click('#joints [data-j="knee"]');
    click('[data-k="position:kneeling"] [data-l="avoid"]');
    expect(data().limits).toEqual([{ on: { position: 'kneeling' }, level: 'avoid', note: '' }]);
    enter('[data-limit="position:kneeling"] input', 'fine on a mat');
    click('[data-limit="position:kneeling"] [data-a="level"]');
    expect(data().limits).toEqual([
      { on: { position: 'kneeling' }, level: 'careful', note: 'fine on a mat' },
    ]);
    click('[data-k="position:kneeling"] [data-l="fine"]');
    expect(data().limits).toEqual([]);
  });

  test('a limit past its date asks whether it still applies', () => {
    setUp((d) => {
      d.limits = [{ on: { joint: 'wrist' }, level: 'careful', note: '', until: '2026-01-01' }];
    });
    click('.over [data-a="still"]');
    expect(data().limits![0]!.until).toBeUndefined();
    expect($('.over')).toBeNull();
  });

  test('suggests a shared position; No is remembered', () => {
    setUp((d) => {
      for (const id of ['nordic-curl', 'bird-dog']) d.exercises[id]!.feels = 'hurts';
    });
    expect($('#suggested')!.textContent).toContain('kneeling');
    click('#suggested [data-a="no"]');
    expect($('#suggested')).toBeNull();
    expect(data().settings.notLimits).toEqual(['kneeling']);
    click('[data-marked="hurts"] button');
    expect(data().exercises['bird-dog']!.feels).toBeUndefined();
  });
});
