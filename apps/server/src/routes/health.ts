// GET /health: can the server reach what it needs? Open to anyone, so it doesn't look more
// often than once a minute. A release waits for it before the new server takes over.

import { Hono } from 'hono';
import type { Setup } from '../setup';

const CHECK_EVERY = 60_000;

export function health({ checks, now }: Setup) {
  let last: { at: number; result: Promise<Record<string, string>> } | undefined;

  /** 'ok' or the kind of error, for each thing it needs. */
  const look = async (): Promise<Record<string, string>> =>
    Object.fromEntries(
      await Promise.all(
        Object.entries(checks).map(async ([name, check]) => {
          try {
            await check();
            return [name, 'ok'];
          } catch (e) {
            console.error(`${name} can't be reached:`, e); // no person is involved, so the message is safe to log
            return [name, e instanceof Error ? e.name : 'unknown'];
          }
        }),
      ),
    );

  return new Hono().get('/', async (c) => {
    if (!last || now() - last.at > CHECK_EVERY) last = { at: now(), result: look() };
    const result = await last.result;
    return c.json(result, Object.values(result).every((r) => r === 'ok') ? 200 : 503);
  });
}
