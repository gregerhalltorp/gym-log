// GET /v1/workouts: everything that's needed to log a workout, also without a connection.

import { createRoute, z } from '@hono/zod-openapi';
import { givesSaved, LOGIN, newRoutes, sameAsBefore } from '../api/routes';
import { Workouts } from '../api/schemas';
import { fromSaved } from '../saved';
import type { Setup } from '../setup';
import { workouts as prepared } from '../workouts/workouts';

const get = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getWorkouts',
  security: LOGIN,
  request: {
    query: z.object({
      date: z.iso.date().openapi({ description: 'Today, where the person is' }),
    }),
  },
  responses: givesSaved(Workouts, 'The programs, prepared for logging'),
});

export const workouts = (setup: Setup) =>
  newRoutes().openapi(get, async (c) => {
    const { date } = c.req.valid('query');
    const answer = await fromSaved(
      c,
      setup,
      ['session', 'program', 'exercise', 'limit'],
      (data) => prepared(data, date),
      date,
    );
    return answer ? c.json(answer, 200) : sameAsBefore(c);
  });
