// Who the server is, according to Google. Only answers inside Google Cloud, so there are no
// keys to keep or lose.

async function ask(what: string): Promise<Response> {
  const res = await fetch(
    `http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/${what}`,
    { headers: { 'metadata-flavor': 'Google' } },
  );
  if (!res.ok) throw new Error(`Google doesn't say who the server is: ${res.status}`);
  return res;
}

/** A signed note saying which account this is, for Claude's API. */
export const googleIdentity = async (): Promise<string> =>
  (await ask('identity?audience=https://api.anthropic.com&format=full')).text();

/** A pass for Google's own services, with what the server's account may do (infra/identities.tf). */
export const accessToken = async (): Promise<string> =>
  ((await (await ask('token')).json()) as { access_token: string }).access_token;
