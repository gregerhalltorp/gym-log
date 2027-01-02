// Asking the server for something, and waiting for the answer. Two things can be asked for:
// new programs, and a change to one. The question has an id and is kept on the
// device, so it survives a lost connection, a locked phone or the app being closed: asking
// again with the same id gives the same answer, and isn't counted twice (docs/cloud.md).

import type { Api } from '@features/account';
import type { Problem, Reply, Worked } from '@trana/api';
import type { ChangeAnswer, ChangeRequest, Generated, ProgramRequest } from '@trana/core/programs';
import type { Program } from '@trana/core/types';
import { createSignal } from 'solid-js';
import type { Form } from './form';

const AGAIN = 3000;
/** Without an answer after this long, stop trying. */
export const PATIENCE = 5 * 60_000;

/** An answer, and what it's an answer to. */
export interface Suggested<Q, A> {
  request: Q;
  answer: A;
}
interface Question<Q> {
  id: string;
  request: Q;
  since: number;
}
/** What's kept on the device. */
interface Box<Q, A, F> {
  form?: F;
  asked?: Question<Q>;
  suggestion?: Suggested<Q, A>;
}

/** What goes with every question. */
interface Asker {
  id: string;
  /** The catalogue version this app has. */
  catalogue: number;
}
/** Something that can be asked for: Q is the question, A the answer, F what's filled in on screen. */
export interface Kind<Q, A> {
  /** Where it's kept on the device. */
  key: string;
  send: (api: Api, from: Asker, q: Q) => Promise<{ data?: Reply; error?: Problem }>;
  read: (r: Reply) => A | null;
  /** When Claude's answers couldn't be used. */
  unusable: string;
}

export interface AskingDeps<Q> {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  api: Api;
  /**
   * Get everything it builds on to the server first: it reads that from the account. True when
   * it's there, false to try again in a while, or in words why it can't be asked.
   */
  ready: (request: Q) => Promise<boolean | string>;
  catalogue: () => number;
  now: () => number;
  newId: () => string;
  wait: (ms: number) => Promise<void>;
  /** An answer came, to this question. */
  onAnswer: (request: Q) => void;
}

export const PROBLEMS: Partial<Record<Problem['error'], string>> = {
  'update-needed': 'This version of the app is too old. Restart it, and try again.',
  login: 'You’ve been logged out. Log in and try again.',
  'not-invited': 'This account isn’t invited to make programs yet.',
  'too-many-today': 'That was today’s last one for you. Try again tomorrow.',
  'not-found': 'This program isn’t saved with your account, so it can’t be changed this way.',
  'busy-today': 'Everybody’s share for today is used up. Try again tomorrow.',
};
export const OTHER = 'Something went wrong. Try again in a while.';

export function createAsking<Q, A, F>(d: AskingDeps<Q>, kind: Kind<Q, A>) {
  type Kept = Box<Q, A, F>;
  const box: Kept = (() => {
    try {
      return (JSON.parse(d.storage.getItem(kind.key) ?? 'null') as Kept | null) ?? {};
    } catch {
      return {};
    }
  })();
  const [suggestion, setSuggestion] = createSignal<Suggested<Q, A> | null>(box.suggestion ?? null);
  const [waiting, setWaiting] = createSignal<{ request: Q } | null>(null);
  const [problem, setProblem] = createSignal('');
  /** Goes up when a question is cancelled or replaced, so an old answer isn't taken for the new one's. */
  let turn = 0;

  function keep(change: Partial<Kept>): void {
    Object.assign(box, change);
    try {
      d.storage.setItem(kind.key, JSON.stringify(box));
    } catch {
      /* this visit only */
    }
  }
  function stop(text: string): void {
    keep({ asked: undefined });
    setWaiting(null);
    setProblem(text);
  }

  async function run(q: Question<Q>): Promise<void> {
    const mine = ++turn;
    setWaiting(() => ({ request: q.request }));
    setProblem('');
    let ready = false;
    while (d.now() - q.since < PATIENCE) {
      try {
        if (!ready) {
          const is = await d.ready(q.request);
          if (turn !== mine) return;
          if (typeof is === 'string') return stop(is);
          if (!is) throw new Error('not now');
          ready = true;
        }
        const from = { id: q.id, catalogue: d.catalogue() };
        const { data: reply, error } = await kind.send(d.api, from, q.request);
        if (turn !== mine) return;
        if (!reply) return stop((error && PROBLEMS[error.error]) ?? OTHER);
        const answer = kind.read(reply);
        if (answer) {
          const s = { request: q.request, answer };
          keep({ asked: undefined, suggestion: s });
          setWaiting(null);
          setSuggestion(() => s);
          return d.onAnswer(q.request);
        }
        if (reply.status === 'failed')
          return stop(
            reply.reason === 'unusable'
              ? kind.unusable
              : 'Claude didn’t answer. Try again in a while.',
          );
      } catch {
        if (turn !== mine) return; /* no connection, or not ready: try again below */
      }
      await d.wait(AGAIN);
      if (turn !== mine) return;
    }
    stop('No answer. Check your connection and try again.');
  }

  function ask(request: Q): Promise<void> {
    const asked = { id: d.newId(), request, since: d.now() };
    keep({ asked });
    return run(asked);
  }

  return {
    suggestion,
    waiting,
    problem,
    form: (): F | undefined => box.form,
    keepForm: (form: F) => keep({ form }),
    ask,
    /** When the app starts: carry on waiting for an answer from before. */
    resume(): Promise<void> {
      const q = box.asked;
      if (!q) return Promise.resolve();
      if (d.now() - q.since < PATIENCE) return run(q);
      // It has been a while. The answer is most likely ready, so ask once more before giving up.
      return run({ ...q, since: d.now() - PATIENCE + 4 * AGAIN });
    },
    cancel(): void {
      turn++;
      stop('');
    },
    discard(): void {
      keep({ suggestion: undefined });
      setSuggestion(null);
    },
  };
}
type Asking<Q, A, F> = ReturnType<typeof createAsking<Q, A, F>>;

// New programs

/** The server works out the rest; a suggestion kept since before it did doesn't have it. */
export interface Programs extends Generated {
  /** About how long each program takes. */
  minutes?: number[];
  worked?: Worked;
}
export type Suggestion = Suggested<ProgramRequest, Programs>;
export type ProgramAsking = Asking<ProgramRequest, Programs, Form>;
export const askForPrograms = (d: AskingDeps<ProgramRequest>): ProgramAsking =>
  createAsking(d, {
    key: 'trana.suggest',
    send: (api, from, request) => api.POST('/v1/suggestions', { body: { ...from, request } }),
    read: (r) =>
      r.status === 'done' && r.kind === 'programs'
        ? { ...r.answer, minutes: r.minutes, worked: r.worked }
        : null,
    unusable:
      'Claude didn’t manage to put together a week that fits. Change something and try again.',
  });
/** The same question again, with what should be different. */
export const again = ({ request, answer }: Suggestion, comment: string): ProgramRequest => ({
  ...request,
  again: { programs: answer.programs, comment },
});

// A change to one program

/** `was`: the program when it was asked. It isn't sent, but shows what the change would do. */
export interface ChangeQuestion {
  request: ChangeRequest;
  was: Program;
}
export interface Changed {
  answer: ChangeAnswer;
  after: Program;
  minutes?: { before: number; after: number };
}
export type SuggestedChange = Suggested<ChangeQuestion, Changed>;
export interface WishForm {
  program: string;
  wish: string;
}
export type ChangeAsking = Asking<ChangeQuestion, Changed, WishForm>;
export const askForChange = (d: AskingDeps<ChangeQuestion>): ChangeAsking =>
  createAsking(d, {
    key: 'trana.change',
    send: (api, from, q) => api.POST('/v1/changes', { body: { ...from, request: q.request } }),
    read: (r) =>
      r.status === 'done' && r.kind === 'change'
        ? { answer: r.answer, after: r.after, minutes: r.minutes }
        : null,
    unusable:
      'Claude didn’t manage to make a change that fits. Say it in another way and try again.',
  });
