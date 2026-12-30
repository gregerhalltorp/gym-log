// Test setup (preloaded by bunfig.toml): fails a test that leaves something on the page or in the
// browser. The rest, such as the clock, is in packages/core/src/testing/left-behind.ts.

import { afterEach, beforeEach, expect } from 'bun:test';

const page = location.href;
const { scrollTo } = window;
const listening: { to: string; type: string; listener: unknown }[] = [];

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

// What a library listens for when it's imported isn't the test's to stop.
beforeEach(() => {
  listening.length = 0;
});

afterEach(() => {
  const left = {
    'on the page': document.body.innerHTML.slice(0, 80) + document.body.className,
    'in storage': [...Object.keys(localStorage), ...Object.keys(sessionStorage)],
    'the address': location.href === page ? '' : location.href,
    listeners: listening.map((l) => `${l.to}: ${l.type}`),
    'a replaced scrollTo': window.scrollTo !== scrollTo,
  };
  // So that one test fails, and not everything after it.
  document.body.innerHTML = '';
  document.body.className = '';
  localStorage.clear();
  sessionStorage.clear();
  expect(left, 'The test has to clean up what it leaves behind').toEqual({
    'on the page': '',
    'in storage': [],
    'the address': '',
    listeners: [],
    'a replaced scrollTo': false,
  });
});
