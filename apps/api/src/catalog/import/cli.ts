import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { syncCatalog } from './catalog-sync.js';
import { YgoprodeckClient } from './ygoprodeck.client.js';

/**
 * Imports the YGOPRODeck catalog into the database named by DIRECT_URL (or DATABASE_URL).
 *
 *   pnpm catalog:sync                       full sync, skipped if the source is unchanged
 *   pnpm catalog:sync --force               full sync even if unchanged
 *   pnpm catalog:sync --dry-run             report what would change, write nothing
 *   pnpm catalog:sync --set "Metal Raiders" refresh one set
 */
const { values } = parseArgs({
  options: {
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    set: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log('Usage: catalog:sync [--force] [--dry-run] [--set "<set name>"]');
  process.exit(0);
}

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Set DIRECT_URL or DATABASE_URL (the root .env is read automatically).');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  const result = await syncCatalog(db, new YgoprodeckClient(), {
    force: values.force,
    dryRun: values['dry-run'],
    setName: values.set,
    log: (message) => console.log(message),
  });
  if (result.status === 'succeeded') {
    const { cards, sets, printings, issues, durationMs } = result.report;
    const line = (name: string, c: { inserted: number; updated: number; unchanged: number }) =>
      `  ${name.padEnd(10)} +${c.inserted} new, ${c.updated} updated, ${c.unchanged} unchanged`;
    console.log(values['dry-run'] ? 'Dry run, nothing written. Would change:' : 'Imported:');
    console.log(line('cards', cards));
    console.log(`${line('sets', sets)} (${sets.complete} complete, ${sets.partial} partial)`);
    console.log(line('printings', printings));
    if (cards.matchedByArtwork) {
      console.log(`  ${cards.matchedByArtwork} cards matched to stored cards by artwork id`);
    }
    if (printings.reassigned) console.log(`  ${printings.reassigned} printings changed card`);
    if (printings.missingAtSource) {
      console.log(`  ${printings.missingAtSource} printings no longer listed (kept)`);
    }
    const unmapped = Object.entries(issues.unmappedRarities);
    if (unmapped.length) {
      console.log(
        `  Rarities stored as unknown: ${unmapped.map(([k, n]) => `${k} (${n})`).join(', ')}`,
      );
    }
    if (issues.ambiguousPrintings.length) {
      console.log(
        `  Skipped ${issues.ambiguousPrintings.length} printings listed on several cards: ` +
          issues.ambiguousPrintings.map((a) => a.setCode).join(', '),
      );
    }
    if (issues.setsNotInList.length) {
      console.log(`  Sets missing from the source's set list: ${issues.setsNotInList.join(', ')}`);
    }
    console.log(`Done in ${(durationMs / 1000).toFixed(1)}s (run ${result.runId}).`);
  }
} catch (err) {
  console.error(`Catalog sync failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
