import type { Card, CardSet, Printing } from '@ygo/shared';
import type {
  Card as CardRow,
  CardSet as CardSetRow,
  Printing as PrintingRow,
} from '../generated/prisma/client.js';

export function toCard(row: CardRow): Card {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    subtype: row.subtype,
    attribute: row.attribute,
    race: row.race,
    level: row.level,
    atk: row.atk,
    def: row.def,
    linkRating: row.linkRating,
    pendulumScale: row.pendulumScale,
    text: row.text,
  };
}

export function toCardSet(row: CardSetRow, totalCards: number): CardSet {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    releaseYear: row.releaseDate ? row.releaseDate.getUTCFullYear() : null,
    totalCards,
    listComplete: row.listComplete,
    source: row.source,
    boxArtUrl: row.boxArtSource ? `/images/sets/${row.id}.jpg` : null,
  };
}

/**
 * Image paths are served by this API (relative to its base URL), which mirrors the source.
 * The source does not say which artwork each printing uses, so every printing shows the
 * card's main artwork. Cards without a passcode (the sample catalog) have no image.
 */
export function cardImage(passcode: string | null): Printing['image'] {
  if (!passcode) return { thumbUrl: null, fullUrl: null };
  return {
    thumbUrl: `/images/cards/small/${passcode}.jpg`,
    fullUrl: `/images/cards/full/${passcode}.jpg`,
  };
}

export function toPrinting(row: PrintingRow, passcode: string | null): Printing {
  return {
    id: row.id,
    cardId: row.cardId,
    setId: row.setId,
    setCode: row.setCode,
    rarity: row.rarity,
    language: row.language,
    image: cardImage(passcode),
  };
}
