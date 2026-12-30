// Asking our server. Which addresses there are, what they take and what they answer comes
// from the server's own description (packages/api), so a wrong one is a type error:
//
//   const { data, error } = await api.GET('/v1/me');
//
// `error` is a Problem. It throws if the server can't be reached.

import { appVersion } from '@shared/dom';
import { API, type Problem, type paths } from '@trana/api';
import createClient, { type Client } from 'openapi-fetch';
import { SERVER } from './config';

export type Api = Client<paths>;
/** The status of 'update-needed', and of nothing else. */
const OUTDATED = 410;

/** `token` is proof of who's asking; null if nobody is logged in, which is a 'login' problem. */
export function createApi(d: {
  fetch: (r: Request) => Promise<Response>;
  token: () => Promise<string | null>;
  /** The server says that this app is too old. */
  onOutdated: () => void;
}): Api {
  const api = createClient<paths>({ baseUrl: SERVER, fetch: d.fetch });
  api.use({
    async onRequest({ request }) {
      const token = await d.token();
      if (!token) return Response.json({ error: 'login' } satisfies Problem, { status: 401 });
      request.headers.set('authorization', `Bearer ${token}`);
      request.headers.set('trana-app', `web/${appVersion()} api/${API}`);
      return request;
    },
    onResponse({ response }) {
      if (response.status === OUTDATED) d.onOutdated();
    },
  });
  return api;
}
