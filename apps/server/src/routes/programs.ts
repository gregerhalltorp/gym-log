// POST /v1/programs: new programs for a request.

import { createRoute } from '@hono/zod-openapi';
import { dataOf } from '@trana/core/programs';
import { type Answered, answer } from '../answer';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { MakeBody, Reply } from '../api/schemas';
import { type Ask, generate } from '../generate';
import type { Setup } from '../setup';

const post = createRoute({
  method: 'post',
  path: '/',
  operationId: 'makePrograms',
  security: LOGIN,
  request: takes(MakeBody),
  responses: gives(Reply, 'New programs, or that they’re being worked on'),
});

export function programs(setup: Setup) {
  const routes = newRoutes();

  routes.openapi(post, async (c) => {
    const body = c.req.valid('json');

    async function makePrograms(ask: Ask): Promise<Answered> {
      const { ok, attempts, last } = await generate(dataOf(body.person), body.request, ask);
      if (!ok || !last.answer)
        return { tries: attempts.length, reply: { status: 'failed', reason: 'unusable' } };
      return {
        tries: attempts.length,
        reply: {
          status: 'done',
          kind: 'programs',
          answer: last.answer,
          warnings: last.report.warnings,
        },
      };
    }
    return c.json(await answer(setup, c.get('user'), 'programs', body, makePrograms), 200);
  });

  return routes;
}
