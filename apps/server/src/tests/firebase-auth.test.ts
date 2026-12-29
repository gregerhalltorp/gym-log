import { expect, test } from 'bun:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { firebaseAuth } from '../firebase-auth';

test('only a fresh token from our own project, with a confirmed address', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const auth = firebaseAuth(
    'trana',
    createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256' }] }),
  );
  const token = (
    claims: object = {},
    {
      iss = 'https://securetoken.google.com/trana',
      aud = 'trana',
      exp = '1h',
      key = privateKey,
    } = {},
  ) =>
    new SignJWT({ email: 'me@example.com', email_verified: true, ...claims })
      .setProtectedHeader({ alg: 'RS256', kid: 'k' })
      .setSubject('u1')
      .setIssuer(iss)
      .setAudience(aud)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key);
  expect(await auth(await token())).toEqual({ id: 'u1', email: 'me@example.com' });
  for (const bad of [
    await token({ email_verified: false }),
    await token({ email: undefined }),
    await token({}, { iss: 'https://securetoken.google.com/other' }),
    await token({}, { aud: 'other' }),
    await token({}, { exp: '-1h' }),
    await token({}, { key: other.privateKey }),
    'nonsense',
    'dev',
  ])
    expect(await auth(bad)).toBeNull();
});
