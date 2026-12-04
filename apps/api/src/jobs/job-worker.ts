import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Job } from '../generated/prisma/client.js';
import { Prisma } from '../generated/prisma/client.js';
import { JobHandlers } from './job-handlers.js';

const POLL_MS = 2_000;
/** A job still "running" after this long belongs to a worker that died; run it again. */
const STALE_MS = 30 * 60_000;
const BACKOFF_BASE_MS = 30_000;

/**
 * Runs queued jobs one at a time. Claims use FOR UPDATE SKIP LOCKED, so several API instances
 * can share the queue safely. Failures retry with exponential backoff up to max_attempts.
 */
@Injectable()
export class JobWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(JobWorker.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<unknown> | undefined;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly handlers: JobHandlers,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap() {
    if (this.config.JOB_WORKER === 'off') return;
    const tick = () => {
      if (this.stopped) return;
      this.running = this.drain()
        .catch((err: unknown) => this.log.error(`Job loop failed: ${String(err)}`))
        .finally(() => {
          if (!this.stopped) this.timer = setTimeout(tick, POLL_MS);
        });
    };
    tick();
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  /** Runs jobs until none is due. */
  async drain(): Promise<number> {
    let processed = 0;
    while (!this.stopped && (await this.runOnce())) processed++;
    return processed;
  }

  /**
   * Claims and runs one due job (optionally only of the given types). Returns the job as it
   * ended up, or null when nothing is due.
   */
  async runOnce(types?: string[]): Promise<Job | null> {
    const db = this.prisma.client;
    await db.$executeRaw`
      UPDATE jobs SET status = 'queued', locked_at = NULL, updated_at = now()
      WHERE status = 'running' AND locked_at < now() - ${`${STALE_MS} milliseconds`}::interval`;

    const [job] = await db.$queryRaw<Job[]>`
      UPDATE jobs SET status = 'running', attempts = attempts + 1, locked_at = now(),
                      updated_at = now()
      WHERE id = (
        SELECT id FROM jobs
        WHERE status = 'queued' AND run_after <= now()
          AND (${types ?? null}::text[] IS NULL OR type = ANY(${types ?? null}::text[]))
        ORDER BY run_after, created_at
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      RETURNING id, type, payload, attempts, max_attempts AS "maxAttempts"`;
    if (!job) return null;

    const handler = this.handlers.get(job.type);
    try {
      if (!handler) throw new Error(`No handler for job type ${job.type}`);
      const result = await handler(job.payload);
      return await db.job.update({
        where: { id: job.id },
        data: {
          status: 'succeeded',
          result: (result ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          lastError: null,
          lockedAt: null,
          pendingKey: null,
          finishedAt: new Date(),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const final = !handler || job.attempts >= job.maxAttempts;
      this.log.warn(`Job ${job.type} ${job.id} attempt ${job.attempts} failed: ${message}`);
      if (final) {
        return db.job.update({
          where: { id: job.id },
          data: {
            status: 'failed',
            lastError: message,
            lockedAt: null,
            pendingKey: null,
            finishedAt: new Date(),
          },
        });
      }
      // Back off on the database clock, the same clock that decides when the job is due.
      const backoffMs = BACKOFF_BASE_MS * 2 ** (job.attempts - 1);
      await db.$executeRaw`
        UPDATE jobs SET status = 'queued', last_error = ${message}, locked_at = NULL,
                        run_after = now() + ${`${backoffMs} milliseconds`}::interval,
                        updated_at = now()
        WHERE id = ${job.id}::uuid`;
      return db.job.findUniqueOrThrow({ where: { id: job.id } });
    }
  }
}
