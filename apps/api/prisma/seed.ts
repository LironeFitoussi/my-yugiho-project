import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { sampleCards, sampleLots, sampleSets } from './sample-data.js';

/**
 * Loads the SAMPLE catalog (idempotent) and, for each id in SEED_USER_IDS, tracks the sample
 * sets and adds the sample lots. Runs with the migration owner, outside row-level security.
 *
 *   SEED_USER_IDS=<supabase-user-uuid>[,<uuid>] pnpm --filter @ygo/api db:seed
 */

/** Stable UUID from a string, so re-running the seed updates rows instead of duplicating. */
export function stableUuid(input: string): string {
  const h = createHash('sha256').update(input).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Sample printing ids. They keep their original format (from when edition was part of a
 * printing) so existing local databases and links stay valid; real imports use their own ids.
 */
export const printingId = (code: string, rarity: string) =>
  `${code}-${rarity}-unlimited-en`.toLowerCase();

export async function seed(db: PrismaClient, userIds: string[]): Promise<void> {
  const cardIds = new Map<string, string>();
  for (const [ref, card] of sampleCards) {
    const id = stableUuid(`sample-card:${ref}`);
    cardIds.set(ref, id);
    const data = {
      ...card,
      text: 'Sample card text. The official text is imported with the real catalog.',
      source: 'sample',
    };
    await db.card.upsert({ where: { id }, create: { id, ...data }, update: data });
  }

  for (const set of sampleSets) {
    const data = {
      code: set.code,
      name: set.name,
      sourceName: set.name,
      releaseDate: new Date(Date.UTC(set.releaseYear, 0, 1)),
      listComplete: false,
      source: 'sample',
    };
    await db.cardSet.upsert({
      where: { id: set.id },
      create: { id: set.id, ...data },
      update: data,
    });

    for (const p of set.printings) {
      const cardId = cardIds.get(p.cardId);
      if (!cardId) throw new Error(`Unknown sample card ${p.cardId}`);
      const id = printingId(p.code, p.rarity);
      const data = {
        cardId,
        setId: set.id,
        setCode: p.code,
        rarity: p.rarity,
        language: 'en' as const,
      };
      await db.printing.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
  }

  for (const userId of userIds) {
    for (const set of sampleSets) {
      await db.trackedSet.upsert({
        where: { userId_setId: { userId, setId: set.id } },
        create: { userId, setId: set.id },
        update: {},
      });
    }
    for (const [, code, rarity, condition, quantity] of sampleLots) {
      const printing = printingId(code, rarity);
      const edition = 'unknown' as const;
      await db.inventoryLot.upsert({
        where: {
          userId_printingId_edition_condition: { userId, printingId: printing, edition, condition },
        },
        create: { userId, printingId: printing, edition, condition, quantity },
        update: { quantity },
      });
    }
  }
}

// pathToFileURL handles Windows paths (C:\...), where a hand-built file:// URL never matches.
const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error('Set DIRECT_URL or DATABASE_URL');
  const userIds = (process.env.SEED_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    // The sample catalog is for tests and e2e. Mixed into a database that holds the real
    // catalog it would show "(sample)" sets and invented ownership next to real data.
    const imported = await db.card.count({ where: { source: { not: 'sample' } } });
    if (imported > 0 && process.env.SEED_ALLOW_WITH_CATALOG !== '1') {
      console.error(
        'This database already holds the imported catalog; not adding the sample catalog. ' +
          'Set SEED_ALLOW_WITH_CATALOG=1 to do it anyway.',
      );
      process.exitCode = 1;
    } else {
      await seed(db, userIds);
      console.log(`Seeded the sample catalog and ${userIds.length} user(s).`);
    }
  } finally {
    await db.$disconnect();
  }
}
