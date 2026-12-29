// When the answer is a Problem: stop() anywhere ends the request, and problemReply turns it
// into a reply.

import type { Problem } from '@trana/core/programs';
import type { Context } from 'hono';
import { BadBody } from './read-body';

const STATUS = {
  login: 401,
  'not-invited': 403,
  privacy: 403,
  'bad-request': 400,
  'too-many-today': 429,
  'busy-today': 503,
  'not-found': 404,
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
      : e instanceof BadBody
        ? { error: 'bad-request', detail: e.message }
        : { error: 'broken' };
  if (problem.error === 'broken') console.error('broken:', e.name); // the message could quote the question
  return c.json(problem, STATUS[problem.error]);
}
