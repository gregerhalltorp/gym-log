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
    const { slots, before } = c.req.valid('json');
    const own = (await records.read(c.get('user').id, ['exercise'])) ?? stop('login');
    const data = dataFrom(own);
    const look = (planned: typeof slots) => ({
      minutes: wholeMinutes(data, {
        name: '',
        slots: planned.map((s) => ({ ...s, id: '', hint: '' })),
      }),
      worked: worked(muscleLoads(data, plannedWork(data, planned))),
    });
    const was = before && look(before);
    return c.json(
      {
        ...look(slots),
        before: was
          ? {
              minutes: was.minutes,
              muscles: was.worked.muscles.map(({ muscle, sets }) => ({ muscle, sets })),
            }
          : null,
      },
      200,
    );
  });
