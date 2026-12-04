import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { JobQueue, type EnqueueOptions, type JobRecord } from './job-queue.js';

@Injectable()
export class PostgresJobQueue extends JobQueue {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async enqueue(type: string, payload: object, options: EnqueueOptions = {}): Promise<JobRecord> {
    const db = this.prisma.client;
    try {
      return await db.job.create({
        data: {
          type,
          payload: payload as Prisma.InputJsonValue,
          pendingKey: options.pendingKey ?? null,
          scheduleKey: options.scheduleKey ?? null,
          requestedBy: options.requestedBy ?? null,
          maxAttempts: options.maxAttempts ?? 3,
          runAfter: options.runAfter ?? new Date(),
        },
      });
    } catch (err) {
      // A job with the same key exists: return it instead of queueing a duplicate.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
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
        return this.enqueue(type, payload, options);
      }
      throw err;
    }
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
