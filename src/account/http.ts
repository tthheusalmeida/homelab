import { ServerUnreachableError } from './account-errors';

/** Parte mínima de uma resposta HTTP (a `Response` do `fetch`/`net.fetch` cabe aqui). */
export interface HttpResponse {
  status: number;
  json(): Promise<unknown>;
}

export interface HttpRequest {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export type HttpFetch = (url: string, init?: HttpRequest) => Promise<HttpResponse>;

export const REQUEST_TIMEOUT_MS = 15_000;

/** Faz a chamada com prazo; falha de rede ou de prazo vira `ServerUnreachableError`. */
export async function callServer(
  fetchFn: HttpFetch,
  url: string,
  init: HttpRequest = {},
): Promise<HttpResponse> {
  try {
    return await fetchFn(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (error) {
    throw new ServerUnreachableError(error);
  }
}

/** Corpo JSON sem lançar: resposta ilegível vira `null`. */
export async function readJson(response: HttpResponse): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
