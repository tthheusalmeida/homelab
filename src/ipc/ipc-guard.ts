/** Resultado de uma rota, entregue a quem a guardou (ver `IpcGuard`). */
export interface RouteOutcome {
  ok: boolean;
  /** O que a rota devolveu (só quando `ok`). */
  data?: unknown;
}

/** Devolvido pelo guard para saber como a rota terminou (ex.: fechar a reserva de uma criação). */
export interface GuardTicket {
  settle(outcome: RouteOutcome): void;
}

/**
 * Roda antes de cada rota do IPC com o canal e o payload. Lançar impede a chamada; devolver um
 * `GuardTicket` faz o registrador avisar como a rota terminou.
 */
export type IpcGuard = (
  channel: string,
  payload: unknown,
) => void | GuardTicket | Promise<void | GuardTicket>;
