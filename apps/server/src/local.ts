// Starts the server on your own computer: bun run server. In the cloud it's cloud.ts.
//
// Settings, as environment variables:
//   ANTHROPIC_API_KEY  the key; without one it asks through Claude Code, as bun run generate does
//   MODEL              default claude-sonnet-5-6 (sonnet through Claude Code)
//   EFFORT             low, medium or high; how much it thinks. Default: the model's own
//   PORT               default 8080

import { claudeApi } from './claude-api';
import { firebaseAuth } from './firebase-auth';
import { MemoryRecords } from './records/memory';
import { createServer } from './server';
import type { Setup } from './setup';
import { MemoryStore } from './store';

if (process.env.K_SERVICE)
  throw new Error(
    'This starts the version for your own computer, where anyone gets in. It must not run in the cloud.',
  );

const { ANTHROPIC_API_KEY: key, MODEL: model, EFFORT } = process.env;
const port = Number(process.env.PORT) || 8080;
const effort = (['low', 'medium', 'high'] as const).find((e) => e === EFFORT);
if (EFFORT && !effort) throw new Error('EFFORT has to be low, medium or high.');
const loggedIn = firebaseAuth(process.env.PROJECT ?? 'trana-geggas');
let ask: Setup['ask'];
if (key) ({ ask } = claudeApi({ apiKey: key }, model ?? 'claude-sonnet-5-6', effort));
else {
  const { claudeCode } = await import('../scripts/claude-code');
  ask = (used) =>
    claudeCode(model ?? 'sonnet', effort, (u) => {
      used({ model: model ?? 'sonnet', ...u });
    });
}

Bun.serve({
  port,
  hostname: '127.0.0.1', // only this computer
  idleTimeout: 255, // an answer can take minutes
  fetch: createServer({
    release: `local-${Date.now()}`,
    // The token "dev" is you, and so is anyone logged in to the app: only this computer gets here.
    auth: async (token) =>
      token === 'dev' || (await loggedIn(token)) ? { id: 'dev', email: 'dev@localhost' } : null,
    deleteLogin: async () => {},
    invited: ['dev@localhost'],
    store: new MemoryStore(),
    records: new MemoryRecords(),
    ask,
    limits: { perPerson: 50, everybody: 50 },
    origins: ['http://localhost:5173', 'http://localhost:4173'],
    log: (line) => console.log(JSON.stringify(line)),
  }),
});
console.log(
  `http://localhost:${port}, asking ${key ? 'the Claude API' : 'Claude Code'}. Try it with: bun run try-server 1`,
);
