import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobHandlers } from '../../jobs/job-handlers.js';
import { JobQueue, type JobRecord } from '../../jobs/job-queue.js';
import { syncCatalog, type SyncResult } from './catalog-sync.js';
import { YGOPRODECK_SOURCE, type CatalogSource } from './ygoprodeck.client.js';

/** The catalog source, injectable so tests never reach the network. */
export const CATALOG_SOURCE = Symbol('CATALOG_SOURCE');

export const CATALOG_SYNC_JOB = 'catalog.sync';
export const CATALOG_REFRESH_SET_JOB = 'catalog.refresh-set';

/** A set refreshed this recently is not fetched again; the finished job is returned instead. */
const REFRESH_COOLDOWN_MS = 10 * 60_000;
const SCHEDULE_CHECK_MS = 10 * 60_000;
/** The daily sync is queued from this UTC hour on (source updates land overnight). */
const DAILY_SYNC_HOUR_UTC = 3;

const SyncPayload = z.object({ force: z.boolean().optional() });
const RefreshSetPayload = z.object({ setId: z.string(), setName: z.string() });

/** Summary stored as the job result (the full report lives in catalog_sync_runs). */
function summary(result: SyncResult) {
  if (result.status === 'skipped') return { status: 'skipped', runId: result.runId };
  const { cards, sets, printings } = result.report;
  return { status: result.status, runId: result.runId, cards, sets, printings };
}

/** Catalog import as background jobs: a daily full sync and on-demand single-set refreshes. */
@Injectable()
export class CatalogJobs implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(CatalogJobs.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly handlers: JobHandlers,
    private readonly queue: JobQueue,
    @Inject(CATALOG_SOURCE) private readonly source: CatalogSource,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  onModuleInit() {
    this.handlers.register(CATALOG_SYNC_JOB, async (payload) => {
      const { force } = SyncPayload.parse(payload);
      return summary(await syncCatalog(this.prisma.client, this.source, { force }));
    });
    this.handlers.register(CATALOG_REFRESH_SET_JOB, async (payload) => {
      const { setName } = RefreshSetPayload.parse(payload);
      return summary(await syncCatalog(this.prisma.client, this.source, { setName }));
    });
  }

  onApplicationBootstrap() {
    if (this.config.CATALOG_DAILY_SYNC === 'off') return;
    const check = () =>
      void this.scheduleDailySync().catch((err: unknown) =>
        this.log.error(`Could not schedule the daily catalog sync: ${String(err)}`),
      );
    check();
    this.timer = setInterval(check, SCHEDULE_CHECK_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Queues today's sync once (any number of instances may call this). */
  async scheduleDailySync(now = new Date()): Promise<JobRecord | null> {
    if (now.getUTCHours() < DAILY_SYNC_HOUR_UTC) return null;
    const date = now.toISOString().slice(0, 10);
    return this.queue.enqueue(CATALOG_SYNC_JOB, {}, { scheduleKey: `${CATALOG_SYNC_JOB}:${date}` });
  }

  /** Queues a refresh of one imported set, unless one is pending or just finished. */
  async refreshSet(userId: string, setId: string): Promise<JobRecord> {
    const set = await this.prisma.client.cardSet.findUnique({
      where: { id: setId },
      select: { sourceName: true, source: true },
    });
    if (!set) throw new NotFoundException('Set not found');
    if (set.source !== YGOPRODECK_SOURCE) {
      throw new BadRequestException('Only sets imported from the catalog source can be refreshed');
    }
    const recent = await this.queue.lastSucceeded(CATALOG_REFRESH_SET_JOB, 'setId', setId);
    if (recent?.finishedAt && Date.now() - recent.finishedAt.getTime() < REFRESH_COOLDOWN_MS) {
      return recent;
    }
    return this.queue.enqueue(
      CATALOG_REFRESH_SET_JOB,
      { setId, setName: set.sourceName },
      { pendingKey: `${CATALOG_REFRESH_SET_JOB}:${setId}`, requestedBy: userId },
    );
  }
}
