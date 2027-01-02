// The latest from a made-up server, for screens that show it.

import { createLatest, type Latest } from '@features/latest';
import { fakeApi } from './fake-api';

export interface FakeLatest {
  latest: Latest;
  /** Every question, as path and query. */
  asked: string[];
  /** While this isn't done, there's no answer. */
  wait: Promise<void> | null;
  /** 'offline', or what the server answers. */
  answer: (
    path: string,
    body: unknown,
    method: string,
  ) => 'offline' | [status: number, json: unknown];
}
export function fakeLatest(answer: FakeLatest['answer']): FakeLatest {
  const kept = new Map<string, string>();
  const f: FakeLatest = {
    asked: [],
    wait: null,
    answer,
    latest: createLatest({
      api: fakeApi((path, body, query, method) => {
        f.asked.push(path + query);
        const a = f.answer(path + query, body, method);
        if (a === 'offline') throw new TypeError('offline');
        return a;
      }),
      email: () => 'me@example.com',
      storage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
      sendAll: async () => {
        await f.wait;
        return { is: 'sent', refused: [] };
      },
      now: Date.now,
    }),
  };
  return f;
}
/** Let an answer come and be shown. */
export async function answered(flush: () => void): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await Bun.sleep(1);
    flush();
  }
}
