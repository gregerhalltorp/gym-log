// POST /v1/overview: how long a program takes and what it works, also before it's saved.
// Nothing is stored. It's a POST because the program is sent along.

import { createRoute } from '@hono/zod-openapi';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { Overview, OverviewBody } from '../api/schemas';
import { stop } from '../http/problem';
import { dataFrom } from '../person';
import type { Setup } from '../setup';
import { muscleLoads, plannedWork } from '../workload/load';
import { wholeMinutes } from '../workload/time';
import { worked } from '../workload/worked';

const post = createRoute({
  method: 'post',
  path: '/',
  operationId: 'getOverview',
  security: LOGIN,
  request: takes(OverviewBody),
  responses: gives(Overview, 'How long it takes, and the muscles it works'),
});

export const overview = ({ records }: Setup) =>
  newRoutes().openapi(post, async (c) => {
    const { slots } = c.req.valid('json');
    const own = (await records.read(c.get('user').id, ['exercise'])) ?? stop('login');
    const data = dataFrom(own);
    const program = { name: '', slots: slots.map((s) => ({ ...s, id: '', hint: '' })) };
    return c.json(
      {
        minutes: wholeMinutes(data, program),
        worked: worked(muscleLoads(data, plannedWork(data, slots))),
      },
      200,
    );
  });
