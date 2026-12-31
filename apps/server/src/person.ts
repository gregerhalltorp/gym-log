// What someone has saved, put together as `Data` for the rules. For making programs only
// exercises, limits and programs are read, never workouts. Notes about exercises are left out
// here, so they can't be passed on to Claude.

import { CATALOGUE_VERSION, catalogueOf } from '@trana/core/catalogue';
import { emptyData } from '@trana/core/data';
import { PRIVACY } from '@trana/core/programs';
import type { Data } from '@trana/core/types';
import type { StoredRecord } from './api/schemas';
import { stop } from './http/problem';
import type { RecordStore } from './records/rules';

const NEEDED = ['exercise', 'limit', 'program', 'settings'] as const;
/** More than this of their own isn't looked at: every exercise costs a line in the question. */
const MOST_EXERCISES = 400;

/** Stops with 'privacy' unless they've said yes to the notice there is now. */
export async function personsData(
  records: RecordStore,
  user: string,
  catalogue = CATALOGUE_VERSION,
): Promise<Data> {
  const saved = (await records.read(user, NEEDED)) ?? stop('login');
  const said = saved.find((r) => r.kind === 'settings')?.data.privacy?.version ?? 0;
  if (said < PRIVACY) return stop('privacy', `version ${PRIVACY} has to be accepted`);
  return dataFrom(saved, catalogue);
}

export function dataFrom(records: readonly StoredRecord[], catalogue = CATALOGUE_VERSION): Data {
  const data: Data = { ...emptyData(), catalogue, limits: [] };
  for (const e of catalogueOf(catalogue)) data.exercises[e.id] = e;
  let own = 0;
  for (const r of records) {
    if (r.kind === 'exercise') {
      if (!r.data) delete data.exercises[r.id];
      else if (own++ < MOST_EXERCISES) data.exercises[r.id] = { ...r.data, notes: '' };
    } else if (r.kind === 'program' && r.data) {
      const { previous: _, ...program } = r.data;
      data.programs[r.id] = program;
    } else if (r.kind === 'session' && r.data) data.sessions[r.id] = r.data;
    else if (r.kind === 'limit' && r.data) data.limits = [...(data.limits ?? []), r.data];
  }
  return data;
}
