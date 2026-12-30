// /v1/records: what's kept with the account. GET: what's new since a version. POST: save
// changes. The rules are in records/rules.ts.

import { createRoute, z } from '@hono/zod-openapi';
import { PRIVACY_KEEPING } from '@trana/core/programs';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { PAGE, Records, SaveBody, Saved } from '../api/schemas';
import { stop } from '../http/problem';
import type { Setup } from '../setup';

const get = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getRecords',
  security: LOGIN,
  request: {
    query: z.object({
      since: z.coerce
        .number()
        .int()
        .min(0)
        .default(0)
        .openapi({ type: 'integer', description: '0, or nothing, for everything' }),
    }),
  },
  responses: gives(Records, 'What has changed, oldest change first'),
});
const post = createRoute({
  method: 'post',
  path: '/',
  operationId: 'saveRecords',
  security: LOGIN,
  request: takes(SaveBody),
  responses: gives(Saved, 'What happened to each change'),
});

export function records({ records: store, now }: Setup) {
  const routes = newRoutes();

  routes.openapi(get, async (c) => {
    const { since } = c.req.valid('query');
    return c.json((await store.since(c.get('user').id, since, PAGE)) ?? stop('login'), 200);
  });

  routes.openapi(post, async (c) => {
    const { privacy, changes } = c.req.valid('json');
    if (privacy < PRIVACY_KEEPING)
      return stop('privacy', `version ${PRIVACY_KEEPING} has to be accepted`);
    return c.json((await store.save(c.get('user').id, changes, now())) ?? stop('login'), 200);
  });

  return routes;
}
