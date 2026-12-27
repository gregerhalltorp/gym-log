// The whole flow: filter, ask, check, and ask once more if something was wrong. Who answers
// is up to the caller: `ask` calls Claude Code in the script, and will call our server in the app.

import type { Data } from '@shared/types';
import { check, type Report } from './check';
import { offer, type Offer } from './offer';
import { message, readAnswer, retryMessage, schema, SYSTEM } from './prompt';
import type { Generated, ProgramRequest } from './request';

export interface Question { system: string; message: string; schema: object }
/** Returns the parsed JSON answer; throws if there is none. */
export type Ask = (question: Question) => Promise<unknown>;

export interface Attempt { answer: Generated | null; report: Report }
export interface Result {
  /** The answer can be used: the last attempt has no errors. */
  ok: boolean;
  offered: Offer;
  /** One or two; the last one counts. */
  attempts: Attempt[];
}

const ATTEMPTS = 2;

export async function generate(data: Pick<Data, 'exercises' | 'limits'>, request: ProgramRequest, ask: Ask): Promise<Result> {
  const offered = offer(data, request), first = message(request, offered), attempts: Attempt[] = [];
  const question = { system: SYSTEM, schema: schema(offered) };
  let next = first;
  while (attempts.length < ATTEMPTS) {
    const raw = await ask({ ...question, message: next }), answer = readAnswer(raw);
    const report = answer ? check(data, request, offered, answer) : { errors: ['The answer doesn’t have the form asked for.'], warnings: [] };
    attempts.push({ answer, report });
    if (!report.errors.length) return { ok: true, offered, attempts };
    next = retryMessage(first, raw, report.errors);
  }
  return { ok: false, offered, attempts };
}
