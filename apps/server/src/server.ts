// The server: which addresses there are, and what every request passes through. Each address
// has its own file in routes/, and what's said to and fro is in api/schemas.ts.

import { OpenAPIHono } from '@hono/zod-openapi';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { newRoutes } from './api/routes';
import { APP_HEADER, appVersion } from './http/app-version';
import { login } from './http/login';
import { problemReply, stop } from './http/problem';
import { changes } from './routes/changes';
import { health } from './routes/health';
import { history } from './routes/history';
import { me } from './routes/me';
import { overview } from './routes/overview';
import { programs } from './routes/programs';
import { progress } from './routes/progress';
import { records } from './routes/records';
import { results } from './routes/results';
import { sessions } from './routes/sessions';
import { suggestions } from './routes/suggestions';
import { workouts } from './routes/workouts';
import type { Setup } from './setup';

/** In bytes. */
export const MAX_BODY = 300_000;

type Optional = 'log' | 'checks' | 'now' | 'release';

type Given = Omit<Setup, Optional> & Partial<Pick<Setup, Optional>>;

export function createServer(given: Given): (req: Request) => Promise<Response> {
  const app = createApp(given);
  return async (req) => app.fetch(req);
}

export function createApp(given: Given): OpenAPIHono {
  const setup: Setup = { log: () => {}, checks: {}, now: Date.now, release: 'dev', ...given };
  const app = new OpenAPIHono();

  // Every request
  app.use(
    cors({
      origin: [...setup.origins],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowHeaders: ['authorization', 'content-type', 'if-none-match', APP_HEADER],
      exposeHeaders: ['etag'],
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

  // From here on: only for apps that aren't too old, and people let in
  const v1 = newRoutes();
  v1.use(appVersion(setup));
  v1.use(login(setup));
  v1.use(bodyLimit({ maxSize: MAX_BODY, onError: () => stop('bad-request', 'too large') }));
  v1.route('/me', me(setup));
  v1.route('/programs', programs(setup));
  v1.route('/suggestions', suggestions(setup));
  v1.route('/changes', changes(setup));
  v1.route('/results', results(setup));
  v1.route('/records', records(setup));
  v1.route('/history', history(setup));
  v1.route('/progress', progress(setup));
  v1.route('/sessions', sessions(setup));
  v1.route('/overview', overview(setup));
  v1.route('/workouts', workouts(setup));
  app.route('/v1', v1);

  return app;
}
