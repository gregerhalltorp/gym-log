// GET /v1/results/<id>: the result again, or whether it's still being worked on.

import { createRoute, z } from '@hono/zod-openapi';
import { gives, LOGIN, newRoutes } from '../api/routes';
import { Reply } from '../api/schemas';
import { stop } from '../http/problem';
import type { Setup } from '../setup';

const get = createRoute({
  method: 'get',
  path: '/{id}',
  operationId: 'getResult',
  security: LOGIN,
  request: { params: z.object({ id: z.string() }) },
  responses: gives(Reply, 'The result, or that it’s being worked on'),
});

export const results = ({ store, now }: Setup) =>
  newRoutes().openapi(get, async (c) => {
    const { id } = c.req.valid('param');
    return c.json((await store.result(c.get('user').id, id, now())) ?? stop('not-found'), 200);
  });
