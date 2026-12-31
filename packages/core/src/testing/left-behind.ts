// Test setup, preloaded by every part's bunfig.toml: a test that leaves something behind fails,
// instead of a test in some other file that happens to run after it. Runs after the test's own
// afterEach. The web app adds what's on the page: apps/web/test/left-behind.ts.

import { afterEach, beforeEach, expect, setSystemTime } from 'bun:test';

const { setInterval: startTicking, clearInterval: stopTicking } = globalThis;
const { serve } = Bun;
const ticking = new Set<unknown>();
const serving = new Set<{ url: URL; stop: () => unknown }>();

globalThis.setInterval = ((run: () => void, ms: number) => {
  const t = startTicking(run, ms);
  ticking.add(t);
  return t;
}) as unknown as typeof setInterval;
globalThis.clearInterval = (t) => {
  ticking.delete(t);
  stopTicking(t as Parameters<typeof stopTicking>[0]);
};
Bun.serve = ((options: Parameters<typeof serve>[0]) => {
  const server = serve(options);
  const stop = server.stop.bind(server);
  serving.add(server);
  server.stop = (now) => {
    serving.delete(server);
    return stop(now);
  };
  return server;
}) as typeof serve;

/** What tests may replace, as it is before any test has run. */
const own = (
  [
    [console, 'log'],
    [console, 'warn'],
    [console, 'error'],
    [globalThis, 'fetch'],
    [globalThis, 'setTimeout'],
    [Math, 'random'],
    [crypto, 'randomUUID'],
  ] as [Record<string, unknown>, string][]
).map(([on, name]) => ({ on, name, was: on[name] }));
const realTime = () => performance.timeOrigin + performance.now(); // setSystemTime doesn't change it

let settings = '';
let names = new Set<string>();

// What a file or a library sets up when it's imported isn't the test's to undo.
beforeEach(() => {
  ticking.clear();
  serving.clear();
  settings = JSON.stringify(process.env);
  names = new Set(Object.getOwnPropertyNames(globalThis));
});

afterEach(() => {
  const left = {
    'a changed clock': Math.abs(Date.now() - realTime()) > 60_000,
    'timers still running': ticking.size,
    'servers still running': [...serving].map((s) => s.url.href),
    replaced: own.filter((o) => o.on[o.name] !== o.was).map((o) => o.name),
    'changed environment variables': JSON.stringify(process.env) !== settings,
    'new globals': Object.getOwnPropertyNames(globalThis).filter((n) => !names.has(n)),
  };
  // So that one test fails, and not everything after it.
  setSystemTime();
  for (const o of own) if (o.on[o.name] !== o.was) o.on[o.name] = o.was;
  expect(left, 'The test has to clean up what it leaves behind').toEqual({
    'a changed clock': false,
    'timers still running': 0,
    'servers still running': [],
    replaced: [],
    'changed environment variables': false,
    'new globals': [],
  });
});
