// Between the app's data and what's sent to the server: only what differs from the catalogue,
// without notes and sessions.

import { catalogueOf } from '../catalogue';
import { clone, emptyData, stableText } from '../data';
import type { Data, Exercise } from '../types';
import type { Person } from './api';

export function personOf(data: Pick<Data, 'exercises' | 'limits' | 'catalogue'>): Person {
  const version = data.catalogue ?? 0;
  const theirs = new Map(catalogueOf(version).map((e) => [e.id, stableText(e)]));
  const bare = (e: Exercise): Exercise => ({ ...e, notes: '' });
  return {
    catalogue: version,
    exercises: Object.values(data.exercises)
      .map(bare)
      .filter((e) => theirs.get(e.id) !== stableText(e)),
    removed: [...theirs.keys()].filter((id) => !data.exercises[id]),
    limits: clone(data.limits ?? []),
  };
}

/** The other way around, on the server. */
export function dataOf({ catalogue, exercises, removed, limits }: Person): Data {
  const data: Data = { ...emptyData(), catalogue, limits };
  for (const e of catalogueOf(catalogue)) if (!removed.includes(e.id)) data.exercises[e.id] = e;
  for (const e of exercises) data.exercises[e.id] = e;
  return data;
}
