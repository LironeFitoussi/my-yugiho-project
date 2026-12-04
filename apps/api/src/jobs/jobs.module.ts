import { Global, Module } from '@nestjs/common';
import { JobHandlers } from './job-handlers.js';
import { JobQueue } from './job-queue.js';
import { JobWorker } from './job-worker.js';
import { JobsController } from './jobs.controller.js';
import { PostgresJobQueue } from './postgres-job-queue.js';

@Global()
@Module({
  controllers: [JobsController],
  providers: [JobHandlers, JobWorker, { provide: JobQueue, useClass: PostgresJobQueue }],
  exports: [JobHandlers, JobQueue, JobWorker],
})
export class JobsModule {}
