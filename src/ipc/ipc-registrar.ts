import { allChannels } from '../shared/channels';
import { IpcMessages } from '../shared/errors';
import { fail, ok, type IpcResult } from '../shared/result';

import { IpcErrorMapper } from './ipc-error-mapper';
import type { GuardTicket, IpcGuard, RouteOutcome } from './ipc-guard';
import type { IpcHandler } from './ipc-handler';
import type { IpcMainLike } from './ipc-main-like';

/**
 * Registra as rotas de todos os handlers no Electron, embrulhando cada uma
 * no envelope `IpcResult`. Canal não declarado em `IpcChannels` ou registrado
 * duas vezes é erro de programação e falha na hora.
 */
export class IpcRegistrar {
  private readonly registered = new Set<string>();
  private readonly declared = new Set<string>(allChannels());

  constructor(
    private readonly ipc: IpcMainLike,
    private readonly errors: IpcErrorMapper = new IpcErrorMapper(),
    /** Roda antes de cada rota; lançar impede a chamada (conta bloqueada, plano ou cota do dia). */
    private readonly guard?: IpcGuard,
  ) {}

  register(handlers: IpcHandler[]): void {
    for (const handler of handlers) {
      for (const { channel, run } of handler.routes()) {
        this.claim(channel);

        this.ipc.handle(channel, async (_event, payload): Promise<IpcResult<unknown>> => {
          const entry = await this.enter(channel, payload);

          if ('refusal' in entry) {
            return entry.refusal;
          }

          const { ticket } = entry;

          try {
            const data = await run(payload);

            this.settle(ticket, { ok: true, data });

            return ok(data);
          } catch (error) {
            this.settle(ticket, { ok: false });

            return fail(this.errors.map(error));
          }
        });
      }
    }
  }

  /** Roda o guard: libera (com o ticket, se houver) ou recusa com a resposta de erro pronta. */
  private async enter(
    channel: string,
    payload: unknown,
  ): Promise<{ ticket: GuardTicket | undefined } | { refusal: IpcResult<unknown> }> {
    try {
      return { ticket: (await this.guard?.(channel, payload)) || undefined };
    } catch (error) {
      return { refusal: fail(this.errors.map(error)) };
    }
  }

  /** Avisa o guard como a rota terminou; um problema ali nunca muda a resposta ao usuário. */
  private settle(ticket: GuardTicket | undefined, outcome: RouteOutcome): void {
    try {
      ticket?.settle(outcome);
    } catch {
      // o fechamento tem a sua própria nova tentativa; a resposta da rota segue como está
    }
  }

  private claim(channel: string): void {
    if (!this.declared.has(channel)) {
      throw new Error(`${IpcMessages.channelNotDeclared}: ${channel}`);
    }

    if (this.registered.has(channel)) {
      throw new Error(`${IpcMessages.channelAlreadyRegistered}: ${channel}`);
    }

    this.registered.add(channel);
  }
}
