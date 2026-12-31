// Saves the data with the account, and fetches what other phones have saved. What to send is
// worked out by comparing the data with what the server is known to have, so nothing is lost
// if the app is closed or the connection breaks: it's still different next time.
//
// No screens here, and nothing from the browser except through `Deps`. The rules on the
// server's side are in apps/server/src/records/rules.ts; test/saving.test.ts tries the two
// together. How it's meant to work: docs/account.md.

import type { Api } from '@features/account';
import type { Saved, StoredRecord } from '@trana/api';
import { newData } from '@trana/core/catalogue';
import { PRIVACY, PRIVACY_KEEPING } from '@trana/core/programs';
import type { Data } from '@trana/core/types';
import {
  type Counts,
  count,
  hashOf,
  isNothing,
  type Known,
  keyOf,
  putIn,
  recordsOf,
  type Waiting,
  waiting,
} from './records';

const KEY = 'trana.saved';
/** The data as it was before the first time, until everything has been read back. */
const COPY_KEY = 'trana.before-account';
/** Most to send at a time. The server takes 100 changes and 300 kB. */
const BATCH = 50;
const BATCH_TEXT = 150_000;

export interface Deps {
  api: Api;
  /** Who's logged in; null if nobody is. */
  email: () => string | null;
  data: () => Data;
  /**
   * Take in what another tab has saved. Without it, something that tab has just fetched would
   * look deleted here, and be deleted from the account.
   */
  catchUp: () => void;
  /** Change the data and save it on the device; false if that didn't work. */
  change: (change: (d: Data) => void) => boolean;
  replace: (next: Data) => void;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  random: () => string;
  now: () => number;
  /** Run one at a time, also when the app is open in several tabs. */
  alone: <T>(work: () => Promise<T>) => Promise<T>;
  show: (s: Status) => void;
  log: (what: string, e: unknown) => void;
  /** The server doesn't know this login any more: the account was deleted on another phone. */
  onLoginOver: () => void;
  /** Something was changed on another phone too, and that's what's used now. */
  onReplaced: (names: string[]) => void;
}

export type Status =
  /** Nobody is logged in, or it isn't known yet. */
  | {
      is: 'off';
      offline?: boolean;
      /** The login has run out: whose log this is. The app goes on with what's on the phone. */
      was?: string;
    }
  | { is: 'uninvited' }
  /** Before the first time. `theirs`: what the account has already. */
  | {
      is: 'ask';
      mine: Counts;
      theirs: Counts | null;
      /** They have said yes before, but the notice has changed. */
      again?: true;
    }
  /** The log on this phone was saved with another account. */
  | { is: 'other'; email: string }
  | {
      is: 'on';
      busy: boolean;
      /** Changes that haven't been sent. */
      waiting: number;
      /** Of those, what the server doesn't accept. */
      refused: number;
      /** When it last went well; 0 if never. */
      at: number;
      offline: boolean;
      /** It went wrong, and not because of the connection. */
      failed: boolean;
    };

/** Does the server have everything that's on this phone? */
export type Sent =
  /** Yes, apart from what it doesn't accept: "program legs". */
  | { is: 'sent'; refused: string[] }
  /** Not now: try again. */
  | { is: 'not-now' }
  /** Not until they've done something: logged in, or chosen what to do with two logs. */
  | { is: 'login' | 'uninvited' | 'choose' | 'failed' };

/** What's remembered about what's on the server. */
interface Kept {
  email: string;
  /** The same as in the data's settings. If they differ, one of them has been lost. */
  mark: string;
  since: number;
  known: Record<string, Known>;
  /** Fingerprints of what the server didn't accept, so it isn't sent for ever. */
  refused: Record<string, string>;
  at: number;
}

/** Why it stopped. 'offline' is tried again. */
class Stop extends Error {
  constructor(readonly why: 'offline' | 'uninvited' | 'login' | 'form' | 'other') {
    super(why);
  }
}

export function createSaving(deps: Deps) {
  let last: Status = { is: 'off' };
  const d: Deps = {
    ...deps,
    show: (s) => {
      last = s;
      deps.show(s);
    },
  };
  let kept: Kept | null = null;
  /** What the account had when we looked, before the first time. */
  let ask: Extract<Status, { is: 'ask' }> | null = null;
  let askedFor = '';
  let running: Promise<void> | null = null;
  let again = false;
  let offline = false;
  let failed = false;
  /** The log has been taken off this phone: nothing that's on its way may put it back. */
  let gone = false;

  /* ---------- What's remembered ---------- */

  const write = (key: string, value: unknown): boolean => {
    try {
      if (value === null) d.storage.removeItem(key);
      else d.storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const read = (): Kept | null => {
    try {
      return JSON.parse(d.storage.getItem(KEY) ?? 'null') as Kept | null;
    } catch {
      return null;
    }
  };
  const remember = () => write(KEY, kept);
  /** Only if it belongs to the data that's here: lost data must never look like deleted data. */
  function load(): void {
    const k = read();
    kept = k && k.mark === d.data().settings.mark ? k : null;
  }
  const left = (): Waiting[] => (kept ? waiting(d.data(), kept.known) : []);
  const refused = (all: Waiting[]) => all.filter((w) => kept?.refused[w.key] === w.h);

  function show(busy = false): void {
    if (!d.email()) d.show({ is: 'off', offline: false, ...(kept ? { was: kept.email } : {}) });
    else if (kept && kept.email !== d.email()) d.show({ is: 'other', email: kept.email });
    else if (kept && !saidYes()) d.show({ is: 'ask', mine: myCounts(), theirs: null, again: true });
    else if (kept) {
      const all = left();
      d.show({
        is: 'on',
        busy,
        waiting: all.length,
        refused: refused(all).length,
        at: kept.at,
        offline,
        failed,
      });
    } else d.show(ask ?? { is: 'off', offline });
  }

  /* ---------- Talking to the server ---------- */

  function problem(error: { error: string } | undefined): never {
    const e = error?.error;
    throw new Stop(
      e === 'not-invited'
        ? 'uninvited'
        : e === 'login'
          ? 'login'
          : e === 'bad-request'
            ? 'form'
            : e === 'broken' || e === 'busy-today' || !e
              ? 'offline'
              : 'other',
    );
  }
  /** No answer at all is 'offline'. */
  async function answer<T>(asked: Promise<{ data?: T; error?: { error: string } }>): Promise<T> {
    let r: { data?: T; error?: { error: string } };
    try {
      r = await asked;
    } catch (e) {
      d.log('no answer from the server', e); // no connection, or a mistake of ours
      throw new Stop('offline');
    }
    if (gone) throw new Stop('other');
    return r.data ?? problem(r.error);
  }

  const page = (since: number) =>
    answer(d.api.GET('/v1/records', { params: { query: { since } } }));
  async function everything(): Promise<StoredRecord[]> {
    const all: StoredRecord[] = [];
    for (let since = 0, more = true; more; ) {
      const p = await page(since);
      all.push(...p.records);
      since = p.version;
      more = p.more;
    }
    return all;
  }

  /** Fetch what's new. What has been changed here too is left for `send`, which finds out. */
  async function fetchNew(k: Kept): Promise<void> {
    for (let more = true; more; ) {
      const p = await page(k.since);
      if (p.fresh) k.known = {};
      const here = recordsOf(d.data());
      const news: StoredRecord[] = [];
      for (const r of p.records) {
        const key = keyOf(r);
        const was = k.known[key];
        if (was && r.version <= was.v) continue; // our own
        const h = hashOf(r.data);
        const local = here.get(key);
        const mine = local
          ? hashOf(local.data)
          : r.kind === 'exercise' && d.data().exercises[r.id]
            ? hashOf(d.data().exercises[r.id])
            : '';
        // The same person's yes on another phone counts here too. Without it nothing can be sent.
        const newerYes =
          r.kind === 'settings' &&
          (r.data.privacy?.version ?? 0) > (d.data().settings.privacy?.version ?? 0);
        const untouched = newerYes || (was ? mine === was.h : !local);
        if (!untouched && mine !== h) continue;
        if (mine !== h) news.push(r);
        k.known[key] = { v: r.version, h };
      }
      if (news.length && !d.change((x) => putIn(x, news))) throw new Stop('other');
      k.since = p.version;
      more = p.more;
      remember();
    }
  }

  function batchOf(all: Waiting[]): Waiting[] {
    let size = 0;
    const batch = all.slice(0, BATCH).filter((w, i) => {
      size += JSON.stringify(w.change).length;
      return i === 0 || size < BATCH_TEXT;
    });
    return batch;
  }

  /** Send a few. If the server doesn't take them as they are, find out which one it is. */
  async function sendBatch(k: Kept, batch: Waiting[]): Promise<string[]> {
    const before = new Map(batch.map((w) => [w.key, k.known[w.key]?.sent]));
    for (const w of batch) k.known[w.key] = { ...(k.known[w.key] ?? { v: 0, h: '-' }), sent: w.h };
    remember();
    const body = {
      privacy: d.data().settings.privacy?.version ?? 0,
      changes: batch.map((w) => w.change),
    };
    let results: Saved['results'];
    try {
      ({ results } = await answer(d.api.POST('/v1/records', { body })));
    } catch (e) {
      if (!(e instanceof Stop && e.why === 'form')) throw e;
      const [first] = batch;
      if (batch.length === 1 && first) {
        k.refused[first.key] = first.h;
        remember();
        return [];
      }
      const half = Math.ceil(batch.length / 2);
      return [
        ...(await sendBatch(k, batch.slice(0, half))),
        ...(await sendBatch(k, batch.slice(half))),
      ];
    }
    const newer: StoredRecord[] = [];
    batch.forEach((w, i) => {
      const r = results[i];
      if (!r) return;
      delete k.refused[w.key];
      if (r.saved || !r.newer) k.known[w.key] = { v: r.version, h: w.h };
      else {
        const h = hashOf(r.newer.data);
        k.known[w.key] = { v: r.version, h };
        // What's newer may be what we sent last time, when the reply got lost. Then what's
        // here is newer still, and is sent again from there.
        if (h !== before.get(w.key)) newer.push(r.newer);
      }
    });
    if (newer.length && !d.change((x) => putIn(x, newer))) throw new Stop('other');
    remember();
    return newer.filter((r) => r.kind !== 'settings').map(nameOf);
  }

  async function send(k: Kept): Promise<void> {
    const names: string[] = [];
    // Each round sends something else, unless someone keeps changing things: then go on later.
    for (let round = 0; round < 200; round++) {
      const all = left();
      const no = new Set(refused(all).map((w) => w.key));
      const batch = batchOf(all.filter((w) => !no.has(w.key)));
      if (!batch.length) break;
      names.push(...(await sendBatch(k, batch)));
    }
    if (names.length) d.onReplaced(names);
  }

  /* ---------- One round ---------- */

  async function round(): Promise<void> {
    d.catchUp();
    load();
    if (!d.email() || (kept && kept.email !== d.email())) return;
    if (!kept) return look();
    const k = kept;
    const first = k.since === 0;
    if (!saidYes()) k.since = 0; // perhaps they have on another phone: read from the start
    if (!k.since) await fetchNew(k);
    if (!saidYes()) return; // the notice has changed: ask again
    await send(k);
    await fetchNew(k);
    await send(k); // what had been changed in both places
    if (first) await readBack(k);
    k.at = d.now();
    remember();
  }

  /** The first time: is everything really there? Only then is the copy from before thrown away. */
  async function readBack(k: Kept): Promise<void> {
    const there = new Map((await everything()).map((r) => [keyOf(r), r.version]));
    const missing = Object.entries(k.known).some(([key, x]) => (there.get(key) ?? 0) < x.v);
    if (missing) throw new Stop('other');
    write(COPY_KEY, null);
  }

  /** Logged in, but this phone's log isn't saved with the account yet: what does it have? */
  async function look(): Promise<void> {
    const email = d.email() ?? '';
    if (ask && askedFor === email) {
      if (ask.theirs || !saidYes()) return; // it's up to them now
    }
    const records = await everything();
    askedFor = email;
    const theirs = count(records.filter((r) => r.data || r.kind === 'exercise'));
    if (isNothing(theirs)) {
      ask = { is: 'ask', mine: myCounts(), theirs: null };
      if (saidYes()) join();
    } else {
      ask = { is: 'ask', mine: myCounts(), theirs };
      if (isNothing(ask.mine)) join(); // a new phone: just get what's there
    }
    if (kept) await round();
  }
  const myCounts = () => count(recordsOf(d.data()).values());
  const saidYes = () => (d.data().settings.privacy?.version ?? 0) >= PRIVACY_KEEPING;

  function join(): void {
    const mark = d.random();
    write(COPY_KEY, d.data());
    if (!d.change((x) => Object.assign(x.settings, { mark }))) throw new Stop('other');
    const email = d.email() ?? '';
    kept = { email, mark, since: 0, known: {}, refused: {}, at: 0 };
    ask = null;
    remember();
  }

  /** Send and fetch now. If it's already going on, once more after that. */
  function run(): Promise<void> {
    if (running) {
      again = true;
      return running;
    }
    if (kept) show(true);
    running = d
      .alone(async () => {
        do {
          again = false;
          await round();
        } while (again);
        offline = false;
        failed = false;
      })
      .then(
        () => show(),
        (e: unknown) => {
          if (!(e instanceof Stop)) d.log('stopped', e);
          const why = e instanceof Stop ? e.why : 'other';
          offline = why === 'offline';
          failed = !offline && !gone;
          if (why === 'other' && !gone && e instanceof Stop) d.log('it was refused', e);
          if (why === 'login') d.onLoginOver();
          if (why === 'uninvited') d.show({ is: 'uninvited' });
          else show();
        },
      )
      .finally(() => {
        running = null;
      });
    return running;
  }

  return {
    run,
    /** When the app starts: what's known without asking. */
    start(): void {
      load();
      show();
    },
    /** Yes to the notice and to saving, or to putting two logs together. */
    async yes(): Promise<void> {
      if (!saidYes())
        d.change((x) => {
          x.settings.privacy = { version: PRIVACY, at: d.now() };
        });
      load();
      if (!kept) join();
      await run();
    },
    /** Send everything, before the server is asked for something that builds on it. */
    async send(): Promise<Sent> {
      if (!d.email()) return { is: 'login' };
      await run();
      if (last.is === 'on') {
        if (last.offline) return { is: 'not-now' };
        if (last.failed) return { is: 'failed' };
        const all = left();
        const no = refused(all).map((w) => w.key);
        return no.length === all.length ? { is: 'sent', refused: no } : { is: 'not-now' };
      }
      if (last.is === 'uninvited') return { is: 'uninvited' };
      if (last.is === 'off') return { is: d.email() ? 'not-now' : 'login' };
      return { is: 'choose' };
    },
    /** Is there something that would be lost? Tries to send it first. */
    async unsent(): Promise<number> {
      load();
      if (!kept) return 0;
      await run();
      return left().length;
    },
    /**
     * Take the log away from this phone. Only after `unsent`, or if they say so. The app has
     * to start over after this.
     */
    clear(): void {
      gone = true;
      d.replace(newData());
      for (const key of [KEY, COPY_KEY, 'trana.suggest', 'trana.change', 'trana.seen'])
        write(key, null);
      kept = null;
      ask = null;
    },
    /** Delete the account and everything saved with it. The log on this phone stays. */
    async deleteAccount(): Promise<boolean> {
      await running;
      try {
        await answer(d.api.DELETE('/v1/me'));
      } catch {
        return false;
      }
      for (const key of [KEY, COPY_KEY, 'trana.seen']) write(key, null);
      d.change((x) => {
        delete x.settings.mark;
        delete x.settings.privacy;
      });
      kept = null;
      ask = null;
      return true;
    },
  };
}
export type Saving = ReturnType<typeof createSaving>;

function nameOf(r: StoredRecord): string {
  if (r.kind === 'program' || r.kind === 'exercise') return r.data?.name ?? r.id;
  if (r.kind === 'session') return r.data ? `${r.data.programName} ${r.data.date}` : 'a workout';
  return 'a limit';
}
