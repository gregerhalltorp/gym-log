import { afterEach, expect, test } from 'bun:test';
import { render } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import { fakeApi } from '../../../../test/fake-api';
import { AccountPanel } from '../AccountPanel';
import type { Account, Invited } from '../account';

let dispose = () => {};
afterEach(() => {
  dispose();
  document.body.innerHTML = '';
});
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);

test('log in saves what’s being typed first; logged in shows who, and whether they’re invited', () => {
  const [email, setEmail] = createSignal<string | null>(null);
  const [invited, setInvited] = createSignal<Invited>('unknown');
  const did: string[] = [];
  const account: Account = {
    email,
    invited,
    busy: createSignal(false)[0],
    problem: createSignal('')[0],
    start: async () => {},
    token: async () => null,
    whenOutdated: () => {},
    api: fakeApi(() => [200, {}]),
    logIn: () => {
      did.push('login');
    },
    logOut: () => {
      did.push('logout');
    },
    checkInvited: async () => {},
  };
  const root = document.body.appendChild(document.createElement('div'));
  dispose = render(
    () => (
      <AccountPanel
        flush={() => did.push('flush')}
        accepted={Date.UTC(2026, 11, 28, 12)}
        onTakeBack={() => did.push('back')}
        account={account}
      />
    ),
    root,
  );
  flush();
  $('#alogin')!.click();
  expect(did).toEqual(['flush', 'login']);
  setEmail('me@example.com');
  flush();
  expect($('#awho')!.textContent).toBe('Logged in as me@example.com.');
  expect($('#ainvited')).toBeNull();
  setInvited('no');
  flush();
  expect($('#ainvited')!.textContent).toContain('isn’t invited');
  $('#alogout')!.click();
  expect(did).toEqual(['flush', 'login', 'logout']);
  expect($('#privacy')).toBeNull();
  $('#anotice')!.click();
  flush();
  expect($('#privacy')!.textContent).toContain('This can say something about your health.');
  expect($('#ayes')!.textContent).toContain('28 Dec');
  $('#aback')!.click();
  expect(did.at(-1)).toBe('back');
});
