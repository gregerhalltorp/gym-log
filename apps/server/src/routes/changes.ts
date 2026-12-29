// POST /v1/changes: changes to one program.

import { dataOf, type Reply } from '@trana/core/programs';
import { Hono } from 'hono';
import { type Answered, answer } from '../answer';
import { type Ask, changeProgram } from '../generate';
import type { LoggedIn } from '../http/login';
import { bodyOf, readChange } from '../http/read-body';
import type { Setup } from '../setup';

export function changes(setup: Setup) {
  const routes = new Hono<LoggedIn>();

  routes.post('/', async (c) => {
    const body = readChange(await bodyOf(c.req), 'body');

    async function makeChange(ask: Ask): Promise<Answered> {
      const data = dataOf(body.person);
      for (const p of body.programs) data.programs[p.id] = p;
      const { ok, attempts } = await changeProgram(data, body.request, ask);
      const last = attempts[attempts.length - 1]!;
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
    return c.json<Reply>(await answer(setup, c.get('user'), 'change', body, makeChange));
  });

  return routes;
}
