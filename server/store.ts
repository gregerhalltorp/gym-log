// What the server remembers: how much each person has asked for, what it cost, and results for
// a while. In memory here, for tests and for running on your own computer; Firestore gets the
// same interface (docs/cloud.md).

import type { Reply } from '@features/generate';

export interface Limits { perPerson: number; everybody: number }
/** Tokens, not money: prices change. Per model, since they cost differently. */
export interface Usage { model: string; input: number; output: number }

export interface Store {
  /**
   * Begin on a question. 'new': go ahead, it's counted. A reply: it was asked before, here's
   * how it went. 'too-many-today' or 'busy-today': over a limit, nothing is counted.
   * Has to be done in one step, so two at the same time can't both take the last one.
   */
  begin(user: string, id: string, limits: Limits, now: number): Promise<'new' | 'too-many-today' | 'busy-today' | Reply>;
  /** Keep how it went. A question that got no answer isn't counted against anyone. */
  finish(user: string, id: string, reply: Reply, now: number): Promise<void>;
  result(user: string, id: string, now: number): Promise<Reply | null>;
  addUsage(user: string, usage: Usage, now: number): Promise<void>;
}

export const DAY = 86_400_000;
/** Results are kept this long, so the app can fetch one it missed. */
export const KEEP = 7 * DAY;
/** Longer than this and the server that was working on it is gone. */
export const GIVE_UP = 10 * 60_000;

/** Days are counted in UTC: simple, and the same for everybody. */
export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
export const monthOf = (now: number): string => dayOf(now).slice(0, 7);

export class MemoryStore implements Store {
  private results = new Map<string, { reply: Reply; at: number }>();
  private counts = new Map<string, number>();
  readonly usage = new Map<string, { input: number; output: number }>();

  private count = (key: string): number => this.counts.get(key) ?? 0;
  private add(user: string, now: number, n: 1 | -1): void {
    for (const key of [`${dayOf(now)} ${user}`, dayOf(now)]) this.counts.set(key, Math.max(0, this.count(key) + n));
  }

  async result(user: string, id: string, now: number): Promise<Reply | null> {
    const r = this.results.get(`${user} ${id}`);
    if (!r || now - r.at > KEEP) return null;
    return r.reply.status === 'working' && now - r.at > GIVE_UP ? { status: 'failed', reason: 'unavailable' } : r.reply;
  }

  async begin(user: string, id: string, limits: Limits, now: number): Promise<'new' | 'too-many-today' | 'busy-today' | Reply> {
    const before = await this.result(user, id, now);
    // No answer last time: asking again is a new try.
    if (before && !(before.status === 'failed' && before.reason === 'unavailable')) return before;
    if (this.count(`${dayOf(now)} ${user}`) >= limits.perPerson) return 'too-many-today';
    if (this.count(dayOf(now)) >= limits.everybody) return 'busy-today';
    this.add(user, now, 1);
    this.results.set(`${user} ${id}`, { reply: { status: 'working' }, at: now });
    return 'new';
  }

  async finish(user: string, id: string, reply: Reply, now: number): Promise<void> {
    this.results.set(`${user} ${id}`, { reply, at: now });
    if (reply.status === 'failed' && reply.reason === 'unavailable') this.add(user, now, -1);
  }

  async addUsage(user: string, { model, input, output }: Usage, now: number): Promise<void> {
    const key = `${monthOf(now)} ${user} ${model}`, was = this.usage.get(key) ?? { input: 0, output: 0 };
    this.usage.set(key, { input: was.input + input, output: was.output + output });
  }
}
