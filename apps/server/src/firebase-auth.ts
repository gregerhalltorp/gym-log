// Who's asking, in the cloud: the app logs in with Firebase, which gives it a signed token.
// Checked against Google's public keys, so nothing secret is needed here.

import { createRemoteJWKSet, errors, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { Auth } from './setup';

const KEYS =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export function firebaseAuth(
  project: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(KEYS)),
): Auth {
  return async (token) => {
    try {
      const { payload: p } = await jwtVerify(token, keys, {
        issuer: `https://securetoken.google.com/${project}`,
        audience: project,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'sub'],
      });
      // An address nobody has confirmed could be somebody else's.
      return p.sub && typeof p.email === 'string' && p.email_verified === true
        ? { id: p.sub, email: p.email }
        : null;
    } catch (e) {
      // A bad token is "not logged in"; not reaching Google's keys is our problem.
      if (e instanceof errors.JOSEError && !(e instanceof errors.JWKSTimeout)) return null;
      throw e;
    }
  };
}
