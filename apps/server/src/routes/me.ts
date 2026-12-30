// /v1/me. GET: is this account let in? Whoever gets here is. DELETE: remove the account and
// everything that's saved with it.

import { createRoute } from '@hono/zod-openapi';
import { gives, LOGIN, newRoutes } from '../api/routes';
import { Deleted, Me } from '../api/schemas';
import type { Setup } from '../setup';

const get = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getMe',
  security: LOGIN,
  responses: gives(Me, 'This account is let in'),
});
const remove = createRoute({
  method: 'delete',
  path: '/',
  operationId: 'deleteMe',
  security: LOGIN,
  responses: gives(Deleted, 'Everything is gone, and so is the login'),
});

export const me = ({ records, store, deleteLogin, now }: Setup) =>
  newRoutes()
    .openapi(get, (c) => c.json({ email: c.get('user').email }, 200))
    // The login last: if something goes wrong before that, it can be tried again.
    .openapi(remove, async (c) => {
      const { id } = c.get('user');
      await records.remove(id, now());
      await store.forget(id);
      await deleteLogin(id);
      return c.json({ deleted: true }, 200);
    });
