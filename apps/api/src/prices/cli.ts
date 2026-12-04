import { PrismaPg } from '@prisma/adapter-pg';
import { YgoprodeckClient } from '../catalog/import/ygoprodeck.client.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { syncPrices } from './price-sync.js';

/** Records today's printing prices from YGOPRODeck: `pnpm prices:sync`. */
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Set DIRECT_URL or DATABASE_URL (the root .env is read automatically).');
  process.exit(1);
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  const started = Date.now();
  console.log('Fetching every card with its printing prices');
  const stats = await syncPrices(db, await new YgoprodeckClient().cards());
  console.log(
    `Priced ${stats.priced} printings: ${stats.changed} new or changed, ${stats.confirmed} unchanged.`,
  );
  if (stats.notInCatalog)
    console.log(`  ${stats.notInCatalog} not in the catalog (run catalog:sync)`);
  if (stats.ambiguous)
    console.log(`  ${stats.ambiguous} priced inconsistently by the source (skipped)`);
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
} catch (err) {
  console.error(`Price sync failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
