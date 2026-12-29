// The server: which addresses there are, and what every request passes through. Each address
// has its own file in routes/. What the app and the server say to each other is described in
// packages/core/src/programs/api.ts.

import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { type LoggedIn, login } from './http/login';
import { problemReply, stop } from './http/problem';
import { changes } from './routes/changes';
import { health } from './routes/health';
import { me } from './routes/me';
import { programs } from './routes/programs';
import { results } from './routes/results';
import type { Setup } from './setup';

/** In bytes. */
export const MAX_BODY = 300_000;

type Optional = 'log' | 'checks' | 'now';

export function createServer(
  given: Omit<Setup, Optional> & Partial<Pick<Setup, Optional>>,
): (req: Request) => Promise<Response> {
  const setup: Setup = { log: () => {}, checks: {}, now: Date.now, ...given };
  const app = new Hono();

  // Every request
  app.use(
    cors({
      origin: [...setup.origins],
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['authorization', 'content-type'],
      maxAge: 86_400,
    }),
  );
  app.use(async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
  });
  app.onError(problemReply);
  app.notFound(() => stop('not-found'));

  app.route('/health', health(setup));

  // From here on: only for those let in
  const v1 = new Hono<LoggedIn>();
  v1.use(login(setup));
  v1.use(bodyLimit({ maxSize: MAX_BODY, onError: () => stop('bad-request', 'too large') }));
  v1.route('/me', me());
  v1.route('/programs', programs(setup));
  v1.route('/changes', changes(setup));
  v1.route('/results', results(setup));
  app.route('/v1', v1);

  return async (req) => app.fetch(req);
}
