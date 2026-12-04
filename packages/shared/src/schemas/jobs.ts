import { z } from 'zod';

export const JobStatus = z.enum(['queued', 'running', 'succeeded', 'failed']);
export type JobStatus = z.infer<typeof JobStatus>;

/** A background job as the client sees it: enough to show progress and offer a retry. */
export const JobInfo = z.object({
  id: z.string(),
  type: z.string(),
  status: JobStatus,
  attempts: z.number().int().nonnegative(),
  /** Last failure message; a queued job with an error is waiting to retry. */
  lastError: z.string().nullable(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});
export type JobInfo = z.infer<typeof JobInfo>;
