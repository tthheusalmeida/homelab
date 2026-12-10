import { generateKeyPairSync, sign } from 'node:crypto';

import type { VerifiedEntitlement } from './entitlement-verifier';

/** Assina como o `Signer.php` do site: `<json base64url>.<assinatura Ed25519 base64url>`. */
export function createTestSigner() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const rawPublic = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);

  return {
    publicKeyBase64: rawPublic.toString('base64'),
    sign(payload: Record<string, unknown>): string {
      const json = Buffer.from(JSON.stringify(payload));

      return `${json.toString('base64url')}.${sign(null, json, privateKey).toString('base64url')}`;
    },
  };
}

/** Payload no formato de `/api/me` (tempos em segundos). */
export function entitlementPayload(
  overrides: Partial<Record<keyof VerifiedEntitlement | 'iat' | 'exp', unknown>> = {},
): Record<string, unknown> {
  return {
    email: 'ana@exemplo.com',
    plan: 'trial',
    permissions: ['summary.create'],
    trialEndsAt: 2_000_000,
    proValidUntil: null,
    termsOk: true,
    ageOk: true,
    iat: 1_000_000,
    exp: 1_086_400,
    ...overrides,
  };
}
