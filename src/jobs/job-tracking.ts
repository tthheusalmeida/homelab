import type { AccessJobs } from '../account/access-policy';
import type { AccountFeature } from '../shared/contracts/account';
import { JobTypeIds, type JobStatusId } from '../shared/contracts/jobs';

/** Quanto o app espera entre uma consulta e outra ao estado de um job que reserva a criação do dia. */
export const JOB_POLL_MS = 3000;

/** Recurso da cota diária de cada tipo de job (os mesmos nomes de `/api/usage`). */
export const FEATURE_BY_JOB_TYPE: Readonly<Record<string, AccountFeature>> = {
  [JobTypeIds.PDF_TO_SUMMARY]: 'summary',
  [JobTypeIds.VIDEO_TO_TRANSCRIPT]: 'videoTranscription',
  [JobTypeIds.VIDEO_TO_SUMMARY]: 'videoSummary',
};

/** O que o rastreador precisa do `JobService` do back. */
export interface JobLookup {
  /** Tipo (`name`) e estado do job; `null` se ele não existe mais. */
  find(id: string): { type: string; status: JobStatusId } | null;
}

export interface JobPollTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/**
 * Diz ao `AccessPolicy` de que recurso é um job e quando ele termina, olhando o estado dele de
 * tempos em tempos. Um job que conclui confirma a criação do dia; falhar, ser cancelado ou sumir
 * (`failed` ou inexistente) a devolve. Só roda enquanto há job reservado (no máximo um no teste).
 */
export class JobTracking implements AccessJobs {
  private readonly watched = new Map<string, (completed: boolean) => void>();
  private timer: unknown = null;

  constructor(
    private readonly jobs: JobLookup,
    private readonly timers: JobPollTimers,
    private readonly intervalMs = JOB_POLL_MS,
  ) {}

  featureOf(jobId: string): AccountFeature | null {
    const job = this.jobs.find(jobId);

    return job ? (FEATURE_BY_JOB_TYPE[job.type] ?? null) : null;
  }

  watch(jobId: string, onEnd: (completed: boolean) => void): void {
    this.watched.set(jobId, onEnd);
    this.timer ??= this.timers.set(() => this.poll(), this.intervalMs);
    // o job pode já ter terminado antes de começarmos a olhar
    this.poll();
  }

  private poll(): void {
    for (const [id, onEnd] of [...this.watched]) {
      const status = this.jobs.find(id)?.status ?? null;

      if (status === 'completed' || status === 'failed' || status === null) {
        this.watched.delete(id);
        onEnd(status === 'completed');
      }
    }

    if (this.watched.size === 0 && this.timer !== null) {
      this.timers.clear(this.timer);
      this.timer = null;
    }
  }
}
