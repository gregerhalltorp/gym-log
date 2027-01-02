// When the answer is a Problem: stop() anywhere ends the request, and problemReply turns it
// into a reply.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Problem } from '../api/schemas';

const STATUS = {
  'update-needed': 410,
  login: 401,
  'not-invited': 403,
  privacy: 403,
  'bad-request': 400,
  'too-many-today': 429,
  'busy-today': 503,
  'not-found': 404,
  changed: 409,
  broken: 500,
} as const satisfies Record<Problem['error'], number>;

class Stop extends Error {
  constructor(readonly problem: Problem) {
    super(problem.error);
  }
}
export const stop = (error: Problem['error'], detail?: string): never => {
  throw new Stop({ error, ...(detail ? { detail } : {}) });
};

export function problemReply(e: Error, c: Context): Response {
  const problem: Problem =
    e instanceof Stop
      ? e.problem
      : e instanceof HTTPException && e.status < 500 // Hono's own, such as for broken JSON
        ? { error: 'bad-request', detail: e.message }
        : { error: 'broken' };
  if (problem.error === 'broken') console.error('broken:', e.name); // the message could quote the question
  return c.json(problem, STATUS[problem.error]);
}
