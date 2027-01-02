// The parts every address has in common, so that a file in routes/ only says what's its own.

import { OpenAPIHono, type z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { LoggedIn } from '../http/login';
import { stop } from '../http/problem';
import { Problem } from './schemas';

/** An empty set of addresses. What comes in has been checked before our code sees it. */
export const newRoutes = () =>
  new OpenAPIHono<LoggedIn>({
    defaultHook: (checked) => {
      if (checked.success) return;
      const [first] = checked.error.issues;
      stop('bad-request', `${first?.path.join('.')}: ${first?.message}`);
    },
  });

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });

/** A request with this in it. */
export const takes = <T extends z.ZodType>(schema: T) => ({
  body: { required: true, content: json(schema) },
});

const problem = (description: string) => ({ description, content: json(Problem) });
/** This when it goes well, and otherwise a Problem. */
export const gives = <T extends z.ZodType>(schema: T, description: string) => ({
  200: { description, content: json(schema) },
  400: problem('bad-request'),
  401: problem('login'),
  403: problem('not-invited, or privacy: a newer notice has to be accepted'),
  404: problem('not-found'),
  409: problem('changed: somewhere else, since what this builds on'),
  410: problem('update-needed: the app is too old'),
  429: problem('too-many-today'),
  500: problem('broken'),
  503: problem('busy-today'),
});

/** Made from what's saved: 304 if nothing has changed since the label (ETag) that was sent along. */
export const givesSaved = <T extends z.ZodType>(schema: T, description: string) => ({
  ...gives(schema, description),
  304: { description: 'The same as last time: `if-none-match` had the latest `etag`' },
});
export const sameAsBefore = (c: Context) => c.body(null, 304);

export const LOGIN = [{ google: [] }];
