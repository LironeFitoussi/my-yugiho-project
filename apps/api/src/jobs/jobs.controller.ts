import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { JobInfo } from '@ygo/shared';
import type { AuthenticatedUser } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.js';
import { openApiSchema } from '../common/zod.js';
import { JobQueue, type JobRecord } from './job-queue.js';

/** Job types whose status carries no private data, so any signed-in user may follow them. */
const SHARED_JOB_TYPES = new Set(['catalog.sync', 'catalog.refresh-set', 'prices.sync']);

export function toJobInfo(job: JobRecord): JobInfo {
  return {
    id: job.id,
    type: job.type,
    status: job.status,
    attempts: job.attempts,
    lastError: job.lastError,
    createdAt: job.createdAt.toISOString(),
    finishedAt: job.finishedAt?.toISOString() ?? null,
  };
}

@ApiTags('jobs')
@ApiBearerAuth()
@Controller('jobs')
export class JobsController {
  constructor(private readonly queue: JobQueue) {}

  @Get(':jobId')
  @ApiOkResponse({ schema: openApiSchema(JobInfo) })
  @ApiNotFoundResponse()
  async get(@CurrentUser() user: AuthenticatedUser, @Param('jobId') jobId: string) {
    const job = /^[0-9a-f-]{36}$/i.test(jobId) ? await this.queue.get(jobId) : null;
    // Other users' private jobs look exactly like missing ones.
    if (!job || (job.requestedBy !== user.id && !SHARED_JOB_TYPES.has(job.type))) {
      throw new NotFoundException('Job not found');
    }
    return toJobInfo(job);
  }
}
