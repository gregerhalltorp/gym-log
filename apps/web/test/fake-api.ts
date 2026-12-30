// A server for tests: gets the address and what was sent, and answers with a status and JSON.

import { type Api, createApi } from '@features/account';

export const fakeApi = (
  answer: (path: string, body: any) => [status: number, json: unknown],
): Api =>
  createApi({
    token: async () => 'token',
    onOutdated: () => {},
    async fetch(r) {
      const sent = await r.text();
      const [status, json] = answer(new URL(r.url).pathname, sent ? JSON.parse(sent) : undefined);
      return new Response(JSON.stringify(json), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
