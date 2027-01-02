import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { Account } from '@features/account';
import { render } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import { fakeApi } from '../../../../test/fake-api';
import { AccountPanel } from '../AccountPanel';
import type { Saving, Status } from '../saving';

let did: string[];
let unsent: number;
let deleted: boolean;
let setEmail: (e: string | null) => void;
let setStatus: (s: Status) => void;
let dispose = () => {};

const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const text = (sel: string) => $(sel)?.textContent?.replace(/\s+/g, ' ') ?? null;
async function click(sel: string): Promise<void> {
  $(sel)!.click();
  await new Promise((r) => setTimeout(r));
  flush();
}
function be(s: Status): void {
  setEmail('me@example.com');
  setStatus(s);
  flush();
}
const none = { sessions: 0, programs: 0, exercises: 0, limits: 0 };
const on: Status = {
  is: 'on',
  busy: false,
  waiting: 0,
  refused: 0,
  at: 1,
  offline: false,
  failed: false,
};

beforeEach(() => {
  did = [];
  unsent = 0;
  deleted = true;
  const [email, putEmail] = createSignal<string | null>(null);
  const [status, putStatus] = createSignal<Status>({ is: 'off' });
  setEmail = (e) => putEmail(() => e);
  setStatus = (s) => putStatus(() => s);
  const note = (what: string) => () => void did.push(what);
  const account: Account = {
    email,
    busy: createSignal(false)[0],
    problem: createSignal('')[0],
    start: async () => {},
    token: async () => null,
    whenOutdated: () => {},
    whenChanged: () => {},
    otherTab: () => {},
    api: fakeApi(() => [200, {}]),
    logIn: note('login'),
    logOut: note('logout'),
  };
  const saving: Saving = {
    run: async () => {},
    start: () => {},
    yes: async () => void did.push('yes'),
    send: async () => ({ is: 'sent', refused: [] }),
    unsent: async () => unsent,
    clear: note('clear'),
    deleteAccount: async () => {
      did.push('delete');
      return deleted;
    },
  };
  dispose = render(
    () => (
      <AccountPanel
        flush={note('flush')}
        account={account}
        saving={saving}
        status={status}
        restart={note('restart')}
      />
    ),
    document.body.appendChild(document.createElement('div')),
  );
  flush();
});
afterEach(() => {
  dispose();
  document.body.innerHTML = '';
});

describe('account panel', () => {
  test('logging in saves what’s being typed first', async () => {
    await click('#alogin');
    expect(did).toEqual(['flush', 'login']);
    expect($('#adelete')).toBeNull();
  });

  test('not invited: the log stays here, also when logging out', async () => {
    be({ is: 'uninvited' });
    expect(text('#awho')).toBe('me@example.com');
    expect(text('#asaved')).toContain('isn’t invited');
    await click('#aout');
    await click('#alogout');
    expect(did).toEqual(['logout']);
  });

  test('the first time: the notice is read before the yes', async () => {
    be({ is: 'ask', mine: { ...none, sessions: 9, programs: 3 }, theirs: null });
    expect(text('#amine')).toContain('9 sessions and 3 programs on this phone');
    expect(text('#privacy')).toContain('can say something about your health');
    expect($('#anotice')).toBeNull();
    await click('#ayes');
    expect(did).toEqual(['yes']);
  });

  test('two logs: says what each has', () => {
    be({ is: 'ask', mine: { ...none, sessions: 1 }, theirs: { ...none, sessions: 9 } });
    expect(text('#amine')).toBe('Your account has 9 sessions. This phone has 1 session.');
  });

  test('someone else’s log can be taken off the phone', async () => {
    be({ is: 'other', email: 'you@example.com' });
    expect(text('#asaved')).toContain('you@example.com');
    await click('#aclear');
    expect(did).toEqual(['clear', 'restart']);
  });

  test('logging out when everything is sent takes the log away', async () => {
    be(on);
    expect(text('#asaved')).toBe('Saved with your account.');
    await click('#aout');
    expect(text('#account .under')).toContain('comes back when you log in');
    await click('#alogout');
    expect(did).toEqual(['flush', 'clear', 'logout', 'restart']);
  });

  test('logging out with something unsent asks first', async () => {
    unsent = 2;
    be({ ...on, waiting: 2, offline: true });
    await click('#aout');
    await click('#alogout');
    expect(text('#asure')).toContain('2 changes haven’t been sent, and will be lost');
    await click('#asureno');
    expect(did).toEqual(['flush']);
    await click('#aout');
    await click('#alogout');
    await click('#asureyes');
    expect(did).toEqual(['flush', 'flush', 'clear', 'logout', 'restart']);
  });

  test('deleting asks first, and logs out only if it worked', async () => {
    be(on);
    await click('#adelete');
    expect(text('#account .under')).toContain('The log on this phone stays here');
    expect(did).toEqual([]);
    deleted = false;
    await click('#adeleteyes');
    expect(did).toEqual(['delete']);
    expect(text('#astat')).toContain('Not everything could be deleted');
    deleted = true;
    await click('#adelete');
    await click('#adeleteyes');
    expect(did).toEqual(['delete', 'delete', 'logout']);
    expect(text('#astat')).toBe('');
  });

  test('says when something can’t be saved with the account', () => {
    be({ ...on, waiting: 1, refused: 1 });
    expect(text('#arefused')).toContain('One thing can’t be saved');
  });
});
