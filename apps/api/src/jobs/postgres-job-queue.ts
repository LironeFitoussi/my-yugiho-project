import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { JobQueue, type EnqueueOptions, type JobRecord } from './job-queue.js';

/**
 * Jobs in Postgres. Every time the queue compares (due, stale, backoff) comes from the database
 * clock, never the app's: app and database clocks drift apart (by 143 ms on a dev machine), and
 * a job stamped by a clock that runs ahead would not be due yet when it is claimed.
 */
@Injectable()
export class PostgresJobQueue extends JobQueue {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async enqueue(
    type: string,
    payload: object,
    options: EnqueueOptions = {},
    retry = true,
  ): Promise<JobRecord> {
    const db = this.prisma.client;
    const [created] = await db.$queryRaw<Array<{ id: string }>>`
      INSERT INTO jobs (id, type, payload, pending_key, schedule_key, requested_by, max_attempts,
                        run_after, updated_at)
      VALUES (gen_random_uuid(), ${type}, ${JSON.stringify(payload)}::jsonb,
              ${options.pendingKey ?? null}, ${options.scheduleKey ?? null},
              ${options.requestedBy ?? null}::uuid, ${options.maxAttempts ?? 3},
              COALESCE(${options.runAfter ?? null}::timestamp, now()), now())
      ON CONFLICT DO NOTHING
      RETURNING id`;
    if (created) return db.job.findUniqueOrThrow({ where: { id: created.id } });

    // A job with the same key exists: return it instead of queueing a duplicate.
    const existing = await db.job.findFirst({
      where: {
        OR: [
          ...(options.pendingKey ? [{ pendingKey: options.pendingKey }] : []),
          ...(options.scheduleKey ? [{ scheduleKey: options.scheduleKey }] : []),
        ],
      },
    });
    if (existing) return existing;
    // The pending job finished in between; try once more.
    if (retry) return this.enqueue(type, payload, options, false);
    throw new Error(`Could not enqueue job ${type}`);
  }

  get(id: string): Promise<JobRecord | null> {
    return this.prisma.client.job.findUnique({ where: { id } });
  }

  lastSucceeded(type: string, field: string, value: string): Promise<JobRecord | null> {
    return this.prisma.client.job.findFirst({
      where: { type, status: 'succeeded', payload: { path: [field], equals: value } },
      orderBy: { finishedAt: 'desc' },
    });
  }
}
