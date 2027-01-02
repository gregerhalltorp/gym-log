// Send test requests to the server on this computer (bun run server), the way the app will.
//
//   bun run try-server 15 c2

import { PRIVACY } from '@trana/core/programs';
import { exampleData } from '@trana/core/testing';
import type { Data } from '@trana/core/types';
import type { ChangeBody, MakeBody, Problem, Records, Reply } from '../src/api/schemas';
import { API } from '../src/api/versions';
import { APP_HEADER } from '../src/http/app-version';
import { asRecords } from './as-records';
import { readOptions } from './generate';
import { CHANGES, numbered, REQUESTS } from './requests';

const url = process.env.SERVER ?? 'http://localhost:8080';

const headers = {
  authorization: 'Bearer dev',
  'content-type': 'application/json',
  [APP_HEADER]: `try/dev api/${API}`,
};

/** Save it with the account, in place of what's there: the server reads it from that. */
async function saveAs(data: Data): Promise<void> {
  const there = (await (await fetch(`${url}/v1/records`, { headers })).json()) as Records;
  const versions = new Map(there.records.map((r) => [`${r.kind} ${r.id}`, r.version]));
  const wanted = asRecords(data);
  const ids = new Set(wanted.map((r) => `${r.kind} ${r.id}`));
  const gone = there.records
    .filter((r) => r.data && r.kind !== 'settings' && !ids.has(`${r.kind} ${r.id}`))
    .map((r) => ({ kind: r.kind, id: r.id, data: null }));
  const changes = [...wanted, ...gone].map((r) => ({
    ...r,
    base: versions.get(`${r.kind} ${r.id}`) ?? 0,
  }));
  const res = await fetch(`${url}/v1/records`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ privacy: PRIVACY, changes }),
  });
  if (!res.ok) throw new Error(`Couldn't save: ${await res.text()}`);
}

async function send(name: string, path: string, body: MakeBody | ChangeBody): Promise<void> {
  const started = Date.now();
  const res = await fetch(url + path, {
    method: 'POST',
    headers,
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
  await saveAs({ ...exampleData(), limits: t.limits ?? [] });
  await send(`${n}. ${t.name}`, '/v1/suggestions', {
    id: crypto.randomUUID(),
    request: t.request,
  });
}
for (const n of changes) {
  const t = numbered(CHANGES, n);
  await saveAs({ ...exampleData(), limits: t.limits ?? [] });
  await send(`c${n}. ${t.name}`, '/v1/changes', {
    id: crypto.randomUUID(),
    request: t.request,
  });
}
