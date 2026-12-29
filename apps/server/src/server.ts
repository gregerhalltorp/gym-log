// The server: who's asking, are they allowed, is it in our form, and then the same program
// generation as in scripts/. Everything it depends on comes in as a parameter, so it runs the
// same in a test, on a computer and in the cloud.

import { PRIVACY, dataOf, type ChangeBody, type MakeBody, type Me, type Problem, type Reply } from '@trana/core/programs';
import { changeProgram, generate, type Ask } from './generate';
import { BadBody, readChange, readMake } from './read-body';
import type { Limits, Store, Usage } from './store';

export interface User { id: string; email: string }
/** Who a token belongs to; null if it isn't valid. */
export type Auth = (token: string) => Promise<User | null>;

/** What's logged. Never what someone asked for or answered: that can be about their health. */
export interface LogLine { kind: 'programs' | 'change'; status: string; tries: number; warnings: number; seconds: number; input: number; output: number; problem?: string }

export interface Setup {
  auth: Auth;
  /** Who may use it, by e-mail address in small letters. */
  invited: readonly string[];
  store: Store;
  /** An `ask` that reports what it used. */
  ask: (used: (u: Usage) => void) => Ask;
  limits: Limits;
  /** The addresses the app is served from. */
  origins: readonly string[];
  log?: (line: LogLine) => void;
  /** Can it reach what it needs? For /health. Each throws if not. */
  checks?: Record<string, () => Promise<unknown>>;
  now?: () => number;
}

export const MAX_BODY = 300_000;
/** /health is open to anyone, so it doesn't look more often than this. */
const CHECK_EVERY = 60_000;
const STATUS: Record<Problem['error'], number> = { login: 401, 'not-invited': 403, privacy: 403, 'bad-request': 400, 'too-many-today': 429, 'busy-today': 503, 'not-found': 404, broken: 500 };

/** An answer other than a Reply. */
class Stop extends Error { constructor(readonly problem: Problem) { super(problem.error); } }
const stop = (error: Problem['error'], detail?: string): never => { throw new Stop({ error, ...(detail ? { detail } : {}) }); };

export function createServer(setup: Setup): (req: Request) => Promise<Response> {
  const { auth, invited, store, limits, origins, log = () => {}, checks = {}, now = Date.now } = setup;

  let checked: { at: number; result: Promise<Record<string, string>> } | undefined;
  /** 'ok' or the kind of error, for each thing it needs. */
  const health = (): Promise<Record<string, string>> => {
    if (!checked || now() - checked.at > CHECK_EVERY) {
      checked = { at: now(), result: Promise.all(Object.entries(checks).map(async ([name, check]) => {
        try { await check(); return [name, 'ok']; } catch (e) {
          console.error(`${name} can't be reached:`, e); // no person is involved, so the message is safe to log
          return [name, e instanceof Error ? e.name : 'unknown'];
        }
      })).then(Object.fromEntries) };
    }
    return checked.result;
  };

  async function whoIs(req: Request): Promise<User> {
    const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1], user = token ? await auth(token) : null;
    if (!user) return stop('login');
    return invited.includes(user.email.toLowerCase()) ? user : stop('not-invited');
  }

  async function body(req: Request): Promise<unknown> {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return stop('bad-request', 'too large');
    try { return JSON.parse(raw); } catch { return stop('bad-request', 'not JSON'); }
  }

  async function answer(user: User, kind: LogLine['kind'], input: MakeBody | ChangeBody, work: (ask: Ask) => Promise<{ reply: Reply; tries: number }>): Promise<Reply> {
    if (input.privacy !== PRIVACY) return stop('privacy', `version ${PRIVACY} has to be accepted`);
    const begun = await store.begin(user.id, input.id, limits, now());
    if (begun === 'too-many-today' || begun === 'busy-today') return stop(begun);
    if (begun !== 'new') return begun;

    const started = now(), used: Usage[] = [];
    let reply: Reply = { status: 'failed', reason: 'unavailable' }, tries = 0, problem: string | undefined;
    try {
      ({ reply, tries } = await work(setup.ask(u => { used.push(u); })));
    } catch (e) {
      problem = e instanceof Error ? e.name : 'unknown'; // the message could quote the question
    }
    await store.finish(user.id, input.id, reply, now());
    for (const u of used) await store.addUsage(user.id, u, now());
    log({
      kind, status: reply.status === 'failed' ? reply.reason : reply.status, tries, warnings: reply.status === 'done' ? reply.warnings.length : 0,
      seconds: Math.round((now() - started) / 1000), input: used.reduce((n, u) => n + u.input, 0), output: used.reduce((n, u) => n + u.output, 0), ...(problem ? { problem } : {}),
    });
    return reply;
  }

  const make = (user: User, b: MakeBody) => answer(user, 'programs', b, async ask => {
    const { ok, attempts } = await generate(dataOf(b.person), b.request, ask), { answer: a, report } = attempts[attempts.length - 1]!;
    return { tries: attempts.length, reply: ok && a ? { status: 'done', kind: 'programs', answer: a, warnings: report.warnings } : { status: 'failed', reason: 'unusable' } };
  });
  const change = (user: User, b: ChangeBody) => answer(user, 'change', b, async ask => {
    const data = dataOf(b.person);
    for (const p of b.programs) data.programs[p.id] = p;
    const { ok, attempts } = await changeProgram(data, b.request, ask), { answer: a, after, report } = attempts[attempts.length - 1]!;
    return { tries: attempts.length, reply: ok && a && after ? { status: 'done', kind: 'change', answer: a, after, warnings: report.warnings } : { status: 'failed', reason: 'unusable' } };
  });

  async function route(req: Request): Promise<Reply | Me> {
    const { pathname } = new URL(req.url), user = await whoIs(req);
    if (req.method === 'GET' && pathname === '/v1/me') return { email: user.email };
    if (req.method === 'POST' && pathname === '/v1/programs') return make(user, readMake(await body(req), 'body'));
    if (req.method === 'POST' && pathname === '/v1/changes') return change(user, readChange(await body(req), 'body'));
    const id = /^\/v1\/results\/([^/]+)$/.exec(pathname)?.[1];
    if (req.method === 'GET' && id) return (await store.result(user.id, id, now())) ?? stop('not-found');
    return stop('not-found');
  }

  return async req => {
    const origin = req.headers.get('origin') ?? '', headers = new Headers({ 'cache-control': 'no-store', vary: 'Origin' });
    if (origins.includes(origin)) headers.set('access-control-allow-origin', origin);
    if (req.method === 'OPTIONS') {
      headers.set('access-control-allow-methods', 'GET, POST');
      headers.set('access-control-allow-headers', 'authorization, content-type');
      headers.set('access-control-max-age', '86400');
      return new Response(null, { status: 204, headers });
    }
    if (new URL(req.url).pathname === '/health') {
      const result = await health();
      return Response.json(result, { status: Object.values(result).every(r => r === 'ok') ? 200 : 503, headers });
    }
    try {
      return Response.json(await route(req), { headers });
    } catch (e) {
      const problem: Problem = e instanceof Stop ? e.problem : e instanceof BadBody ? { error: 'bad-request', detail: e.message } : { error: 'broken' };
      if (problem.error === 'broken') console.error('broken:', e instanceof Error ? e.name : e);
      return Response.json(problem, { status: STATUS[problem.error], headers });
    }
  };
}
