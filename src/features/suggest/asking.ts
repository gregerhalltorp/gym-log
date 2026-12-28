// Asking for programs, and waiting for the answer. The question has an id and is kept on the
// device, so it survives a lost connection, a locked phone or the app being closed: asking
// again with the same id gives the same answer, and isn't counted twice (docs/cloud.md).

import { createSignal } from 'solid-js';
import { PRIVACY, type Generated, type MakeBody, type Person, type Problem, type ProgramRequest, type Reply } from '@features/generate';
import type { Form } from './form';

const KEY = 'trana.suggest', AGAIN = 3000;
/** Without an answer after this long, stop trying. */
export const PATIENCE = 5 * 60_000;

export interface Suggestion { request: ProgramRequest; answer: Generated }
interface Question { id: string; request: ProgramRequest; since: number }
/** What's kept on the device. */
interface Box { form?: Form; asked?: Question; suggestion?: Suggestion }

export interface AskingDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  send: (path: string, body: unknown) => Promise<{ status: number; answer: unknown } | null>;
  person: () => Person;
  now: () => number;
  newId: () => string;
  wait: (ms: number) => Promise<void>;
  /** An answer came. */
  onAnswer: () => void;
}

const PROBLEMS: Partial<Record<Problem['error'], string>> = {
  login: 'You’ve been logged out. Log in and try again.',
  'not-invited': 'This account isn’t invited to make programs yet.',
  'too-many-today': 'That was today’s last one for you. Try again tomorrow.',
  'busy-today': 'Everybody’s share for today is used up. Try again tomorrow.',
};
const OTHER = 'Something went wrong. Try again in a while.';

export function createAsking(d: AskingDeps) {
  const box: Box = (() => { try { return (JSON.parse(d.storage.getItem(KEY) ?? 'null') as Box | null) ?? {}; } catch { return {}; } })();
  const [suggestion, setSuggestion] = createSignal<Suggestion | null>(box.suggestion ?? null);
  const [waiting, setWaiting] = createSignal<ProgramRequest | null>(null);
  const [problem, setProblem] = createSignal('');
  /** Goes up when a question is cancelled or replaced, so an old answer isn't taken for the new one's. */
  let turn = 0;

  function keep(change: Partial<Box>): void {
    Object.assign(box, change);
    try { d.storage.setItem(KEY, JSON.stringify(box)); } catch { /* this visit only */ }
  }
  function stop(text: string): void { keep({ asked: undefined }); setWaiting(null); setProblem(text); }

  async function run(q: Question): Promise<void> {
    const mine = ++turn;
    setWaiting(() => q.request);
    setProblem('');
    while (d.now() - q.since < PATIENCE) {
      try {
        const body: MakeBody = { id: q.id, privacy: PRIVACY, person: d.person(), request: q.request }, r = await d.send('/v1/programs', body);
        if (turn !== mine) return;
        if (!r) return stop(PROBLEMS.login!);
        if (r.status !== 200) return stop(PROBLEMS[(r.answer as Problem).error] ?? OTHER);
        const reply = r.answer as Reply;
        if (reply.status === 'done' && reply.kind === 'programs') {
          const s = { request: q.request, answer: reply.answer };
          keep({ asked: undefined, suggestion: s });
          setWaiting(null);
          setSuggestion(() => s);
          return d.onAnswer();
        }
        if (reply.status === 'failed') return stop(reply.reason === 'unusable' ? 'Claude didn’t manage to put together a week that fits. Change something and try again.' : 'Claude didn’t answer. Try again in a while.');
      } catch { if (turn !== mine) return; /* no connection: try again below */ }
      await d.wait(AGAIN);
      if (turn !== mine) return;
    }
    stop('No answer. Check your connection and try again.');
  }

  function ask(request: ProgramRequest): Promise<void> {
    const asked = { id: d.newId(), request, since: d.now() };
    keep({ asked });
    return run(asked);
  }

  return {
    suggestion, waiting, problem,
    form: (): Form | undefined => box.form,
    keepForm: (form: Form) => keep({ form }),
    ask,
    /** The same again, but different. */
    askAgain(comment: string): Promise<void> {
      const s = suggestion();
      return s ? ask({ ...s.request, again: { programs: s.answer.programs, comment } }) : Promise.resolve();
    },
    /** When the app starts: carry on waiting for an answer from before. */
    resume(): Promise<void> {
      const q = box.asked;
      if (!q) return Promise.resolve();
      if (d.now() - q.since < PATIENCE) return run(q);
      // It has been a while. The answer is most likely ready, so ask once more before giving up.
      return run({ ...q, since: d.now() - PATIENCE + 4 * AGAIN });
    },
    cancel(): void { turn++; stop(''); },
    discard(): void { keep({ suggestion: undefined }); setSuggestion(null); },
  };
}
export type Asking = ReturnType<typeof createAsking>;
