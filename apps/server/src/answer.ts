// What all questions to Claude have in common: the privacy notice, never the same question
// twice, today's limits, keeping the result, counting what it cost, and the log.

import { type ChangeBody, type MakeBody, PRIVACY, type Reply } from '@trana/core/programs';
import type { Ask } from './generate';
import { stop } from './http/problem';
import type { LogLine, Setup, User } from './setup';
import type { Usage } from './store';

export interface Answered {
  reply: Reply;
  tries: number;
}

/** `work` is what differs: it gets an `ask` to put its question with, and gives the reply. */
export async function answer(
  { store, limits, log, now, ask }: Setup,
  user: User,
  kind: LogLine['kind'],
  question: Pick<MakeBody | ChangeBody, 'id' | 'privacy'>,
  work: (ask: Ask) => Promise<Answered>,
): Promise<Reply> {
  if (question.privacy !== PRIVACY) return stop('privacy', `version ${PRIVACY} has to be accepted`);
  const begun = await store.begin(user.id, question.id, limits, now());
  if (begun === 'too-many-today' || begun === 'busy-today') return stop(begun);
  if (begun !== 'new') return begun; // asked before

  const started = now();
  const used: Usage[] = [];
  let reply: Reply = { status: 'failed', reason: 'unavailable' };
  let tries = 0;
  let problem: string | undefined;
  try {
    const askAndCount = ask((u) => {
      used.push(u);
    });
    ({ reply, tries } = await work(askAndCount));
  } catch (e) {
    problem = e instanceof Error ? e.name : 'unknown'; // the message could quote the question
  }
  await store.finish(user.id, question.id, reply, now());
  for (const u of used) await store.addUsage(user.id, u, now());

  log({
    kind,
    status: reply.status === 'failed' ? reply.reason : reply.status,
    tries,
    warnings: reply.status === 'done' ? reply.warnings.length : 0,
    seconds: Math.round((now() - started) / 1000),
    input: used.reduce((n, u) => n + u.input, 0),
    output: used.reduce((n, u) => n + u.output, 0),
    ...(problem ? { problem } : {}),
  });
  return reply;
}
