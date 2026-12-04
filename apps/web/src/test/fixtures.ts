import type { CardDetail, SetCardEntry, SetDetail, TrackedSetSummary } from '@ygo/shared';

const set = {
  id: 'mrd',
  name: 'Metal Raiders (sample)',
  code: 'MRD',
  releaseYear: 2002,
  totalCards: 120,
  listComplete: true,
  source: 'test',
  boxArtUrl: null,
};

export const trackedSets: { items: TrackedSetSummary[]; total: number } = {
  items: [{ set, completion: { owned: 10, total: 120, percent: 8.33 } }],
  total: 1,
};

export const setDetail: SetDetail = {
  ...trackedSets.items[0]!,
  tracked: true,
  rarities: ['common'],
};

const entry = (code: string, name: string, owned: number): SetCardEntry => ({
  printing: {
    id: `p-${code}`,
    cardId: `c-${code}`,
    setId: 'mrd',
    setCode: code,
    rarity: 'common',
    language: 'en',
    image: { thumbUrl: null, fullUrl: null },
  },
  card: {
    id: `c-${code}`,
    name,
    kind: 'monster',
    subtype: 'Normal',
    attribute: 'DARK',
    race: 'Fiend',
    level: 6,
    atk: 2500,
    def: 1200,
    linkRating: null,
    pendulumScale: null,
    text: 'Sample text.',
  },
  ownedQuantity: owned,
});

export const setCards = {
  items: [entry('MRD-003', 'Summoned Skull', 1), entry('MRD-047', 'Harpie Lady', 0)],
  total: 2,
};

export const cardDetail: CardDetail = {
  card: setCards.items[0]!.card,
  printing: setCards.items[0]!.printing,
  set,
  alternatePrintings: [],
  inventory: [
    {
      id: 'lot-1',
      printingId: 'p-MRD-003',
      edition: 'unknown',
      condition: 'near_mint',
      quantity: 1,
    },
  ],
  price: { status: 'unknown' },
};

export const profile = {
  userId: '11111111-1111-4111-8111-111111111111',
  displayName: null,
  preferredView: 'grid' as const,
  preferredCurrency: 'USD',
};
