// POST /v1/changes: changes to one program.

import { createRoute } from '@hono/zod-openapi';
import { type Answered, answer } from '../answer';
import { gives, LOGIN, newRoutes, takes } from '../api/routes';
import { ChangeBody, Reply } from '../api/schemas';
import { type Ask, changeProgram } from '../generate';
import { stop } from '../http/problem';
import { personsData } from '../person';
import type { Setup } from '../setup';
import { wholeMinutes } from '../workload/time';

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
    const { id, catalogue, request } = c.req.valid('json');
    const user = c.get('user');
    const data = await personsData(setup.records, user.id, catalogue);
    const before = data.programs[request.program] ?? stop('not-found', 'there is no such program');

    async function makeChange(ask: Ask): Promise<Answered> {
      const { ok, attempts, last } = await changeProgram(data, request, ask);
      if (!ok || !last.answer || !last.after)
        return { tries: attempts.length, reply: { status: 'failed', reason: 'unusable' } };
      return {
        tries: attempts.length,
        reply: {
          status: 'done',
          kind: 'change',
          answer: last.answer,
          after: last.after,
          minutes: { before: wholeMinutes(data, before), after: wholeMinutes(data, last.after) },
          warnings: last.report.warnings,
        },
      };
    }
    return c.json(await answer(setup, user, 'change', id, makeChange), 200);
  });

  return routes;
}
