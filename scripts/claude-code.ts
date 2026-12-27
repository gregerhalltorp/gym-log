// Asks Claude through Claude Code on this computer (`claude -p`), so it uses the plan you're
// logged in with and needs no API key.

import os from 'node:os';
import type { Ask } from '@features/generate';

/** The answer in what `claude -p --output-format json` prints; throws with its own words if there is none. */
export function readOutput(printed: string): unknown {
  let out: { is_error?: boolean; result?: unknown; structured_output?: unknown };
  try { out = JSON.parse(printed); } catch { throw new Error(`Claude Code didn't answer with JSON: ${printed.trim().slice(0, 300) || '(nothing)'}`); }
  if (out.is_error || out.structured_output == null) throw new Error(String(out.result || 'Claude Code gave no structured answer.'));
  return out.structured_output;
}

export function claudeCode(model: string): Ask {
  // With a key set, Claude Code can bill the API account instead of using the plan.
  const { ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, ...env } = process.env;
  return async ({ system, message, schema }) => {
    const command = ['claude', '-p', '--model', model, '--system-prompt', system, '--tools', '', '--setting-sources', '',
      '--no-session-persistence', '--output-format', 'json', '--json-schema', JSON.stringify(schema)];
    // Run from an empty-ish place, so this repo's CLAUDE.md doesn't end up in the question.
    const p = Bun.spawn(command, { cwd: os.tmpdir(), env, stdin: new Blob([message]), stdout: 'pipe', stderr: 'pipe' });
    const [printed, problems] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
    return readOutput(printed || problems);
  };
}
