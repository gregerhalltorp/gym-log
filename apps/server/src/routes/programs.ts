// POST /v1/programs: new programs for a request.

import { dataOf, type Reply } from '@trana/core/programs';
import { Hono } from 'hono';
import { type Answered, answer } from '../answer';
import { type Ask, generate } from '../generate';
import type { LoggedIn } from '../http/login';
import { bodyOf, readMake } from '../http/read-body';
import type { Setup } from '../setup';

export function programs(setup: Setup) {
  const routes = new Hono<LoggedIn>();

  routes.post('/', async (c) => {
    const body = readMake(await bodyOf(c.req), 'body');

    async function makePrograms(ask: Ask): Promise<Answered> {
      const { ok, attempts } = await generate(dataOf(body.person), body.request, ask);
      const last = attempts[attempts.length - 1]!;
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
    return c.json<Reply>(await answer(setup, c.get('user'), 'programs', body, makePrograms));
  });

  return routes;
}
