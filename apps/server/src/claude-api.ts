// `ask` through the Claude API. In the cloud there's no key: Google vouches for the server,
// and Claude's API gives it a pass that lasts ten minutes (docs/google-cloud.md).

import Anthropic from '@anthropic-ai/sdk';
import { oidcFederationProvider } from '@anthropic-ai/sdk/lib/credentials/oidc-federation';
import type { Ask } from './generate';
import type { Usage } from './store';

/** Room for the thinking and the answer together. */
const MAX_TOKENS = 16_000;

/** How much it thinks before answering: less is faster and cheaper. Without it, the model's own default. */
export type Effort = 'low' | 'medium' | 'high';

/** What the Claude Console made: who the server is there, and which rule lets it in. */
export interface Federation {
  organization: string;
  workspace: string;
  account: string;
  rule: string;
}

/** Google's signed note saying which account this is. Only answers inside Google Cloud. */
export async function googleIdentity(): Promise<string> {
  const res = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?audience=https://api.anthropic.com&format=full',
    { headers: { 'metadata-flavor': 'Google' } },
  );
  if (!res.ok) throw new Error(`Google gave no identity: ${res.status}`);
  return res.text();
}

export interface Claude {
  ask: (used: (u: Usage) => void) => Ask;
  /** Throws if Claude can't be reached. Costs nothing. */
  check: () => Promise<unknown>;
}

export function claudeApi(
  login: { apiKey: string } | { federation: Federation; identity: () => Promise<string> },
  model: string,
  effort?: Effort,
  baseURL = 'https://api.anthropic.com',
): Claude {
  const access =
    'apiKey' in login
      ? { apiKey: login.apiKey }
      : {
          credentials: oidcFederationProvider({
            identityTokenProvider: login.identity,
            baseURL,
            fetch,
            organizationId: login.federation.organization,
            workspaceId: login.federation.workspace,
            serviceAccountId: login.federation.account,
            federationRuleId: login.federation.rule,
          }),
        };
  // The library tries again by itself when Claude is busy, and renews the pass.
  const client = new Anthropic({ ...access, baseURL, timeout: 120_000, maxRetries: 1 });
  const ask =
    (used: (u: Usage) => void): Ask =>
    async ({ system, message, schema }) => {
      const r = await client.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        system,
        messages: [{ role: 'user', content: message }],
        output_config: {
          ...(effort ? { effort } : {}),
          format: { type: 'json_schema', schema: schema as Record<string, unknown> },
        },
      });
      used({ model, input: r.usage.input_tokens, output: r.usage.output_tokens });
      if (r.stop_reason !== 'end_turn') throw new Error(`stopped: ${r.stop_reason}`);
      return JSON.parse(
        r.content.map((c) => (c.type === 'text' ? c.text : '')).join(''),
      ) as unknown;
    };
  return { ask, check: () => client.models.retrieve(model) };
}
