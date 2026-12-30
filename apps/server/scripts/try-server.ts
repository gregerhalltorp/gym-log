// Send test requests to the server on this computer (bun run server), the way the app will.
//
//   bun run try-server 15 c2

import { PRIVACY, personOf } from '@trana/core/programs';
import { exampleData } from '@trana/core/testing';
import type { ChangeBody, MakeBody, Problem, Reply } from '../src/api/schemas';
import { API } from '../src/api/versions';
import { APP_HEADER } from '../src/http/app-version';
import { readOptions } from './generate';
import { CHANGES, numbered, REQUESTS } from './requests';

const url = process.env.SERVER ?? 'http://localhost:8080';

async function send(name: string, path: string, body: MakeBody | ChangeBody): Promise<void> {
  const started = Date.now();
  const res = await fetch(url + path, {
    method: 'POST',
    headers: {
      authorization: 'Bearer dev',
      'content-type': 'application/json',
      [APP_HEADER]: `try/dev api/${API}`,
    },
    body: JSON.stringify(body),
  });
  const reply = (await res.json()) as Reply | Problem;
  const took = `(${Math.round((Date.now() - started) / 1000)} s)`;
  if ('error' in reply)
    return console.log(`${name}: ${res.status} ${reply.error} ${reply.detail ?? ''}`);
  if (reply.status !== 'done') return console.log(`${name}: ${JSON.stringify(reply)} ${took}`);
  const programs =
    reply.kind === 'programs'
      ? reply.answer.programs.map((p) => `${p.name}: ${p.slots.map((s) => s.exercise).join(', ')}`)
      : [`${reply.after.name}: ${reply.after.slots.map((s) => s.exercise).join(', ')}`];
  console.log(
    [
      `${name} ${took}`,
      reply.answer.summary,
      ...programs,
      ...reply.warnings.map((w) => `! ${w}`),
    ].join('\n  '),
  );
}

const args = process.argv.slice(2);
const { numbers, changes } = readOptions(args.length ? args : ['1']);
for (const n of numbers) {
  const t = numbered(REQUESTS, n);
  await send(`${n}. ${t.name}`, '/v1/programs', {
    id: crypto.randomUUID(),
    privacy: PRIVACY,
    person: personOf({ ...exampleData(), limits: t.limits ?? [] }),
    request: t.request,
  });
}
for (const n of changes) {
  const t = numbered(CHANGES, n);
  const data = { ...exampleData(), limits: t.limits ?? [] };
  await send(`c${n}. ${t.name}`, '/v1/changes', {
    id: crypto.randomUUID(),
    privacy: PRIVACY,
    person: personOf(data),
    request: t.request,
    programs: Object.values(data.programs),
  });
}
