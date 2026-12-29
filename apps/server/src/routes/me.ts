// GET /v1/me: is this account let in? Whoever gets here is.

import type { Me } from '@trana/core/programs';
import { Hono } from 'hono';
import type { LoggedIn } from '../http/login';

export const me = () =>
  new Hono<LoggedIn>().get('/', (c) => c.json<Me>({ email: c.get('user').email }));
