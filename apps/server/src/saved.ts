// Answers made from what someone has saved. Each has a label (HTTP's ETag): the server's
// release and the account's version. An app that sends the label along gets a short "nothing has
// changed" (304) after a single read, however much there is.

import type { Data } from '@trana/core/types';
import type { Context } from 'hono';
import type { StoredRecord } from './api/schemas';
import type { LoggedIn } from './http/login';
import { stop } from './http/problem';
import { dataFrom } from './person';
import type { Kind } from './records/rules';
import type { Setup } from './setup';

export async function fromSaved<T>(
  c: Context<LoggedIn>,
  { records, release }: Setup,
  kinds: readonly Kind[],
  make: (data: Data, records: readonly StoredRecord[]) => T,
  /** What else the answer depends on, such as the day. */
  about = '',
): Promise<T | null> {
  const user = c.get('user').id;
  // The version first: if something is saved in between, the label is too old, and the app asks
  // once more than it had to. The other way around it would miss it.
  const version = (await records.version(user)) ?? stop('login');
  const label = `"${release}.${version}${about && `.${about}`}"`;
  c.header('etag', label);
  if (c.req.header('if-none-match') === label) return null;
  const found = (await records.read(user, kinds)) ?? stop('login');
  return make(dataFrom(found), found);
}
