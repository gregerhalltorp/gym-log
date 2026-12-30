// What the server remembers: how much each person has asked for, what it cost, and results for
// a while. In memory here, for tests and for running on your own computer; firestore-store.ts
// does the same in the cloud.

import type { Reply } from './api/schemas';

export interface Limits {
  perPerson: number;
  everybody: number;
}
/** Tokens, not money: prices change. Per model, since they cost differently. */
export interface Usage {
  model: string;
  input: number;
  output: number;
}

export interface Store {
  /**
   * Begin on a question. 'new': go ahead, it's counted. A reply: it was asked before, here's
   * how it went. 'too-many-today' or 'busy-today': over a limit, nothing is counted.
   * Has to be done in one step, so two at the same time can't both take the last one.
   */
  begin(
    user: string,
    id: string,
    limits: Limits,
    now: number,
  ): Promise<'new' | 'too-many-today' | 'busy-today' | Reply>;
  /** Keep how it went. A question that got no answer isn't counted against anyone. */
  finish(user: string, id: string, reply: Reply, now: number): Promise<void>;
  result(user: string, id: string, now: number): Promise<Reply | null>;
  addUsage(user: string, usage: Usage, now: number): Promise<void>;
  /** Someone deletes their account: their results and usage go. The counts expire by themselves. */
  forget(user: string): Promise<void>;
}

export const DAY = 86_400_000;
/** Results are kept this long, so the app can fetch one it missed. */
export const KEEP = 7 * DAY;
/** Longer than this and the server that was working on it is gone. */
export const GIVE_UP = 10 * 60_000;

/** Days are counted in UTC: simple, and the same for everybody. */
export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
export const monthOf = (now: number): string => dayOf(now).slice(0, 7);

/** A question as it's kept. `day`: the one it was counted on, in case it ends after midnight. */
export interface Kept {
  reply: Reply;
  at: number;
  day: string;
}

/** What to say about a kept question now. */
export function replyNow(kept: Kept | null | undefined, now: number): Reply | null {
  if (!kept || now - kept.at > KEEP) return null;
  return kept.reply.status === 'working' && now - kept.at > GIVE_UP
    ? { status: 'failed', reason: 'unavailable' }
    : kept.reply;
}
/** Never asked, or no answer last time: asking is a new try. */
export const isNew = (before: Reply | null): before is null => !before || noAnswer(before);
export const noAnswer = (r: Reply): boolean => r.status === 'failed' && r.reason === 'unavailable';

export class MemoryStore implements Store {
  private results = new Map<string, Kept>();
  private counts = new Map<string, number>();
  readonly usage = new Map<string, { input: number; output: number }>();

  private count = (key: string): number => this.counts.get(key) ?? 0;
  private add(user: string, day: string, n: 1 | -1): void {
    for (const key of [`${day} ${user}`, day])
      this.counts.set(key, Math.max(0, this.count(key) + n));
  }

  async result(user: string, id: string, now: number): Promise<Reply | null> {
    return replyNow(this.results.get(`${user} ${id}`), now);
  }

  async begin(
    user: string,
    id: string,
    limits: Limits,
    now: number,
  ): Promise<'new' | 'too-many-today' | 'busy-today' | Reply> {
    const before = replyNow(this.results.get(`${user} ${id}`), now);
    const day = dayOf(now);
    if (!isNew(before)) return before;
    if (this.count(`${day} ${user}`) >= limits.perPerson) return 'too-many-today';
    if (this.count(day) >= limits.everybody) return 'busy-today';
    this.add(user, day, 1);
    this.results.set(`${user} ${id}`, { reply: { status: 'working' }, at: now, day });
    return 'new';
  }

  async finish(user: string, id: string, reply: Reply, now: number): Promise<void> {
    const key = `${user} ${id}`;
    const day = this.results.get(key)?.day ?? dayOf(now);
    this.results.set(key, { reply, at: now, day });
    if (noAnswer(reply)) this.add(user, day, -1);
  }

  async addUsage(user: string, { model, input, output }: Usage, now: number): Promise<void> {
    const key = `${monthOf(now)} ${user} ${model}`;
    const was = this.usage.get(key) ?? { input: 0, output: 0 };
    this.usage.set(key, { input: was.input + input, output: was.output + output });
  }

  async forget(user: string): Promise<void> {
    for (const key of this.results.keys()) if (key.startsWith(`${user} `)) this.results.delete(key);
    for (const key of this.usage.keys()) if (key.split(' ')[1] === user) this.usage.delete(key);
  }
}
