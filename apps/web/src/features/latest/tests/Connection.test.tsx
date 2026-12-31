import { afterEach, beforeEach, expect, test } from 'bun:test';
import type { Status } from '@features/saving';
import { render } from '@solidjs/web';
import { newData } from '@trana/core/catalogue';
import { createSignal, flush } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { Connection } from '../Connection';

const on: Status = {
  is: 'on',
  busy: false,
  waiting: 0,
  refused: 0,
  at: 1,
  offline: false,
  failed: false,
};
let fake: FakeContext;
let did: string[];
let be: (s: Status, asking?: number) => void;
let dispose: () => void;
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
async function click(sel: string): Promise<void> {
  $(sel)!.click();
  flush();
  await Bun.sleep(1);
  flush();
}

beforeEach(() => {
  const [status, setStatus] = createSignal<Status>(on);
  const [asking, setAsking] = createSignal(0);
  be = (s, n = 0) => {
    setStatus(() => s);
    setAsking(n);
    flush();
  };
  did = [];
  fake = fakeContext(newData());
  const root = document.body.appendChild(document.createElement('div'));
  const stop = render(
    () => (
      <Connection
        ctx={fake.ctx}
        status={status}
        asking={asking}
        retry={async () => void did.push('retry')}
        logIn={() => did.push('login')}
      />
    ),
    root,
  );
  dispose = () => {
    stop();
    root.remove();
  };
  flush();
});
afterEach(() => dispose());

test('nothing when all is well, and a sign while asking', () => {
  expect([$('#conn'), $('#asking')]).toEqual([null, null]);
  be(on, 1);
  expect([!!$('#conn'), !!$('#asking')]).toEqual([false, true]);
});

test('no connection: says that nothing is lost and how much is waiting, and can try again', async () => {
  be({ ...on, offline: true, waiting: 3, refused: 1 }, 1);
  expect($('#asking')).toBeNull();
  await click('#conn');
  expect($('#connsay')!.textContent).toContain('Nothing is lost.');
  expect($('#connwait')!.textContent).toBe('2 changes are waiting to be sent.');
  await click('#conntry');
  expect(did).toEqual(['retry']);
  await click('#connok');
  expect($('#connsay')).toBeNull();
  await click('#conn');
  be(on); // the connection is back
  expect([$('#connsay'), $('#conn')]).toEqual([null, null]);
});

test('a login that has run out, and a notice that has changed', async () => {
  be({ is: 'off', was: 'me@example.com' });
  await click('#conn');
  expect($('#connsay')!.textContent).toContain('go on logging');
  await click('#connlogin');
  expect(did).toEqual(['login']);
  const none = { sessions: 0, programs: 0, exercises: 0, limits: 0 };
  be({ is: 'ask', mine: none, theirs: null, again: true });
  expect($('#connsay')!.textContent).toContain('has changed');
  await click('#connsay .btn.pri');
  expect(fake.went).toEqual([['app', undefined]]);
});
