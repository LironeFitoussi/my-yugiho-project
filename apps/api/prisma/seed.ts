import { createHash } from 'node:crypto';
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
        edition: 'unlimited' as const,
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
      await db.inventoryLot.upsert({
        where: { userId_printingId_condition: { userId, printingId: printing, condition } },
        create: { userId, printingId: printing, condition, quantity },
        update: { quantity },
      });
    }
  }
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error('Set DIRECT_URL or DATABASE_URL');
  const userIds = (process.env.SEED_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await seed(db, userIds);
    console.log(`Seeded the sample catalog and ${userIds.length} user(s).`);
  } finally {
    await db.$disconnect();
  }
}
