// Test setup (preloaded by bunfig.toml): a test that leaves something behind fails, instead of
// a test in some other file that happens to run after it. Runs after the test's own afterEach.

import { afterEach, beforeEach, expect } from 'bun:test';

const page = location.href;
const own = { error: console.error, warn: console.warn, scrollTo: window.scrollTo };
const listening: { to: string; type: string; listener: unknown }[] = [];
const ticking = new Set<unknown>();

type On = (type: string, listener: unknown, options?: unknown) => void;
for (const [to, it] of Object.entries({ window, document })) {
  const target = it as unknown as { addEventListener: On; removeEventListener: On };
  const { addEventListener: add, removeEventListener: remove } = target;
  target.addEventListener = (type, listener, options) => {
    listening.push({ to, type, listener });
    add.call(it, type, listener, options);
  };
  target.removeEventListener = (type, listener, options) => {
    const i = listening.findIndex((l) => l.to === to && l.type === type && l.listener === listener);
    if (i >= 0) listening.splice(i, 1);
    remove.call(it, type, listener, options);
  };
}
const { setInterval: startTicking, clearInterval: stopTicking } = globalThis;
globalThis.setInterval = ((run: () => void, ms: number) => {
  const t = startTicking(run, ms);
  ticking.add(t);
  return t;
}) as unknown as typeof setInterval;
globalThis.clearInterval = (t) => {
  ticking.delete(t);
  stopTicking(t as Parameters<typeof stopTicking>[0]);
};

// What a library starts when it's imported isn't the test's to stop.
beforeEach(() => {
  ticking.clear();
  listening.length = 0;
});

afterEach(() => {
  const left = {
    'on the page': document.body.innerHTML.slice(0, 80) + document.body.className,
    'in storage': [...Object.keys(localStorage), ...Object.keys(sessionStorage)],
    'the address': location.href === page ? '' : location.href,
    listeners: listening.map((l) => `${l.to}: ${l.type}`),
    'timers still running': ticking.size,
    'a changed clock': Math.abs(Date.now() - performance.timeOrigin - performance.now()) > 60_000,
    'something replaced':
      console.error !== own.error || console.warn !== own.warn || window.scrollTo !== own.scrollTo,
  };
  // Not left for the next test either way: one failure, not a whole row of them.
  document.body.innerHTML = '';
  document.body.className = '';
  localStorage.clear();
  sessionStorage.clear();
  expect(left, 'The test has to clean up what it leaves behind').toEqual({
    'on the page': '',
    'in storage': [],
    'the address': '',
    listeners: [],
    'timers still running': 0,
    'a changed clock': false,
    'something replaced': false,
  });
});
