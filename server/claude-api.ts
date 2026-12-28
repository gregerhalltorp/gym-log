// `ask` through the Claude API, with our own key.

import Anthropic from '@anthropic-ai/sdk';
import type { Ask } from '@features/generate';
import type { Usage } from './store';

/** Room for the thinking and the answer together. */
const MAX_TOKENS = 16_000;

/** How much it thinks before answering: less is faster and cheaper. Without it, the model's own default. */
export type Effort = 'low' | 'medium' | 'high';

export function claudeApi(apiKey: string, model: string, effort?: Effort): (used: (u: Usage) => void) => Ask {
  // The library tries again by itself when Claude is busy.
  const client = new Anthropic({ apiKey, timeout: 180_000, maxRetries: 2 });
  return used => async ({ system, message, schema }) => {
    const r = await client.messages.create({
      model, max_tokens: MAX_TOKENS, system, messages: [{ role: 'user', content: message }],
      output_config: { ...(effort ? { effort } : {}), format: { type: 'json_schema', schema: schema as Record<string, unknown> } },
    });
    used({ model, input: r.usage.input_tokens, output: r.usage.output_tokens });
    if (r.stop_reason !== 'end_turn') throw new Error(`stopped: ${r.stop_reason}`);
    return JSON.parse(r.content.map(c => (c.type === 'text' ? c.text : '')).join('')) as unknown;
  };
}
