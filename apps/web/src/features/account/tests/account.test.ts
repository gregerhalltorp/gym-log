import { describe, expect, test } from 'bun:test';
import { flush } from 'solid-js';
import { type Browser, createAccount } from '../account';
import { loginPage, readAnswer, returnAddress } from '../google';

const token = (nonce: string) => `h.${btoa(JSON.stringify({ nonce }))}.s`;

/** A browser with Google, Firebase and our server behind it. */
function pretend(stored: Record<string, string> = {}) {
  const box = {
    stored,
    hash: '#/app',
    went: '',
    now: 1_000_000,
    calls: [] as string[],
    offline: false,
    over: false,
    invited: true,
    outdated: false,
    n: 0,
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  const browser: Browser = {
    storage: {
      getItem: (k) => box.stored[k] ?? null,
      setItem: (k, v) => {
        box.stored[k] = v;
      },
      removeItem: (k) => {
        delete box.stored[k];
      },
    },
    address: () => ({ origin: 'https://app.example', pathname: '/gym-log/', hash: box.hash }),
    go: (url) => {
      box.went = url;
    },
    setHash: (h) => {
      box.hash = h;
    },
    random: () => `r${++box.n}`,
    now: () => box.now,
    async fetch(to) {
      const url = typeof to === 'string' ? to : to.url;
      box.calls.push(url.replace(/\?.*/, ''));
      if (box.offline) throw new TypeError('offline');
      if (url.includes('signInWithIdp'))
        return json({
          idToken: 'pass1',
          refreshToken: 'keep1',
          expiresIn: '3600',
          email: 'me@example.com',
        });
      if (url.includes('securetoken'))
        return box.over
          ? json({ error: { message: 'TOKEN_EXPIRED' } }, 400)
          : json({ id_token: 'pass2', refresh_token: 'keep2', expires_in: '3600' });
      expect((to as Request).headers.get('authorization')).toStartWith('Bearer pass');
      expect((to as Request).headers.get('trana-app')).toBe('web/dev api/1');
      if (box.outdated) return json({ error: 'update-needed' }, 410);
      return box.invited ? json({ email: 'me@example.com' }) : json({ error: 'not-invited' }, 403);
    },
  };
  return {
    box,
    browser,
    open: async () => {
      const a = createAccount(browser);
      await a.start();
      flush();
      return a;
    },
  };
}
/** Log in all the way: to Google, and back to a freshly opened page. */
async function loggedIn() {
  const p = pretend();
  (await p.open()).logIn();
  const asked = new URL(p.box.went).searchParams;
  p.box.hash = `#state=${asked.get('state')}&id_token=${token(asked.get('nonce')!)}&authuser=0`;
  return { ...p, account: await p.open() };
}

describe('Google’s page', () => {
  test('gets our address without file name or #, exactly as registered', () => {
    expect(returnAddress('https://gregerhalltorp.github.io', '/gym-log/index.html')).toBe(
      'https://gregerhalltorp.github.io/gym-log/',
    );
    expect(returnAddress('http://localhost:5173', '/')).toBe('http://localhost:5173/');
    const q = new URL(loginPage('client', 'https://app.example/', { state: 's', nonce: 'n' }))
      .searchParams;
    expect(Object.fromEntries(q)).toEqual({
      client_id: 'client',
      redirect_uri: 'https://app.example/',
      response_type: 'id_token',
      scope: 'openid email',
      state: 's',
      nonce: 'n',
      prompt: 'select_account',
    });
  });
  test('its answer is told apart from our own addresses', () => {
    for (const ours of ['', '#/', '#/app', '#/train/a/2026-12-28?state=1&id_token=2', '#state=1'])
      expect(readAnswer(ours)).toBeNull();
    expect(readAnswer('#state=s&error=access_denied')).toEqual({
      state: 's',
      error: 'access_denied',
    });
  });
});

describe('logging in', () => {
  test('there and back: logged in, on the App page, with nothing left in the address', async () => {
    const { account, box } = await loggedIn();
    expect(account.email()).toBe('me@example.com');
    expect(box.hash).toBe('#/app');
    expect(Object.keys(box.stored)).toEqual(['trana.login']);
    expect(await account.token()).toBe('pass1');
    await Bun.sleep(1);
    flush();
    expect(account.invited()).toBe('yes');
  });
  test('an answer we didn’t ask for, or to another question, is refused', async () => {
    for (const prepare of [
      (b: { hash: string }) => {
        b.hash = `#state=r1&id_token=${token('r2')}`;
      },
      (b: { hash: string; stored: Record<string, string> }) => {
        b.stored['trana.login-question'] = '{"state":"r1","nonce":"r2"}';
        b.hash = `#state=other&id_token=${token('r2')}`;
      },
      (b: { hash: string; stored: Record<string, string> }) => {
        b.stored['trana.login-question'] = '{"state":"r1","nonce":"r2"}';
        b.hash = `#state=r1&id_token=${token('other')}`;
      },
    ]) {
      const p = pretend();
      prepare(p.box);
      const a = await p.open();
      expect([a.email(), a.problem(), p.box.calls.length]).toEqual([
        null,
        'That login didn’t start here. Try again.',
        0,
      ]);
    }
  });
  test('changing your mind at Google isn’t an error; being offline is', async () => {
    const p = pretend({ 'trana.login-question': '{"state":"r1","nonce":"r2"}' });
    p.box.hash = '#state=r1&error=access_denied';
    expect((await p.open()).problem()).toBe('');
    p.box.stored['trana.login-question'] = '{"state":"r1","nonce":"r2"}';
    p.box.hash = `#state=r1&id_token=${token('r2')}`;
    p.box.offline = true;
    const a = await p.open();
    expect([a.email(), a.busy(), a.problem()]).toEqual([
      null,
      false,
      'Couldn’t reach the login service. Check your connection and try again.',
    ]);
  });
});

describe('staying logged in', () => {
  test('after a restart, with a new pass when it’s needed, and only one request for it', async () => {
    const { open, box } = await loggedIn();
    const a = await open();
    expect(a.email()).toBe('me@example.com');
    box.calls.length = 0;
    expect(await Promise.all([a.token(), a.token()])).toEqual(['pass2', 'pass2']);
    expect(box.calls.length).toBe(1);
    box.now += 3_550_000;
    await a.token();
    expect(box.calls.length).toBe(2);
    expect(box.stored['trana.login']).toContain('keep2');
  });
  test('offline keeps the login; a login that’s over doesn’t', async () => {
    const { open, box } = await loggedIn();
    const a = await open();
    box.offline = true;
    expect(a.token()).rejects.toThrow('offline');
    await a.checkInvited();
    flush();
    expect([a.email(), a.invited()]).toEqual(['me@example.com', 'unknown']);
    box.offline = false;
    box.over = true;
    expect(await a.token()).toBeNull();
    flush();
    expect([a.email(), a.problem(), Object.keys(box.stored)]).toEqual([
      null,
      'You’ve been logged out. Log in again.',
      [],
    ]);
  });
  test('a server that says the app is too old is passed on, and nobody is logged out', async () => {
    const { account: a, box } = await loggedIn();
    let told = 0;
    a.whenOutdated(() => {
      told++;
    });
    await a.checkInvited();
    expect(told).toBe(0);
    box.outdated = true;
    await a.checkInvited();
    flush();
    expect([told, a.email(), a.invited()]).toEqual([1, 'me@example.com', 'unknown']);
  });
  test('logging out forgets it; the server says who’s invited', async () => {
    const { account: a, box } = await loggedIn();
    await a.checkInvited();
    flush();
    expect(a.invited()).toBe('yes');
    box.invited = false;
    await a.checkInvited();
    flush();
    expect(a.invited()).toBe('no');
    a.logOut();
    flush();
    expect([a.email(), a.invited(), await a.token(), Object.keys(box.stored)]).toEqual([
      null,
      'unknown',
      null,
      [],
    ]);
  });
});
