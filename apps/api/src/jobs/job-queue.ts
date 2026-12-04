import type { Job } from '../generated/prisma/client.js';

export type JobRecord = Job;

export type EnqueueOptions = {
  /** At most one queued or running job per key; enqueueing again returns that job. */
  pendingKey?: string;
  /** At most one job ever per key (e.g. one daily sync per date). */
  scheduleKey?: string;
  /** User id from the verified session, when a user asked for the job. */
  requestedBy?: string;
  maxAttempts?: number;
  runAfter?: Date;
};

/**
 * Background jobs. The Postgres implementation is the only one for now; the interface keeps a
 * move to RabbitMQ or SQS possible later (PRD section 15) without touching callers.
 */
export abstract class JobQueue {
  abstract enqueue(type: string, payload: object, options?: EnqueueOptions): Promise<JobRecord>;
  abstract get(id: string): Promise<JobRecord | null>;
  /** Most recent succeeded job of a type whose payload has `field` = `value` (cooldowns). */
  abstract lastSucceeded(type: string, field: string, value: string): Promise<JobRecord | null>;
}
