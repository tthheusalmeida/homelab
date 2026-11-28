import { createPublicKey, verify, type KeyObject } from 'node:crypto';

import type { AccountPlan } from '../shared/contracts/account';

/** Cabeçalho DER (SPKI) de uma chave pública Ed25519; a chave crua de 32 bytes vem depois. */
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const PLANS: readonly string[] = ['trial', 'pro', 'expired'];

/** O que o servidor assinou (tempos em segundos desde 1970, como no servidor). */
export interface VerifiedEntitlement {
  email: string;
  plan: AccountPlan;
  permissions: string[];
  trialEndsAt: number;
  proValidUntil: number | null;
  /** Termos vigentes aceitos. */
  termsOk: boolean;
  /** Idade confirmada (ou não exigida). */
  ageOk: boolean;
  issuedAt: number;
  expiresAt: number;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * Confere a resposta assinada do servidor (`<json base64url>.<assinatura base64url>`, Ed25519) com a
 * chave **pública** embutida no app. Só o que passa por aqui vale: editar o arquivo guardado no
 * disco não muda o plano. A validade (`expiresAt`) é decidida por quem chama, com o relógio.
 */
export class EntitlementVerifier {
  private readonly key: KeyObject;

  constructor(publicKeyBase64: string) {
    this.key = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyBase64, 'base64')]),
      format: 'der',
      type: 'spki',
    });
  }

  verify(token: string): VerifiedEntitlement | null {
    const parts = token.split('.');

    if (parts.length !== 2) {
      return null;
    }

    const json = Buffer.from(parts[0], 'base64url');
    const signature = Buffer.from(parts[1], 'base64url');

    try {
      if (!verify(null, json, this.key, signature)) {
        return null;
      }

      return this.parse(JSON.parse(json.toString('utf8')));
    } catch {
      return null;
    }
  }

  private parse(payload: unknown): VerifiedEntitlement | null {
    if (typeof payload !== 'object' || payload === null) {
      return null;
    }

    const p = payload as Record<string, unknown>;
    const proValidUntil = p.proValidUntil ?? null;

    if (
      typeof p.email !== 'string' ||
      typeof p.plan !== 'string' ||
      !PLANS.includes(p.plan) ||
      !isStringList(p.permissions) ||
      typeof p.trialEndsAt !== 'number' ||
      typeof p.iat !== 'number' ||
      typeof p.exp !== 'number' ||
      typeof p.termsOk !== 'boolean' ||
      typeof p.ageOk !== 'boolean' ||
      (proValidUntil !== null && typeof proValidUntil !== 'number')
    ) {
      return null;
    }

    return {
      email: p.email,
      plan: p.plan as AccountPlan,
      permissions: p.permissions,
      trialEndsAt: p.trialEndsAt,
      proValidUntil,
      termsOk: p.termsOk,
      ageOk: p.ageOk,
      issuedAt: p.iat,
      expiresAt: p.exp,
    };
  }
}
