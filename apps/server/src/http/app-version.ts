// Turns away apps that are too old to understand our answers, before anything else: how to log
// in may have changed too. An app says what it is in a header: `trana-app: web/2.10.0 api/1`.

import { createMiddleware } from 'hono/factory';
import { OLDEST } from '../api/versions';
import type { Setup } from '../setup';
import { stop } from './problem';

export const APP_HEADER = 'trana-app';
/** Apps from before the header existed. */
const UNKNOWN = { app: 'unknown', version: '', api: 1 };

function read(header: string | undefined): typeof UNKNOWN {
  const [, app, version, api] =
    /^([a-z]{1,20})\/([\w.-]{1,20}) api\/(\d{1,6})$/.exec(header ?? '') ?? [];
  return app && version && api ? { app, version, api: Number(api) } : UNKNOWN;
}

export const appVersion = ({ log }: Setup) => {
  /** Logged once each while this server runs, to see which ones are in use. */
  const seen = new Set<string>();
  return createMiddleware(async (c, next) => {
    const from = read(c.req.header(APP_HEADER));
    const key = JSON.stringify(from);
    if (!seen.has(key) && seen.size < 100) {
      seen.add(key);
      log({ kind: 'app', ...from });
    }
    if (from.api < OLDEST) return stop('update-needed');
    await next();
  });
};
