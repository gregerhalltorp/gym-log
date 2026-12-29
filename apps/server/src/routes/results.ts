// GET /v1/results/<id>: the result again, or whether it's still being worked on.

import type { Reply } from '@trana/core/programs';
import { Hono } from 'hono';
import type { LoggedIn } from '../http/login';
import { stop } from '../http/problem';
import type { Setup } from '../setup';

export const results = ({ store, now }: Setup) =>
  new Hono<LoggedIn>().get('/:id', async (c) =>
    c.json<Reply>(
      (await store.result(c.get('user').id, c.req.param('id'), now())) ?? stop('not-found'),
    ),
  );
