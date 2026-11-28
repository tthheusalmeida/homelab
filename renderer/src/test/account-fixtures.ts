import type { AccountState } from '#shared/contracts/account';

/** Conta com acesso total (teste grátis); sobrescreva o que o caso precisa. */
export function accountState(overrides: Partial<AccountState> = {}): AccountState {
  return {
    access: 'full',
    lockReason: null,
    email: 'ana@exemplo.com',
    name: 'Ana Souza',
    photoUrl: null,
    plan: 'trial',
    trialEndsAt: 2_000_000_000,
    proValidUntil: null,
    cancelsAtPeriodEnd: false,
    withdrawalUntil: null,
    daily: null,
    permissions: ['summary.create'],
    validUntil: 1_000_086_400_000,
    offline: false,
    signingIn: false,
    error: null,
    ...overrides,
  };
}

/** Conta bloqueada pelo motivo dado. */
export const lockedAccount = (
  lockReason: AccountState['lockReason'] = 'signed-out',
  overrides: Partial<AccountState> = {},
): AccountState =>
  accountState({
    access: 'locked',
    lockReason,
    email: null,
    name: null,
    photoUrl: null,
    plan: null,
    trialEndsAt: null,
    permissions: [],
    validUntil: null,
    ...overrides,
  });
