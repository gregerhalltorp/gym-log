// /v1/programs: your programs. The rules are in programs/programs.ts.

import { createRoute, z } from '@hono/zod-openapi';
import { PRIVACY_KEEPING } from '@trana/core/programs';
import type { Program } from '@trana/core/types';
import { gives, givesSaved, LOGIN, newRoutes, sameAsBefore, takes } from '../api/routes';
import {
  EditedProgram,
  Id,
  NewPrograms,
  ProgramIds,
  Programs,
  type StoredRecord,
} from '../api/schemas';
import { stop } from '../http/problem';
import { dataFrom } from '../person';
import * as P from '../programs/programs';
import type { Kind } from '../records/rules';
import { fromSaved } from '../saved';
import type { Setup } from '../setup';

const one = z.object({ program: Id });
const saved = gives(ProgramIds, 'Saved');

const list = createRoute({
  method: 'get',
  path: '/',
  operationId: 'getPrograms',
  security: LOGIN,
  responses: givesSaved(Programs, 'Your programs'),
});
const create = createRoute({
  method: 'post',
  path: '/',
  operationId: 'createPrograms',
  security: LOGIN,
  request: takes(NewPrograms),
  responses: saved,
});
const edit = createRoute({
  method: 'put',
  path: '/{program}',
  operationId: 'saveProgram',
  security: LOGIN,
  request: { params: one, ...takes(EditedProgram) },
  responses: saved,
});
const archive = createRoute({
  method: 'put',
  path: '/{program}/archived',
  operationId: 'archiveProgram',
  security: LOGIN,
  request: { params: one, ...takes(z.object({ archived: z.boolean() })) },
  responses: saved,
});
const settle = createRoute({
  method: 'delete',
  path: '/{program}/previous',
  operationId: 'settleProgram',
  description: 'Done with the last change that was asked for: go back to how it was, or keep it',
  security: LOGIN,
  request: { params: one, query: z.object({ back: z.enum(['true', 'false']) }) },
  responses: saved,
});
const remove = createRoute({
  method: 'delete',
  path: '/{program}',
  operationId: 'deleteProgram',
  description: 'Only one without workouts',
  security: LOGIN,
  request: { params: one },
  responses: saved,
});

export function programs(setup: Setup) {
  const routes = newRoutes();
  const { records, now } = setup;

  async function read(user: string, more: Kind[] = []) {
    const found = (await records.read(user, ['program', 'settings', ...more])) ?? stop('login');
    const said = found.find((r) => r.kind === 'settings')?.data.privacy?.version ?? 0;
    if (said < PRIVACY_KEEPING) stop('privacy', `version ${PRIVACY_KEEPING} has to be accepted`);
    const own = P.ownPrograms(found);
    return { found, own, get: (id: string) => own.get(id) ?? stop('not-found') };
  }
  /** All or nothing isn't promised: whoever changed one of them at the same moment wins. */
  async function save(
    user: string,
    programs: { id: string; data: Program | null }[],
    own: P.OwnPrograms,
  ): Promise<{ programs: string[] }> {
    const changes = programs.map(({ id, data }) => ({
      kind: 'program' as const,
      id,
      base: own.get(id)?.version ?? 0,
      data,
    }));
    const { results } = (await records.save(user, changes, now())) ?? stop('login');
    if (results.some((r) => !r.saved)) stop('changed');
    return { programs: programs.map((p) => p.id) };
  }
  const whole = (p: Program) => ({ id: p.id, data: p });
  function check(
    slots: Parameters<typeof P.unknownExercise>[0],
    found: StoredRecord[],
    before?: Program,
  ): void {
    const unknown = P.unknownExercise(slots, dataFrom(found).exercises, before);
    if (unknown) stop('bad-request', `there is no exercise "${unknown}"`);
  }

  routes.openapi(list, async (c) => {
    const answer = await fromSaved(c, setup, ['program', 'session'], (data, found) =>
      P.listed(P.ownPrograms(found), data.sessions),
    );
    return answer ? c.json(answer, 200) : sameAsBefore(c);
  });
  routes.openapi(create, async (c) => {
    const user = c.get('user').id;
    const asked = c.req.valid('json');
    const { found, own } = await read(user, ['exercise']);
    for (const p of asked.programs) check(p.slots, found);
    const { fresh, archived } = P.create(own, P.takenIds(found), asked);
    await save(user, [...fresh, ...archived].map(whole), own);
    return c.json({ programs: fresh.map((p) => p.id) }, 200);
  });
  routes.openapi(edit, async (c) => {
    const user = c.get('user').id;
    const asked = c.req.valid('json');
    const { found, own, get } = await read(user, ['exercise']);
    const { version, program } = get(c.req.valid('param').program);
    if (version !== asked.version) stop('changed');
    check(asked.slots, found, program);
    return c.json(await save(user, [whole(P.edit(program, asked, now()))], own), 200);
  });
  routes.openapi(archive, async (c) => {
    const user = c.get('user').id;
    const { own, get } = await read(user);
    const { program } = get(c.req.valid('param').program);
    const { archived } = c.req.valid('json');
    return c.json(await save(user, [whole({ ...program, archived })], own), 200);
  });
  routes.openapi(settle, async (c) => {
    const user = c.get('user').id;
    const { own, get } = await read(user);
    const { program } = get(c.req.valid('param').program);
    const back = c.req.valid('query').back === 'true';
    return c.json(await save(user, [whole(P.settle(program, back))], own), 200);
  });
  routes.openapi(remove, async (c) => {
    const user = c.get('user').id;
    const { found, own, get } = await read(user, ['session']);
    const { id } = get(c.req.valid('param').program).program;
    if (found.some((r) => r.kind === 'session' && r.data?.program === id))
      stop('bad-request', 'there are workouts of it: archive it');
    return c.json(await save(user, [{ id, data: null }], own), 200);
  });

  return routes;
}
