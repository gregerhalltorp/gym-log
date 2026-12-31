// The rules for what's kept with an account; see docs/account.md. The two stores, memory.ts
// and firestore.ts, only carry them out.
//
// An account has a version, which goes up by one for every record that's saved. The record
// gets that number. So "what's new since 512?" is every record with a higher one, and a phone
// that changed version 7 of something while it's now at 9 has missed a change.

import type { RecordChange, Records, Saved, StoredRecord } from '../api/schemas';
import { DAY } from '../store';

export type Kind = StoredRecord['kind'];

export interface RecordStore {
  /** Has to be done in one step for all of them, so nothing gets in between. */
  save(user: string, changes: RecordChange[], now: number): Promise<Saved | null>;
  /** In the order they were saved, at most `most` of them. */
  since(user: string, version: number, most: number): Promise<Records | null>;
  /** The account's version; 0 if nothing has been saved. */
  version(user: string): Promise<number | null>;
  /** Everything there is of these kinds, also what's marked as deleted. */
  read(user: string, kinds: readonly Kind[]): Promise<StoredRecord[] | null>;
  /**
   * Delete everything. After it, the others give null for this user: a login works for up
   * to an hour more, and another phone mustn't put everything back.
   */
  remove(user: string, now: number): Promise<void>;
}

/** The one that wasn't kept, when a workout was changed in two places. */
export interface Replaced {
  record: RecordChange | StoredRecord;
  expires: Date;
}
export const KEEP_REPLACED = 30 * DAY;
/** How long it's remembered that an account was deleted. */
export const KEEP_REMOVED = 2 * DAY;

export const keyOf = (r: { kind: string; id: string }): string => `${r.kind}_${r.id}`;

type Decision =
  /** Save it. `lost`: what it replaces and has to be put aside. */
  | { do: 'save'; lost?: StoredRecord }
  /** It's there already: the reply got lost last time, and the phone tried again. */
  | { do: 'nothing' }
  /** Someone else got there first. `lost`: what has to be put aside of what was sent. */
  | { do: 'refuse'; there: StoredRecord; lost?: RecordChange };

export function decide(c: RecordChange, there: StoredRecord | undefined, now: number): Decision {
  if (!there) return { do: 'save' };
  if (Bun.deepEquals(plain(c.data), plain(there.data))) return { do: 'nothing' };
  if (c.base === there.version) return { do: 'save' };
  if (c.kind !== 'session' || there.kind !== 'session' || !c.data) return { do: 'refuse', there };
  // A workout, changed in two places. The one edited last stays. Clocks can be wrong, but
  // one that's ahead doesn't win for ever.
  const edited = (updated: number) => Math.min(updated, now);
  return there.data && edited(c.data.updated) > edited(there.data.updated)
    ? { do: 'save', lost: there }
    : { do: 'refuse', there, lost: c };
}
/** Without fields that are undefined, as when it has been stored. */
const plain = (data: unknown): unknown => JSON.parse(JSON.stringify(data));

/** What a set of changes leads to, given what's there. */
export function carryOut(
  changes: RecordChange[],
  before: { version: number; records: ReadonlyMap<string, StoredRecord> },
  now: number,
): { reply: Saved; version: number; save: Map<string, StoredRecord>; aside: Replaced[] } {
  let { version } = before;
  const save = new Map<string, StoredRecord>();
  const aside: Replaced[] = [];
  const results = changes.map((c): Saved['results'][number] => {
    const key = keyOf(c);
    const there = save.get(key) ?? before.records.get(key);
    const d = decide(c, there, now);
    if ('lost' in d && d.lost)
      aside.push({ record: d.lost, expires: new Date(now + KEEP_REPLACED) });
    if (d.do === 'refuse') return { saved: false, version: d.there.version, newer: d.there };
    if (d.do === 'save') {
      const { base: _, ...record } = c;
      save.set(key, { ...record, version: ++version } as StoredRecord);
    }
    return { saved: true, version: d.do === 'nothing' && there ? there.version : version };
  });
  return { reply: { results }, version, save, aside };
}

/**
 * Where to read from. A phone that's ahead of the server has seen something that's gone, as
 * after the database was restored: it has to start over.
 */
export const startFrom = (since: number, now: number): { from: number; fresh: boolean } =>
  since > now ? { from: 0, fresh: true } : { from: since, fresh: false };

/** The reply, from one record more than was asked for. */
export function page(found: StoredRecord[], most: number, from: number, fresh: boolean): Records {
  const records = found.slice(0, most);
  return {
    records,
    version: records.at(-1)?.version ?? from,
    more: found.length > most,
    fresh,
  };
}
