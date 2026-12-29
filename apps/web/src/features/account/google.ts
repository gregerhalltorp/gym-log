// Google's login page, and what it sends us back with. Pure.
//
// The page goes to Google and comes back, instead of opening a popup: popups don't work in
// an installed app. Google puts its answer after the # in our address.

/** `back`: where in the app to return to. */
export interface Question {
  state: string;
  nonce: string;
  back?: string;
}

/** The address Google sends people back to; it has to be on the list in Google Cloud, exactly. */
export const returnAddress = (origin: string, path: string): string =>
  origin + path.replace(/[^/]*$/, '');

export function loginPage(client: string, back: string, { state, nonce }: Question): string {
  const q = new URLSearchParams({
    client_id: client,
    redirect_uri: back,
    response_type: 'id_token',
    scope: 'openid email',
    state,
    nonce,
    prompt: 'select_account', // so another account can be chosen after logging out
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type Answer = { state: string; idToken: string } | { state: string; error: string };

/** Google's answer in the part after the #, or null if it's one of our own addresses. */
export function readAnswer(hash: string): Answer | null {
  if (hash.startsWith('#/')) return null;
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const state = q.get('state');
  const idToken = q.get('id_token');
  const error = q.get('error');
  if (!state) return null;
  return idToken ? { state, idToken } : error ? { state, error } : null;
}

/** The nonce inside a token. Only to see that it answers our question; Firebase checks that it's real. */
export function nonceOf(idToken: string): string | null {
  try {
    const part = idToken.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { nonce?: string }).nonce ?? null;
  } catch {
    return null;
  }
}
