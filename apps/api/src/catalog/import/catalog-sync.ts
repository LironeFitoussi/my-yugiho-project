import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { writeCatalog, type WriteStats } from './catalog-writer.js';
import { normalizeCatalog, setSlug, type ImportIssues } from './normalize.js';
import { YGOPRODECK_SOURCE, type CatalogSource } from './ygoprodeck.client.js';

export type SyncOptions = {
  /** Run even when the source's database version has not changed since the last full sync. */
  force?: boolean;
  /** Compute and record the changes without writing the catalog. */
  dryRun?: boolean;
  /** Refresh only this set (its name at the source). */
  setName?: string;
  log?: (message: string) => void;
};

export type SyncReport = WriteStats & { issues: ImportIssues; durationMs: number };

export type SyncResult =
  | { runId: string; status: 'skipped'; sourceVersion: string }
  | { runId: string; status: 'succeeded'; sourceVersion: string; report: SyncReport };

/**
 * Imports the catalog from the source and records the run in catalog_sync_runs. A full sync is
 * skipped when the source's database version matches the last successful full sync. Failures
 * are recorded and rethrown; the catalog is left as it was (the write is one transaction).
 */
export async function syncCatalog(
  db: PrismaClient,
  source: CatalogSource,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const log = options.log ?? (() => {});
  const started = Date.now();
  const scope = options.setName ?? null;
  const dryRun = options.dryRun ?? false;

  const sourceVersion = await source.databaseVersion();
  log(`Source database version ${sourceVersion}`);

  if (!options.force && !dryRun && scope === null) {
    const last = await db.catalogSyncRun.findFirst({
      where: { source: YGOPRODECK_SOURCE, scope: null, dryRun: false, status: 'succeeded' },
      orderBy: { startedAt: 'desc' },
    });
    if (last?.sourceVersion === sourceVersion) {
      const run = await db.catalogSyncRun.create({
        data: {
          source: YGOPRODECK_SOURCE,
          sourceVersion,
          status: 'skipped',
          finishedAt: new Date(),
        },
      });
      log('Catalog already matches this version; nothing to do (use --force to run anyway)');
      return { runId: run.id, status: 'skipped', sourceVersion };
    }
  }

  const run = await db.catalogSyncRun.create({
    data: { source: YGOPRODECK_SOURCE, sourceVersion, scope, dryRun, status: 'running' },
  });
  try {
    log('Fetching the set list');
    const sets = await source.sets();
    let setName: string | undefined;
    if (scope !== null) {
      // Ask the source for the set by its canonical spelling when it is in the list.
      setName = sets.find((s) => setSlug(s.set_name) === setSlug(scope))?.set_name ?? scope;
    }
    log(setName ? `Fetching the cards of "${setName}"` : 'Fetching every card');
    const cards = await source.cards(setName);

    const catalog = normalizeCatalog(sets, cards, { onlySet: setName });
    if (setName !== undefined && catalog.sets.length === 0) {
      throw new Error(`Set "${scope}" was not found at the source`);
    }
    log(
      `Normalized ${catalog.cards.length} cards, ${catalog.sets.length} sets, ` +
        `${catalog.printings.length} printings`,
    );

    const stats = await writeCatalog(db, catalog, { dryRun, source: YGOPRODECK_SOURCE });
    const report: SyncReport = {
      ...stats,
      issues: catalog.issues,
      durationMs: Date.now() - started,
    };
    await db.catalogSyncRun.update({
      where: { id: run.id },
      data: {
        status: 'succeeded',
        finishedAt: new Date(),
        report: report as unknown as Prisma.InputJsonValue,
      },
    });
    return { runId: run.id, status: 'succeeded', sourceVersion, report };
  } catch (err) {
    await db.catalogSyncRun.update({
      where: { id: run.id },
      data: {
        status: 'failed',
        finishedAt: new Date(),
        error: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }
}
