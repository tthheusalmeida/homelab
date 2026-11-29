import { IpcError, IpcErrorCode } from "#shared/errors";

/** O servidor ou o app recusou porque o plano não inclui o recurso (e não por falha de rede ou de dados). */
export function isPlanRequired(error: unknown): boolean {
  return error instanceof IpcError && error.code === IpcErrorCode.PLAN_REQUIRED;
}

/** Não adianta tentar de novo uma recusa do plano: só uma tentativa para falhas de verdade. */
export function retryUnlessPlanRequired(failureCount: number, error: unknown): boolean {
  return !isPlanRequired(error) && failureCount < 1;
}
