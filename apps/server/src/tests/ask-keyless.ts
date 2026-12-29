// Run by claude-api.test.ts in a process of its own: the tests' stand-in for a browser gets
// in the way of the Claude library. Asks a fake Claude, and prints what both sides saw.
import { claudeApi } from '../claude-api';

const seen: { path: string; auth: string | null; key: string | null; body: unknown }[] = [];
const fake = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  async fetch(req) {
    const path = new URL(req.url).pathname;
    const raw = await req.text();
    seen.push({
      path,
      auth: req.headers.get('authorization'),
      key: req.headers.get('x-api-key'),
      body: raw ? JSON.parse(raw) : null,
    });
    if (path === '/v1/oauth/token')
      return Response.json({ access_token: 'pass', token_type: 'Bearer', expires_in: 600 });
    if (path === '/v1/models/claude-x') return Response.json({ type: 'model', id: 'claude-x' });
    return Response.json({
      id: 'm',
      type: 'message',
      role: 'assistant',
      model: 'claude-x',
      content: [{ type: 'text', text: '{"a":1}' }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 7, output_tokens: 3 },
    });
  },
});

const used: unknown[] = [];
const { ask, check } = claudeApi(
  {
    identity: async () => 'google-says-server',
    federation: { organization: 'org', workspace: 'wrkspc_1', account: 'svac_1', rule: 'fdrl_1' },
  },
  'claude-x',
  undefined,
  `http://127.0.0.1:${fake.port}`,
);
await check();
const q = { system: 's', message: 'm', schema: { type: 'object' } };
const answers = [await ask((u) => used.push(u))(q), await ask((u) => used.push(u))(q)];
console.log(JSON.stringify({ answers, used, seen }));
fake.stop(true);
