// Someone's data as the records an app would save, for the tests and try-server.

import { catalogueOf } from '@trana/core/catalogue';
import { stableText } from '@trana/core/data';
import { limitKey } from '@trana/core/limits';
import { PRIVACY } from '@trana/core/programs';
import type { Data } from '@trana/core/types';
import type { RecordChange } from '../src/api/schemas';

export function asRecords(d: Data, privacy = PRIVACY): RecordChange[] {
  const base = 0;
  const theirs = new Map(catalogueOf(d.catalogue ?? 0).map((e) => [e.id, stableText(e)]));
  return [
    { kind: 'settings', id: 'settings', base, data: { privacy: { version: privacy, at: 1 } } },
    ...Object.values(d.programs).map(
      (p): RecordChange => ({
        kind: 'program',
        id: p.id,
        base,
        data: { ...p, order: p.order ?? 0 },
      }),
    ),
    ...Object.values(d.exercises)
      .filter((e) => theirs.get(e.id) !== stableText(e))
      .map((e): RecordChange => ({ kind: 'exercise', id: e.id, base, data: e })),
    ...[...theirs.keys()]
      .filter((id) => !d.exercises[id])
      .map((id): RecordChange => ({ kind: 'exercise', id, base, data: null })),
    ...(d.limits ?? []).map(
      (l): RecordChange => ({ kind: 'limit', id: limitKey(l.on), base, data: l }),
    ),
    ...Object.values(d.sessions).map(
      (s): RecordChange => ({
        kind: 'session',
        id: s.id,
        base,
        data: { ...s, updated: s.updated ?? s.started },
      }),
    ),
  ];
}
