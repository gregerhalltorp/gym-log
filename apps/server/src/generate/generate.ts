// The two flows, making programs and changing one: filter, ask, check, and ask once more if
// something was wrong. Who answers is up to the caller: `ask` is Claude's API on the server
// in the cloud, and Claude Code in the script.

import { programIn } from '@trana/core/data';
import type { ChangeAnswer, ChangeRequest, Generated, ProgramRequest } from '@trana/core/programs';
import type { Data, Program } from '@trana/core/types';
import { checkChange } from './change-check';
import { CHANGE_SYSTEM, changeMessage, changeSchema, readChanges } from './change-prompt';
import { check, type Report } from './check';
import { type Offer, offer } from './offer';
import { message, readAnswer, retryMessage, SYSTEM, schema } from './prompt';

export interface Question {
  system: string;
  message: string;
  schema: object;
}
/** Returns the parsed JSON answer; throws if there is none. */
export type Ask = (question: Question) => Promise<unknown>;

export interface Attempt<A = Generated> {
  answer: A | null;
  report: Report;
}
export interface Result<T extends Attempt<unknown> = Attempt> {
  /** The answer can be used: the last attempt has no errors. */
  ok: boolean;
  offered: Offer;
  /** One or two. */
  attempts: T[];
  /** The one that counts. */
  last: T;
}
export interface ChangeAttempt extends Attempt<ChangeAnswer> {
  /** The program as it would be. Undo is putting the old one back. */
  after: Program | null;
}

const ATTEMPTS = 2;
const WRONG_FORM: Report = {
  errors: ['The answer doesn’t have the form asked for.'],
  warnings: [],
};

async function askUntilRight<T extends Attempt<unknown>>(
  ask: Ask,
  question: Question,
  offered: Offer,
  judge: (raw: unknown) => T,
): Promise<Result<T>> {
  const attempts: T[] = [];
  let message = question.message;
  for (;;) {
    const raw = await ask({ ...question, message });
    const last = judge(raw);
    attempts.push(last);
    const ok = !last.report.errors.length;
    if (ok || attempts.length >= ATTEMPTS) return { ok, offered, attempts, last };
    message = retryMessage(question.message, raw, last.report.errors);
  }
}

/** New programs for a request. */
export function generate(
  data: Pick<Data, 'exercises' | 'limits'>,
  request: ProgramRequest,
  ask: Ask,
): Promise<Result> {
  const offered = offer(data, request);
  return askUntilRight(
    ask,
    { system: SYSTEM, message: message(request, offered), schema: schema(offered) },
    offered,
    (raw) => {
      const answer = readAnswer(raw);
      return { answer, report: answer ? check(data, request, offered, answer) : WRONG_FORM };
    },
  );
}

/** Changes to one program, which has to be in `data`. Nothing is saved: that's for the person to say. */
export function changeProgram(
  data: Pick<Data, 'exercises' | 'limits' | 'programs'>,
  request: ChangeRequest,
  ask: Ask,
): Promise<Result<ChangeAttempt>> {
  const offered = offer(data, request);
  const program = programIn(data, request.program);
  return askUntilRight(
    ask,
    {
      system: CHANGE_SYSTEM,
      message: changeMessage(data, request, offered),
      schema: changeSchema(program, offered),
    },
    offered,
    (raw) => {
      const answer = readChanges(raw);
      if (!answer) return { answer, report: WRONG_FORM, after: null };
      const { after, ...report } = checkChange(data, request, offered, answer);
      return { answer, report, after };
    },
  );
}
