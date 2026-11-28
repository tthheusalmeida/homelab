import {
  InvalidResponseError,
  ServerUnreachableError,
  SessionRejectedError,
} from './account-errors';
import { callServer, readJson, type HttpFetch } from './http';

const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';

export interface FirebaseTokens {
  idToken: string;
  /** O Firebase pode trocar o refresh token a cada uso: guarde sempre o devolvido. */
  refreshToken: string;
}

/** Troca o refresh token (guardado cifrado) por um token de acesso de curta duração. */
export class FirebaseTokenClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: HttpFetch,
  ) {}

  async refresh(refreshToken: string): Promise<FirebaseTokens> {
    const response = await callServer(
      this.fetchFn,
      `${TOKEN_URL}?key=${encodeURIComponent(this.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }).toString(),
      },
    );

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new SessionRejectedError();
    }

    if (response.status !== 200) {
      throw new ServerUnreachableError(response.status);
    }

    const body = (await readJson(response)) as Record<string, unknown> | null;
    const idToken = body?.id_token;
    const next = body?.refresh_token;

    if (typeof idToken !== 'string' || typeof next !== 'string' || !idToken || !next) {
      throw new InvalidResponseError();
    }

    return { idToken, refreshToken: next };
  }
}
