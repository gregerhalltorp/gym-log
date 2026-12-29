// POST /v1/changes: changes to one program.

import { createRoute } from '@hono/zod-openapi';
import { dataOf } from '@trana/core/programs';
import { type Answered, answer } from '../answer';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { ChangeBody, Reply } from '../api/schemas';
import { type Ask, changeProgram } from '../generate';
import type { Setup } from '../setup';

const post = createRoute({
  method: 'post',
  path: '/',
  operationId: 'changeProgram',
  security: LOGIN,
  request: takes(ChangeBody),
  responses: gives(Reply, 'The change, or that it’s being worked on'),
});

export function changes(setup: Setup) {
  const routes = newRoutes();

  routes.openapi(post, async (c) => {
    const body = c.req.valid('json');

    async function makeChange(ask: Ask): Promise<Answered> {
      const data = dataOf(body.person);
      for (const p of body.programs) data.programs[p.id] = p;
      const { ok, attempts, last } = await changeProgram(data, body.request, ask);
      if (!ok || !last.answer || !last.after)
        return { tries: attempts.length, reply: { status: 'failed', reason: 'unusable' } };
      return {
        tries: attempts.length,
        reply: {
          status: 'done',
          kind: 'change',
          answer: last.answer,
          after: last.after,
          warnings: last.report.warnings,
        },
      };
    }
    return c.json(await answer(setup, c.get('user'), 'change', body, makeChange), 200);
  });

  return routes;
}
