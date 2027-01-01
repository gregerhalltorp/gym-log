// GET /v1/sessions/<id>/summary: a workout added up.

import { createRoute, z } from '@hono/zod-openapi';
import { givesSaved, LOGIN, newRoutes, sameAsBefore } from '../api/routes';
import { Summary } from '../api/schemas';
import { stop } from '../http/problem';
import { fromSaved } from '../saved';
import type { Setup } from '../setup';
import { summary } from '../workload/summary';

const get = createRoute({
  method: 'get',
  path: '/{id}/summary',
  operationId: 'getSummary',
  security: LOGIN,
  request: { params: z.object({ id: z.uuid() }) },
  responses: givesSaved(Summary, 'What was done, added up'),
});

export const sessions = (setup: Setup) =>
  newRoutes().openapi(get, async (c) => {
    const answer = await fromSaved(c, setup, ['session', 'exercise'], (data) => {
      const session = data.sessions[c.req.valid('param').id];
      return summary(data, session ?? stop('not-found', 'there is no such workout'));
    });
    return answer ? c.json(answer, 200) : sameAsBefore(c);
  });
