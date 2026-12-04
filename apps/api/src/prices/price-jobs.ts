import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { CATALOG_SOURCE } from '../catalog/import/catalog-jobs.js';
import type { CatalogSource } from '../catalog/import/ygoprodeck.client.js';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { JobHandlers } from '../jobs/job-handlers.js';
import { JobQueue, type JobRecord } from '../jobs/job-queue.js';
import { syncPrices } from './price-sync.js';

export const PRICE_SYNC_JOB = 'prices.sync';
/** After the catalog sync (03:00 UTC), so new printings get their prices the same day. */
const DAILY_SYNC_HOUR_UTC = 4;
const SCHEDULE_CHECK_MS = 10 * 60_000;

/** One aggregated price pull per day (PRD section 6), as a background job. */
@Injectable()
export class PriceJobs implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(PriceJobs.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly handlers: JobHandlers,
    private readonly queue: JobQueue,
    @Inject(CATALOG_SOURCE) private readonly source: CatalogSource,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onModuleInit() {
    this.handlers.register(PRICE_SYNC_JOB, async () =>
      syncPrices(this.prisma.client, await this.source.cards()),
    );
  }

  onApplicationBootstrap() {
    if (this.config.PRICE_DAILY_SYNC === 'off') return;
    const check = () =>
      void this.scheduleDailySync().catch((err: unknown) =>
        this.log.error(`Could not schedule the daily price sync: ${String(err)}`),
      );
    check();
    this.timer = setInterval(check, SCHEDULE_CHECK_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async scheduleDailySync(now = new Date()): Promise<JobRecord | null> {
    if (now.getUTCHours() < DAILY_SYNC_HOUR_UTC) return null;
    const date = now.toISOString().slice(0, 10);
    return this.queue.enqueue(PRICE_SYNC_JOB, {}, { scheduleKey: `${PRICE_SYNC_JOB}:${date}` });
  }
}
