import { expect, test } from 'bun:test';

test('without a key: swaps Google’s note for a pass, and uses that', () => {
  const p = Bun.spawnSync(['bun', `${import.meta.dir}/ask-keyless.ts`], {
    env: { ...process.env, ANTHROPIC_API_KEY: 'a-key-that-must-not-be-used' },
  });
  expect(p.stderr.toString()).toBe('');
  const { answers, used, seen } = JSON.parse(p.stdout.toString());
  expect(answers).toEqual([{ a: 1 }, { a: 1 }]);
  expect(used).toEqual(Array(2).fill({ model: 'claude-x', input: 7, output: 3 }));
  // One pass is enough for all of it.
  expect(seen.map((s: any) => s.path)).toEqual([
    '/v1/oauth/token',
    '/v1/models/claude-x',
    '/v1/messages',
    '/v1/messages',
  ]);
  expect(seen[0].body).toMatchObject({
    assertion: 'google-says-server',
    federation_rule_id: 'fdrl_1',
    organization_id: 'org',
    service_account_id: 'svac_1',
    workspace_id: 'wrkspc_1',
  });
  for (const s of seen.slice(1)) expect([s.auth, s.key]).toEqual(['Bearer pass', null]);
});
