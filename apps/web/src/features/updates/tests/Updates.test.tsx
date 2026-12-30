import { expect, test } from 'bun:test';
import { exampleData } from '@trana/core/testing';
import { flush } from 'solid-js';
import { fakeContext } from '../../../../test/fake-context';
import { mount } from '../Updates';

test('when the server says the app is too old, it offers to restart', async () => {
  const fake = fakeContext(exampleData());
  let outdated = (): unknown => undefined;
  mount(fake.ctx, (tell) => {
    outdated = tell;
  });
  expect(fake.toasts).toEqual([]);
  await outdated();
  flush();
  expect(fake.toasts.length).toBe(1);
});
