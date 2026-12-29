// Firebase keeps the login: it swaps Google's proof for one of its own, and renews it. Two
// plain requests, so its library (bigger than the rest of the app) isn't needed.

export interface Login {
  email: string;
  refresh: string;
}
export interface Pass {
  token: string;
  expires: number;
}

/** The login isn't valid any more (or never was): log in again. Other errors: try later. */
export class LoginOver extends Error {}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

async function post(
  fetch: Fetch,
  url: string,
  type: string,
  body: string,
): Promise<Record<string, unknown>> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': type }, body });
  if (res.status === 400)
    throw new LoginOver(
      String(((await res.json()) as { error?: { message?: string } }).error?.message ?? res.status),
    );
  if (!res.ok) throw new Error(`Firebase: ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}
const pass = (token: unknown, seconds: unknown, now: number): Pass => ({
  token: String(token),
  expires: now + Number(seconds) * 1000,
});

export async function swap(
  fetch: Fetch,
  key: string,
  idToken: string,
  now: number,
): Promise<Login & { pass: Pass }> {
  const r = await post(
    fetch,
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${key}`,
    'application/json',
    JSON.stringify({
      postBody: new URLSearchParams({ id_token: idToken, providerId: 'google.com' }).toString(),
      requestUri: 'http://localhost',
      returnSecureToken: true,
    }),
  );
  if (!r.idToken || !r.refreshToken) throw new LoginOver('no login in the answer');
  return {
    email: String(r.email ?? ''),
    refresh: String(r.refreshToken),
    pass: pass(r.idToken, r.expiresIn, now),
  };
}

export async function renew(
  fetch: Fetch,
  key: string,
  refresh: string,
  now: number,
): Promise<{ refresh: string; pass: Pass }> {
  const r = await post(
    fetch,
    `https://securetoken.googleapis.com/v1/token?key=${key}`,
    'application/x-www-form-urlencoded',
    new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }).toString(),
  );
  return { refresh: String(r.refresh_token ?? refresh), pass: pass(r.id_token, r.expires_in, now) };
}
