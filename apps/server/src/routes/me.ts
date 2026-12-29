// GET /v1/me: is this account let in? Whoever gets here is.

import { createRoute } from '@hono/zod-openapi';
import { gives, LOGIN, newRoutes } from '../api/routes';
import { Me } from '../api/schemas';

const get = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getMe',
  security: LOGIN,
  responses: gives(Me, 'This account is let in'),
});

export const me = () =>
  newRoutes().openapi(get, (c) => c.json({ email: c.get('user').email }, 200));
