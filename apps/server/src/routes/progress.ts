// GET /v1/progress/<exercise>: how it has developed, for the graph.

import { createRoute, z } from '@hono/zod-openapi';
import { givesSaved, LOGIN, newRoutes, sameAsBefore } from '../api/routes';
import { Id, Progress } from '../api/schemas';
import { progress as developed } from '../history/progress';
import { stop } from '../http/problem';
import { fromSaved } from '../saved';
import type { Setup } from '../setup';

const get = createRoute({
  method: 'get',
  path: '/{exercise}',
  operationId: 'getProgress',
  security: LOGIN,
  request: { params: z.object({ exercise: Id }) },
  responses: givesSaved(Progress, 'The best set of each workout, oldest first'),
});

export const progress = (setup: Setup) =>
  newRoutes().openapi(get, async (c) => {
    const { exercise } = c.req.valid('param');
    const answer = await fromSaved(
      c,
      setup,
      ['session', 'exercise'],
      (data) => developed(data, exercise) ?? stop('not-found', 'there is no such exercise'),
    );
    return answer ? c.json(answer, 200) : sameAsBefore(c);
  });
