// POST /v1/suggestions: suggested programs for a request. Nothing is saved until they're used
// (POST /v1/programs).

import { createRoute } from '@hono/zod-openapi';
import { type Answered, answer } from '../answer';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { MakeBody, Reply } from '../api/schemas';
import { type Ask, generate } from '../generate';
import { personsData } from '../person';
import type { Setup } from '../setup';
import { muscleLoads, plannedWork } from '../workload/load';
import { programMinutes, warmupMinutes } from '../workload/time';
import { WEEK, worked } from '../workload/worked';

const post = createRoute({
  method: 'post',
  path: '/',
  operationId: 'makePrograms',
  security: LOGIN,
  request: takes(MakeBody),
  responses: gives(Reply, 'New programs, or that they’re being worked on'),
});

export function suggestions(setup: Setup) {
  const routes = newRoutes();

  routes.openapi(post, async (c) => {
    const { id, catalogue, request } = c.req.valid('json');
    const user = c.get('user');
    const data = await personsData(setup.records, user.id, catalogue);

    async function makePrograms(ask: Ask): Promise<Answered> {
      const { ok, attempts, last } = await generate(data, request, ask);
      if (!ok || !last.answer)
        return { tries: attempts.length, reply: { status: 'failed', reason: 'unusable' } };
      const { programs } = last.answer;
      return {
        tries: attempts.length,
        reply: {
          status: 'done',
          kind: 'programs',
          answer: last.answer,
          minutes: programs.map(
            (p) => programMinutes(data.exercises, p.slots) + warmupMinutes(request.minutes),
          ),
          worked: worked(
            muscleLoads(
              data,
              plannedWork(
                data,
                programs.flatMap((p) => p.slots),
              ),
            ),
            WEEK,
          ),
          warnings: last.report.warnings,
        },
      };
    }
    return c.json(await answer(setup, user, 'programs', id, makePrograms), 200);
  });

  return routes;
}
