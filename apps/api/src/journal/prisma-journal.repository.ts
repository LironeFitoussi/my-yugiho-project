import { Injectable } from '@nestjs/common';
import {
  splitMinor,
  type CardsValue,
  type CreateOpeningBody,
  type CreatePurchaseBody,
  type Money,
  type Purchase,
} from '@ygo/shared';
import { toCard, toPrinting } from '../catalog/catalog.mappers.js';
import { PrismaService, type Tx } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PRICE_SOURCE } from '../prices/price-sync.js';
import {
  JournalError,
  JournalRepository,
  type OpeningCardRow,
  type OpeningRow,
} from './journal.repository.js';

const money = (amountMinor: number | null, currency: string | null): Money | null =>
  amountMinor === null || currency === null
    ? null
    : { amountMinor, currency: currency as Money['currency'] };

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class PrismaJournalRepository extends JournalRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listPurchases(userId: string): Promise<Purchase[]> {
    return this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.purchase.findMany({
        where: { userId },
        include: { set: { select: { name: true } }, _count: { select: { openings: true } } },
        orderBy: [{ purchasedOn: 'desc' }, { createdAt: 'desc' }],
      });
      return rows.map((r) => ({
        id: r.id,
        description: r.description,
        setId: r.setId,
        setName: r.set?.name ?? null,
        packCount: r.packCount,
        total: money(r.totalMinor, r.currency),
        purchasedOn: isoDate(r.purchasedOn),
        packsOpened: r._count.openings,
      }));
    });
  }

  async createPurchase(userId: string, body: CreatePurchaseBody): Promise<Purchase> {
    const id = await this.prisma.withUser(userId, async (tx) => {
      if (body.setId && !(await tx.cardSet.findUnique({ where: { id: body.setId } }))) {
        throw new JournalError('invalid', 'Unknown set');
      }
      const row = await tx.purchase.create({
        data: {
          userId,
          description: body.description,
          setId: body.setId ?? null,
          packCount: body.packCount,
          totalMinor: body.total?.amountMinor ?? null,
          currency: body.total?.currency ?? null,
          purchasedOn: new Date(`${body.purchasedOn}T00:00:00Z`),
        },
      });
      return row.id;
    });
    return (await this.listPurchases(userId)).find((p) => p.id === id)!;
  }

  async createOpening(userId: string, body: CreateOpeningBody) {
    const existing = await this.findByKey(userId, body.idempotencyKey);
    if (existing) return { id: existing, created: false };
    try {
      const id = await this.prisma.withUser(userId, (tx) => this.insertOpening(tx, userId, body));
      return { id, created: true };
    } catch (err) {
      // A concurrent request with the same key won the race: return its opening.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const raced = await this.findByKey(userId, body.idempotencyKey);
        if (raced) return { id: raced, created: false };
      }
      throw err;
    }
  }

  private findByKey(userId: string, idempotencyKey: string) {
    return this.prisma.withUser(userId, async (tx) => {
      const row = await tx.packOpening.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
        select: { id: true },
      });
      return row?.id ?? null;
    });
  }

  private async insertOpening(tx: Tx, userId: string, body: CreateOpeningBody): Promise<string> {
    if (!(await tx.cardSet.findUnique({ where: { id: body.setId }, select: { id: true } }))) {
      throw new JournalError('invalid', 'Unknown set');
    }
    const printingIds = [...new Set(body.cards.map((c) => c.printingId))];
    const printings = await tx.printing.findMany({
      where: { id: { in: printingIds } },
      select: { id: true, setId: true },
    });
    if (printings.length !== printingIds.length) {
      throw new JournalError('invalid', 'Unknown printing in the card list');
    }
    if (printings.some((p) => p.setId !== body.setId)) {
      throw new JournalError('invalid', 'Every card must come from the opened set');
    }

    let packIndex: number | null = null;
    let cost: Money | null = body.cost ?? null;
    if (body.purchaseId) {
      // Lock the purchase so two openings cannot take the same pack.
      const [purchase] = await tx.$queryRaw<
        Array<{
          packCount: number;
          totalMinor: number | null;
          currency: string | null;
          setId: string | null;
        }>
      >`
        SELECT pack_count AS "packCount", total_minor AS "totalMinor", currency::text AS currency,
               set_id AS "setId"
        FROM purchases WHERE id = ${body.purchaseId}::uuid AND user_id = ${userId}::uuid
        FOR UPDATE`;
      if (!purchase) throw new JournalError('not_found', 'Purchase not found');
      if (purchase.setId && purchase.setId !== body.setId) {
        throw new JournalError('invalid', 'The purchase is for another set');
      }
      const used = new Set(
        (
          await tx.packOpening.findMany({
            where: { purchaseId: body.purchaseId },
            select: { packIndex: true },
          })
        ).map((o) => o.packIndex),
      );
      packIndex =
        Array.from({ length: purchase.packCount }, (_, i) => i).find((i) => !used.has(i)) ?? null;
      if (packIndex === null) {
        throw new JournalError('conflict', 'Every pack of this purchase is already recorded');
      }
      // The pack's exact share of the purchase price; unknown stays unknown.
      cost =
        purchase.totalMinor === null
          ? null
          : money(
              splitMinor(purchase.totalMinor, purchase.packCount)[packIndex]!,
              purchase.currency,
            );
    }

    const opening = await tx.packOpening.create({
      data: {
        userId,
        idempotencyKey: body.idempotencyKey,
        setId: body.setId,
        openedOn: new Date(`${body.openedOn}T00:00:00Z`),
        purchaseId: body.purchaseId ?? null,
        packIndex,
        costMinor: cost?.amountMinor ?? null,
        currency: cost?.currency ?? null,
        cardCount: body.cardCount,
        note: body.note ?? null,
      },
    });
    if (body.cards.length) {
      await tx.packOpeningCard.createMany({
        data: body.cards.map((c) => ({ ...c, openingId: opening.id, userId })),
      });
      await tx.$executeRaw`
        INSERT INTO inventory_lots (id, user_id, printing_id, edition, condition, quantity,
                                    created_at, updated_at)
        SELECT gen_random_uuid(), ${userId}::uuid, x."printingId", x.edition::"Edition",
               x.condition::"Condition", x.quantity, now(), now()
        FROM jsonb_to_recordset(${JSON.stringify(body.cards)}::jsonb)
          AS x("printingId" text, edition text, condition text, quantity int)
        ON CONFLICT (user_id, printing_id, edition, condition)
        DO UPDATE SET quantity = inventory_lots.quantity + EXCLUDED.quantity, updated_at = now()`;
    }
    return opening.id;
  }

  deleteOpening(userId: string, openingId: string): Promise<void> {
    return this.prisma.withUser(userId, async (tx) => {
      const opening = await tx.packOpening.findFirst({
        where: { id: openingId, userId },
        include: { cards: true },
      });
      if (!opening) throw new JournalError('not_found', 'Opening not found');
      for (const card of opening.cards) {
        const key = {
          userId_printingId_edition_condition: {
            userId,
            printingId: card.printingId,
            edition: card.edition,
            condition: card.condition,
          },
        };
        const lot = await tx.inventoryLot.findUnique({ where: key });
        if (!lot || lot.quantity < card.quantity) {
          throw new JournalError(
            'conflict',
            'Some copies from this opening were already removed from your collection; ' +
              'adjust your copies first',
          );
        }
        if (lot.quantity === card.quantity) await tx.inventoryLot.delete({ where: key });
        else
          await tx.inventoryLot.update({
            where: key,
            data: { quantity: { decrement: card.quantity } },
          });
      }
      await tx.packOpening.delete({ where: { id: openingId } });
    });
  }

  listOpenings(userId: string, setId?: string): Promise<OpeningRow[]> {
    return this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.packOpening.findMany({
        where: { userId, ...(setId ? { setId } : {}) },
        include: {
          set: { select: { name: true } },
          purchase: { select: { id: true, description: true } },
        },
        orderBy: [{ openedOn: 'desc' }, { createdAt: 'desc' }],
      });
      const values = await this.values(
        tx,
        rows.map((r) => r.id),
      );
      return rows.map((r) => ({
        id: r.id,
        setId: r.setId,
        setName: r.set.name,
        openedOn: isoDate(r.openedOn),
        cost: money(r.costMinor, r.currency),
        cardCount: r.cardCount,
        purchase: r.purchase,
        note: r.note,
        ...(values.get(r.id) ?? { valueNow: emptyValue(), valueAtOpening: emptyValue() }),
      }));
    });
  }

  async getOpening(userId: string, openingId: string) {
    const opening = (await this.listOpenings(userId)).find((o) => o.id === openingId);
    if (!opening) return null;
    const cards = await this.prisma.withUser(userId, async (tx) => {
      const rows = await tx.packOpeningCard.findMany({
        where: { openingId, userId },
        include: { printing: { include: { card: true } } },
      });
      const prices = await tx.$queryRaw<
        Array<{ printingId: string; amountMinor: number; confirmedAt: Date }>
      >`
        SELECT DISTINCT ON (printing_id) printing_id AS "printingId", amount_minor AS "amountMinor",
               confirmed_at AS "confirmedAt"
        FROM price_observations
        WHERE source = ${PRICE_SOURCE} AND currency = 'USD'
          AND printing_id = ANY(${rows.map((r) => r.printingId)})
        ORDER BY printing_id, observed_at DESC`;
      const byPrinting = new Map(prices.map((p) => [p.printingId, p]));
      return rows
        .map(({ printing: { card, ...printing }, ...row }): OpeningCardRow => ({
          printing: toPrinting(printing, card.passcode),
          card: toCard(card),
          edition: row.edition,
          condition: row.condition,
          quantity: row.quantity,
          price: byPrinting.get(row.printingId) ?? null,
        }))
        .sort((a, b) =>
          a.printing.setCode.localeCompare(b.printing.setCode, 'en', { numeric: true }),
        );
    });
    return { opening, cards };
  }

  /** Known USD value of each opening's cards, now and with prices known on its opening day. */
  private async values(tx: Tx, openingIds: string[]) {
    if (openingIds.length === 0)
      return new Map<string, { valueNow: CardsValue; valueAtOpening: CardsValue }>();
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        listed: number;
        nowValue: number;
        nowPriced: number;
        atValue: number;
        atPriced: number;
      }>
    >`
      SELECT oc.opening_id AS id,
             SUM(oc.quantity)::int AS listed,
             COALESCE(SUM(oc.quantity * now_p.amount_minor), 0)::int AS "nowValue",
             COALESCE(SUM(oc.quantity) FILTER (WHERE now_p.amount_minor IS NOT NULL), 0)::int AS "nowPriced",
             COALESCE(SUM(oc.quantity * at_p.amount_minor), 0)::int AS "atValue",
             COALESCE(SUM(oc.quantity) FILTER (WHERE at_p.amount_minor IS NOT NULL), 0)::int AS "atPriced"
      FROM pack_opening_cards oc
      JOIN pack_openings o ON o.id = oc.opening_id
      LEFT JOIN LATERAL (
        SELECT amount_minor FROM price_observations
        WHERE printing_id = oc.printing_id AND source = ${PRICE_SOURCE} AND currency = 'USD'
        ORDER BY observed_at DESC LIMIT 1
      ) now_p ON true
      LEFT JOIN LATERAL (
        SELECT amount_minor FROM price_observations
        WHERE printing_id = oc.printing_id AND source = ${PRICE_SOURCE} AND currency = 'USD'
          AND observed_at < (o.opened_on + 1)::timestamp
        ORDER BY observed_at DESC LIMIT 1
      ) at_p ON true
      WHERE oc.opening_id = ANY(${openingIds}::uuid[])
      GROUP BY oc.opening_id`;
    return new Map(
      rows.map((r) => [
        r.id,
        {
          valueNow: {
            knownValue: { amountMinor: r.nowValue, currency: 'USD' as const },
            pricedCards: r.nowPriced,
            listedCards: r.listed,
          },
          valueAtOpening: {
            knownValue: { amountMinor: r.atValue, currency: 'USD' as const },
            pricedCards: r.atPriced,
            listedCards: r.listed,
          },
        },
      ]),
    );
  }
}

function emptyValue(): CardsValue {
  return { knownValue: { amountMinor: 0, currency: 'USD' }, pricedCards: 0, listedCards: 0 };
}
