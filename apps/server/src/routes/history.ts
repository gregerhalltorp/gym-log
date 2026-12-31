// GET /v1/history: past workouts, newest first.

import { createRoute, z } from '@hono/zod-openapi';
import { givesSaved, LOGIN, newRoutes, sameAsBefore } from '../api/routes';
import { History, Id } from '../api/schemas';
import { history as past } from '../history/history';
import { fromSaved } from '../saved';
import type { Setup } from '../setup';

const get = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getHistory',
  security: LOGIN,
  request: {
    query: z.object({
      program: Id.optional().openapi({ description: 'Only workouts of this program' }),
      before: z.uuid().optional().openapi({ description: 'Go on after this workout' }),
    }),
  },
  responses: givesSaved(History, 'Past workouts, newest first'),
});

export const history = (setup: Setup) =>
  newRoutes().openapi(get, async (c) => {
    const answer = await fromSaved(c, setup, ['session', 'program', 'exercise'], (data) =>
      past(data, c.req.valid('query')),
    );
    return answer ? c.json(answer, 200) : sameAsBefore(c);
  });
