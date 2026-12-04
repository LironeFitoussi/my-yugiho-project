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
    // Image storage arrives with the catalog import; until then the UI shows a placeholder.
    boxArtUrl: null,
  };
}

export function toPrinting(row: PrintingRow): Printing {
  return {
    id: row.id,
    cardId: row.cardId,
    setId: row.setId,
    setCode: row.setCode,
    rarity: row.rarity,
    language: row.language,
    image: { thumbUrl: null, fullUrl: null },
  };
}
