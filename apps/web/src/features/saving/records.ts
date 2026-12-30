// Between the app's data and the records that are kept with the account (docs/account.md):
// what there is, what the server doesn't have yet, and putting in what it sends. Pure
// functions only.

import type { RecordChange, StoredRecord } from '@trana/api';
import { catalogueOf } from '@trana/core/catalogue';
import { clone, fingerprint, stableText } from '@trana/core/data';
import { limitKey } from '@trana/core/limits';
import type { Data } from '@trana/core/types';

type Contents = Omit<Extract<RecordChange, unknown>, 'base'>;
/** What the server has of a record: its version, and a fingerprint of what's in it. */
export interface Known {
  v: number;
  /** '' if it's deleted. */
  h: string;
  /** What was last sent, until there's been a reply. */
  sent?: string;
}
export interface Waiting {
  key: string;
  change: RecordChange;
  h: string;
}

export const keyOf = (r: { kind: string; id: string }): string => `${r.kind} ${r.id}`;
/** Of a record's contents. */
export const hashOf = (data: unknown): string =>
  data === null ? '' : fingerprint(stableText(data));

/** Everything that's the person's own. Exercises only where they differ from the catalogue. */
export function recordsOf(data: Data): Map<string, Contents> {
  const all: Contents[] = [];
  for (const s of Object.values(data.sessions))
    all.push({ kind: 'session', id: s.id, data: { ...s, updated: s.updated ?? s.started } });
  for (const p of Object.values(data.programs))
    all.push({ kind: 'program', id: p.id, data: { ...p, order: p.order ?? 0 } });

  const theirs = new Map(catalogueOf(data.catalogue ?? 0).map((e) => [e.id, stableText(e)]));
  for (const e of Object.values(data.exercises))
    if (theirs.get(e.id) !== stableText(e)) all.push({ kind: 'exercise', id: e.id, data: e });
  for (const id of theirs.keys())
    if (!data.exercises[id]) all.push({ kind: 'exercise', id, data: null });

  for (const l of data.limits ?? []) all.push({ kind: 'limit', id: limitKey(l.on), data: l });

  const { privacy, notLimits } = data.settings;
  if (privacy || notLimits)
    all.push({
      kind: 'settings',
      id: 'settings',
      data: { ...(privacy ? { privacy } : {}), ...(notLimits ? { notLimits } : {}) },
    });
  return new Map(all.map((r) => [keyOf(r), clone(r)]));
}

/** What differs from what the server has. This is the queue: the data itself, compared. */
export function waiting(data: Data, known: Readonly<Record<string, Known>>): Waiting[] {
  const out: Waiting[] = [];
  const add = (key: string, r: Contents) => {
    const h = hashOf(r.data);
    if (known[key]?.h !== h)
      out.push({ key, h, change: { ...r, base: known[key]?.v ?? 0 } as RecordChange });
  };
  const here = recordsOf(data);
  for (const [key, r] of here) add(key, r);
  for (const [key, k] of Object.entries(known)) {
    if (here.has(key) || !k.h) continue;
    const at = key.indexOf(' ');
    const kind = key.slice(0, at) as Contents['kind'];
    const id = key.slice(at + 1);
    // An exercise that's the same as the catalogue's again isn't deleted.
    const same = kind === 'exercise' ? data.exercises[id] : undefined;
    if (kind === 'settings') add(key, { kind, id: 'settings', data: {} });
    else add(key, { kind, id, data: same ? clone(same) : null } as Contents);
  }
  return out;
}

/** Put records from the server into the data. Changes `d` in place. */
export function putIn(d: Data, records: readonly StoredRecord[]): void {
  for (const r of records) {
    if (r.kind === 'session') {
      if (r.data) d.sessions[r.id] = clone(r.data);
      else delete d.sessions[r.id];
    } else if (r.kind === 'program') {
      if (r.data) d.programs[r.id] = clone(r.data);
      else delete d.programs[r.id];
    } else if (r.kind === 'exercise') {
      if (r.data) d.exercises[r.id] = clone(r.data);
      else delete d.exercises[r.id];
    } else if (r.kind === 'limit') {
      const others = (d.limits ?? []).filter((l) => limitKey(l.on) !== r.id);
      d.limits = r.data ? [...others, clone(r.data)] : others;
    } else {
      delete d.settings.privacy;
      delete d.settings.notLimits;
      Object.assign(d.settings, clone(r.data));
    }
  }
}

export interface Counts {
  sessions: number;
  programs: number;
  exercises: number;
  limits: number;
}
/** How much there is, to show before two logs are put together. */
export function count(records: Iterable<Pick<Contents, 'kind' | 'data'>>): Counts {
  const n = { session: 0, program: 0, exercise: 0, limit: 0, settings: 0 };
  for (const r of records) if (r.data || r.kind === 'exercise') n[r.kind]++;
  return { sessions: n.session, programs: n.program, exercises: n.exercise, limits: n.limit };
}
export const isNothing = (c: Counts): boolean =>
  !(c.sessions || c.programs || c.exercises || c.limits);
