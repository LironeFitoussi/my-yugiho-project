import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import type {
  NormalizedCard,
  NormalizedCatalog,
  NormalizedPrinting,
  NormalizedSet,
} from './normalize.js';

export type ChangeCounts = { inserted: number; updated: number; unchanged: number };

export type WriteStats = {
  cards: ChangeCounts & {
    /** Incoming cards matched to a stored card through another of its artwork passcodes. */
    matchedByArtwork: number;
  };
  sets: ChangeCounts & { complete: number; partial: number };
  printings: ChangeCounts & {
    /** Existing printings whose card changed at the source; lots on them follow the change. */
    reassigned: number;
    /** Printings in the imported sets that the source no longer lists. Kept, never deleted. */
    missingAtSource: number;
  };
};

const CHUNK = 2000;
/** Serialises catalog writers (a second sync waits instead of interleaving). */
const LOCK_KEY = 'catalog_sync';

/**
 * Writes a normalized catalog idempotently in one transaction: rows are inserted or updated
 * only when they differ, and nothing is deleted. With `dryRun`, only computes the changes.
 */
export async function writeCatalog(
  db: PrismaClient,
  input: NormalizedCatalog,
  options: { dryRun: boolean; source: string },
): Promise<WriteStats> {
  const { catalog, matchedByArtwork } = await resolveCards(db, input);
  const existing = await loadExisting(db, catalog);

  const cardChanges = diff(catalog.cards, (c) => existing.cards.get(c.passcode), sameCard);
  const setChanges = diff(catalog.sets, (s) => existing.sets.get(s.id), sameSet);
  const printingChanges = diff(
    catalog.printings,
    (p) => existing.printings.get(p.id),
    samePrinting,
  );
  const reassigned = printingChanges.changed.filter((p) => {
    const before = existing.printings.get(p.id);
    return before !== undefined && before.passcode !== p.passcode;
  }).length;

  const stats: WriteStats = {
    cards: { ...counts(cardChanges), matchedByArtwork },
    sets: {
      ...counts(setChanges),
      complete: catalog.sets.filter((s) => s.listComplete).length,
      partial: catalog.sets.filter((s) => !s.listComplete).length,
    },
    printings: { ...counts(printingChanges), reassigned, missingAtSource: existing.missing },
  };
  if (options.dryRun) return stats;

  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${LOCK_KEY}))`;
      for (const rows of chunks(cardChanges.changed)) await upsertCards(tx, rows, options.source);
      for (const rows of chunks(setChanges.changed)) await upsertSets(tx, rows, options.source);
      for (const rows of chunks(printingChanges.changed)) await upsertPrintings(tx, rows);
    },
    { timeout: 10 * 60_000, maxWait: 60_000 },
  );
  return stats;
}

type ExistingPrinting = NormalizedPrinting;

/**
 * The source lists alternate artworks under their own ids, and its endpoints disagree on which
 * id is a card's main one. Map every incoming card to the stored card that shares any artwork
 * passcode, so a card keeps the passcode it was first stored with and is never duplicated.
 */
async function resolveCards(db: PrismaClient, catalog: NormalizedCatalog) {
  const ids = [...new Set(catalog.cards.flatMap((c) => c.artPasscodes))];
  const rows = await db.card.findMany({
    where: { OR: [{ passcode: { in: ids } }, { artPasscodes: { hasSome: ids } }] },
    select: { passcode: true, artPasscodes: true },
  });
  const byPasscode = new Map<string, string[]>();
  const byArtwork = new Map<string, string>();
  for (const r of rows) {
    if (r.passcode === null) continue;
    byPasscode.set(r.passcode, r.artPasscodes);
    for (const art of r.artPasscodes) if (!byArtwork.has(art)) byArtwork.set(art, r.passcode);
  }

  let matchedByArtwork = 0;
  const remap = new Map<string, string>();
  const cards = new Map<string, NormalizedCard>();
  for (const card of catalog.cards) {
    let target = byPasscode.has(card.passcode) ? card.passcode : undefined;
    if (target === undefined) {
      target = card.artPasscodes
        .map((a) => (byPasscode.has(a) ? a : byArtwork.get(a)))
        .find(Boolean);
      if (target !== undefined) matchedByArtwork++;
    }
    target ??= card.passcode;
    remap.set(card.passcode, target);
    const artPasscodes = [
      ...new Set([...(byPasscode.get(target) ?? []), ...card.artPasscodes, target]),
    ].sort();
    if (!cards.has(target)) cards.set(target, { ...card, passcode: target, artPasscodes });
  }
  return {
    matchedByArtwork,
    catalog: {
      ...catalog,
      cards: [...cards.values()],
      printings: catalog.printings.map((p) => ({
        ...p,
        passcode: remap.get(p.passcode) ?? p.passcode,
      })),
    },
  };
}

async function loadExisting(db: PrismaClient, catalog: NormalizedCatalog) {
  const passcodes = catalog.cards.map((c) => c.passcode);
  const setIds = catalog.sets.map((s) => s.id);
  const printingIds = catalog.printings.map((p) => p.id);

  const [cardRows, setRows, printingRows, missingRows] = await Promise.all([
    db.card.findMany({ where: { passcode: { in: passcodes } } }),
    db.cardSet.findMany({ where: { id: { in: setIds } } }),
    db.$queryRaw<ExistingPrinting[]>`
      SELECT p.id, c.passcode, p.set_id AS "setId", p.set_code AS "setCode", p.rarity,
             p.language::text AS language
      FROM printings p JOIN cards c ON c.id = p.card_id
      WHERE p.id = ANY(${printingIds})`,
    db.$queryRaw<Array<{ n: number }>>`
      SELECT COUNT(*)::int AS n FROM printings
      WHERE set_id = ANY(${setIds}) AND NOT (id = ANY(${printingIds}))`,
  ]);

  const cards = new Map<string, NormalizedCard>();
  for (const r of cardRows) {
    if (r.passcode === null) continue;
    cards.set(r.passcode, {
      passcode: r.passcode,
      artPasscodes: [...r.artPasscodes].sort(),
      name: r.name,
      kind: r.kind,
      subtype: r.subtype,
      attribute: r.attribute,
      race: r.race,
      level: r.level,
      atk: r.atk,
      def: r.def,
      linkRating: r.linkRating,
      pendulumScale: r.pendulumScale,
      text: r.text,
    });
  }
  const sets = new Map<string, NormalizedSet>();
  for (const r of setRows) {
    sets.set(r.id, {
      id: r.id,
      name: r.name,
      sourceName: r.sourceName,
      code: r.code,
      releaseDate: r.releaseDate ? r.releaseDate.toISOString().slice(0, 10) : null,
      expectedPrintings: r.expectedPrintings,
      boxArtSource: r.boxArtSource,
      listComplete: r.listComplete,
    });
  }
  return {
    cards,
    sets,
    printings: new Map(printingRows.map((p) => [p.id, p])),
    missing: missingRows[0]?.n ?? 0,
  };
}

const sameCard = (a: NormalizedCard, b: NormalizedCard) =>
  a.artPasscodes.join() === b.artPasscodes.join() &&
  a.name === b.name &&
  a.kind === b.kind &&
  a.subtype === b.subtype &&
  a.attribute === b.attribute &&
  a.race === b.race &&
  a.level === b.level &&
  a.atk === b.atk &&
  a.def === b.def &&
  a.linkRating === b.linkRating &&
  a.pendulumScale === b.pendulumScale &&
  a.text === b.text;

const sameSet = (a: NormalizedSet, b: NormalizedSet) =>
  a.name === b.name &&
  a.sourceName === b.sourceName &&
  a.code === b.code &&
  a.releaseDate === b.releaseDate &&
  a.expectedPrintings === b.expectedPrintings &&
  a.boxArtSource === b.boxArtSource &&
  a.listComplete === b.listComplete;

const samePrinting = (a: NormalizedPrinting, b: NormalizedPrinting) =>
  a.passcode === b.passcode &&
  a.setId === b.setId &&
  a.setCode === b.setCode &&
  a.rarity === b.rarity &&
  a.language === b.language;

function diff<T>(rows: T[], find: (row: T) => T | undefined, same: (a: T, b: T) => boolean) {
  const changed: T[] = [];
  let inserted = 0;
  let unchanged = 0;
  for (const row of rows) {
    const before = find(row);
    if (before === undefined) {
      inserted++;
      changed.push(row);
    } else if (same(row, before)) {
      unchanged++;
    } else {
      changed.push(row);
    }
  }
  return { changed, inserted, unchanged };
}

function counts(d: { changed: unknown[]; inserted: number; unchanged: number }): ChangeCounts {
  return { inserted: d.inserted, updated: d.changed.length - d.inserted, unchanged: d.unchanged };
}

function* chunks<T>(rows: T[]): Generator<T[]> {
  for (let i = 0; i < rows.length; i += CHUNK) yield rows.slice(i, i + CHUNK);
}

async function upsertCards(tx: Prisma.TransactionClient, rows: NormalizedCard[], source: string) {
  await tx.$executeRaw`
    INSERT INTO cards (id, passcode, art_passcodes, name, kind, subtype, attribute, race, level,
                       atk, def, link_rating, pendulum_scale, text, source, source_updated_at)
    SELECT gen_random_uuid(), x.passcode, x."artPasscodes", x.name, x.kind::"CardKind",
           x.subtype, x.attribute,
           x.race, x.level, x.atk, x.def, x."linkRating", x."pendulumScale", x.text, ${source},
           now()
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
      passcode text, "artPasscodes" text[], name text, kind text, subtype text, attribute text, race text, level int,
      atk int, def int, "linkRating" int, "pendulumScale" int, text text)
    ON CONFLICT (passcode) DO UPDATE SET
      art_passcodes = EXCLUDED.art_passcodes, name = EXCLUDED.name, kind = EXCLUDED.kind, subtype = EXCLUDED.subtype,
      attribute = EXCLUDED.attribute, race = EXCLUDED.race, level = EXCLUDED.level,
      atk = EXCLUDED.atk, def = EXCLUDED.def, link_rating = EXCLUDED.link_rating,
      pendulum_scale = EXCLUDED.pendulum_scale, text = EXCLUDED.text,
      source = EXCLUDED.source, source_updated_at = EXCLUDED.source_updated_at`;
}

async function upsertSets(tx: Prisma.TransactionClient, rows: NormalizedSet[], source: string) {
  await tx.$executeRaw`
    INSERT INTO card_sets (id, code, name, source_name, release_date, expected_printings,
                           box_art_source, list_complete, source)
    SELECT x.id, x.code, x.name, x."sourceName", x."releaseDate"::date, x."expectedPrintings",
           x."boxArtSource", x."listComplete", ${source}
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
      id text, code text, name text, "sourceName" text, "releaseDate" text,
      "expectedPrintings" int, "boxArtSource" text, "listComplete" boolean)
    ON CONFLICT (id) DO UPDATE SET
      code = EXCLUDED.code, name = EXCLUDED.name, source_name = EXCLUDED.source_name,
      release_date = EXCLUDED.release_date, expected_printings = EXCLUDED.expected_printings,
      box_art_source = EXCLUDED.box_art_source,
      list_complete = EXCLUDED.list_complete, source = EXCLUDED.source`;
}

async function upsertPrintings(tx: Prisma.TransactionClient, rows: NormalizedPrinting[]) {
  await tx.$executeRaw`
    INSERT INTO printings (id, card_id, set_id, set_code, rarity, language)
    SELECT x.id, c.id, x."setId", x."setCode", x.rarity, x.language::"Language"
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
      id text, passcode text, "setId" text, "setCode" text, rarity text, language text)
    JOIN cards c ON c.passcode = x.passcode
    ON CONFLICT (id) DO UPDATE SET
      card_id = EXCLUDED.card_id, set_id = EXCLUDED.set_id, set_code = EXCLUDED.set_code,
      rarity = EXCLUDED.rarity, language = EXCLUDED.language`;
}
