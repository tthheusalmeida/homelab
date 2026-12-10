import type { JsonFile } from '../storage/json-file';

import type { AccountProfile } from './id-token-profile';

/** Parte do `SecretStore` que a conta usa (o refresh token vai cifrado pelo sistema). */
export interface SessionSecrets {
  get(key: 'account.refreshToken'): Promise<string | null>;
  set(key: 'account.refreshToken', value: string): Promise<void>;
  remove(key: 'account.refreshToken'): void;
}

/** Fechamento de uma reserva de criação que o servidor ainda não recebeu (sem internet na hora). */
export interface PendingSettlement {
  reservation: string;
  /** `true` devolve a criação ao dia (falhou ou foi cancelada); `false` a confirma. */
  refund: boolean;
}

interface AccountFile {
  /** Última resposta assinada do servidor (não é segredo: editá-la a invalida). */
  signed?: string;
  /** Maior instante já visto (ms): se o relógio voltar abaixo disto, o app não confia nele. */
  lastSeenMs?: number;
  settlements?: PendingSettlement[];
  /** Nome e foto da conta (só para mostrar; guardados para aparecerem também sem internet). */
  profile?: AccountProfile;
}

const REFRESH_TOKEN = 'account.refreshToken';

/** Guarda a sessão: refresh token cifrado, última resposta assinada e o relógio mais recente visto. */
export class AccountStore {
  constructor(
    private readonly file: JsonFile<AccountFile>,
    private readonly secrets: SessionSecrets,
  ) {}

  refreshToken(): Promise<string | null> {
    return this.secrets.get(REFRESH_TOKEN);
  }

  saveRefreshToken(token: string): Promise<void> {
    return this.secrets.set(REFRESH_TOKEN, token);
  }

  signed(): string | null {
    return this.read().signed ?? null;
  }

  saveSigned(signed: string): void {
    this.file.write({ ...this.read(), signed });
  }

  lastSeenMs(): number {
    return this.read().lastSeenMs ?? 0;
  }

  /** Só avança: nunca volta atrás. */
  markSeen(ms: number): void {
    if (ms > this.lastSeenMs()) {
      this.file.write({ ...this.read(), lastSeenMs: ms });
    }
  }

  settlements(): PendingSettlement[] {
    return this.read().settlements ?? [];
  }

  saveSettlements(settlements: PendingSettlement[]): void {
    this.file.write({ ...this.read(), settlements });
  }

  profile(): AccountProfile | null {
    return this.read().profile ?? null;
  }

  saveProfile(profile: AccountProfile): void {
    this.file.write({ ...this.read(), profile });
  }

  /** Sai da conta: apaga o refresh token e a resposta guardada (o relógio visto fica). */
  clear(): void {
    this.secrets.remove(REFRESH_TOKEN);
    this.file.write({ lastSeenMs: this.lastSeenMs() });
  }

  private read(): AccountFile {
    try {
      return this.file.read() ?? {};
    } catch {
      return {};
    }
  }
}
