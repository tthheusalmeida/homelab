import { createTestSigner, entitlementPayload } from './account.testing';
import { EntitlementVerifier } from './entitlement-verifier';

describe('EntitlementVerifier', () => {
  const signer = createTestSigner();
  const verifier = new EntitlementVerifier(signer.publicKeyBase64);

  it('when the token is signed by the server key, should return the entitlement', () => {
    const result = verifier.verify(
      signer.sign(entitlementPayload({ plan: 'pro', proValidUntil: 3 })),
    );

    expect(result).toEqual({
      email: 'ana@exemplo.com',
      plan: 'pro',
      permissions: ['summary.create'],
      trialEndsAt: 2_000_000,
      proValidUntil: 3,
      termsOk: true,
      ageOk: true,
      issuedAt: 1_000_000,
      expiresAt: 1_086_400,
    });
  });

  it('when the payload is edited after signing, should reject it', () => {
    const [, signature] = signer.sign(entitlementPayload({ plan: 'trial' })).split('.');
    const forged = Buffer.from(JSON.stringify(entitlementPayload({ plan: 'pro' }))).toString(
      'base64url',
    );

    expect(verifier.verify(`${forged}.${signature}`)).toBeNull();
  });

  it('when another key signed the token, should reject it', () => {
    const attacker = createTestSigner();

    expect(verifier.verify(attacker.sign(entitlementPayload()))).toBeNull();
  });

  it.each(['', 'abc', 'a.b.c', '.', 'e30.AAAA'])(
    'when the token is malformed (%j), should reject it without throwing',
    (token) => {
      expect(verifier.verify(token)).toBeNull();
    },
  );

  it.each([
    ['unknown plan', { plan: 'enterprise' }],
    ['missing email', { email: undefined }],
    ['permissions not a list', { permissions: 'all' }],
    ['expiry as text', { exp: '1086400' }],
    ['no terms flag', { termsOk: undefined }],
    ['age flag as text', { ageOk: 'yes' }],
  ])('when the signed payload has %s, should reject it', (_name, overrides) => {
    expect(verifier.verify(signer.sign(entitlementPayload(overrides)))).toBeNull();
  });
});
