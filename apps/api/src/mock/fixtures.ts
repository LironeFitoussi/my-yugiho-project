import type { Card, CardSet, Condition, InventoryLot, Printing, Rarity } from '@ygo/shared';

/**
 * SAMPLE DATA for UX development only (phase 1).
 *
 * Each set below contains a short hand-picked sample, not the real full set list, and its
 * `totalCards` is the size of that sample. Set codes and rarities are illustrative and have
 * not been verified against the official lists. No prices are included: every price is
 * reported as unknown. Images are null so the UI shows its placeholder (no hotlinking).
 *
 * Phase 2 replaces this module with the real catalog imported into Postgres.
 */

type CardSeed = Omit<Card, 'text'> & { text?: string };

const monster = (
  id: string,
  name: string,
  subtype: string,
  attribute: string,
  race: string,
  level: number,
  atk: number,
  def: number,
): CardSeed => ({ id, name, kind: 'monster', subtype, attribute, race, level, atk, def });

const spellTrap = (
  id: string,
  name: string,
  kind: 'spell' | 'trap',
  subtype: string,
): CardSeed => ({
  id,
  name,
  kind,
  subtype,
  attribute: null,
  race: null,
  level: null,
  atk: null,
  def: null,
});

const cardSeeds: CardSeed[] = [
  monster('89631139', 'Blue-Eyes White Dragon', 'Normal', 'LIGHT', 'Dragon', 8, 3000, 2500),
  monster('46986414', 'Dark Magician', 'Normal', 'DARK', 'Spellcaster', 7, 2500, 2100),
  monster('91152256', 'Celtic Guardian', 'Normal', 'EARTH', 'Warrior', 4, 1400, 1200),
  monster('06368038', 'Gaia The Fierce Knight', 'Normal', 'EARTH', 'Warrior', 7, 2300, 2100),
  monster('74677422', 'Red-Eyes Black Dragon', 'Normal', 'DARK', 'Dragon', 7, 2400, 2000),
  monster('33396948', 'Exodia the Forbidden One', 'Effect', 'DARK', 'Spellcaster', 3, 1000, 1000),
  monster('15025844', 'Mystical Elf', 'Normal', 'LIGHT', 'Spellcaster', 4, 800, 2000),
  monster('41392891', 'Feral Imp', 'Normal', 'DARK', 'Fiend', 4, 1300, 1400),
  spellTrap('83764718', 'Monster Reborn', 'spell', 'Normal'),
  spellTrap('12580477', 'Raigeki', 'spell', 'Normal'),
  spellTrap('04206964', 'Trap Hole', 'trap', 'Normal'),
  spellTrap('53129443', 'Dark Hole', 'spell', 'Normal'),
  monster('70781052', 'Summoned Skull', 'Normal', 'DARK', 'Fiend', 6, 2500, 1200),
  monster('11549357', 'Harpie Lady', 'Normal', 'WIND', 'Winged Beast', 4, 1300, 1400),
  monster(
    '97590747',
    'La Jinn the Mystical Genie of the Lamp',
    'Normal',
    'DARK',
    'Fiend',
    4,
    1800,
    1000,
  ),
  spellTrap('44095762', 'Mirror Force', 'trap', 'Normal'),
  spellTrap('05318639', 'Mystical Space Typhoon', 'spell', 'Quick-Play'),
  spellTrap('55144522', 'Pot of Greed', 'spell', 'Normal'),
  monster('38033121', 'Dark Magician Girl', 'Effect', 'DARK', 'Spellcaster', 6, 2000, 1700),
  spellTrap('19613556', 'Heavy Storm', 'spell', 'Normal'),
  spellTrap('17814387', 'Swords of Revealing Light', 'spell', 'Normal'),
];

export const cards: Card[] = cardSeeds.map((c) => ({
  ...c,
  text: c.text ?? 'Sample card text. The official text is imported with the real catalog.',
}));

type PrintingSeed = { cardId: string; code: string; rarity: Rarity };

const setSeeds: Array<Omit<CardSet, 'totalCards' | 'boxArtUrl'> & { printings: PrintingSeed[] }> = [
  {
    id: 'lob',
    name: 'Legend of Blue Eyes White Dragon (sample)',
    code: 'LOB',
    releaseYear: 2002,
    printings: [
      { cardId: '89631139', code: 'LOB-001', rarity: 'ultra_rare' },
      { cardId: '46986414', code: 'LOB-005', rarity: 'ultra_rare' },
      { cardId: '06368038', code: 'LOB-006', rarity: 'ultra_rare' },
      { cardId: '91152256', code: 'LOB-007', rarity: 'super_rare' },
      { cardId: '74677422', code: 'LOB-070', rarity: 'ultra_rare' },
      { cardId: '33396948', code: 'LOB-124', rarity: 'ultra_rare' },
      { cardId: '15025844', code: 'LOB-073', rarity: 'common' },
      { cardId: '41392891', code: 'LOB-068', rarity: 'common' },
      { cardId: '83764718', code: 'LOB-118', rarity: 'super_rare' },
      { cardId: '12580477', code: 'LOB-053', rarity: 'super_rare' },
      { cardId: '04206964', code: 'LOB-119', rarity: 'common' },
      { cardId: '53129443', code: 'LOB-052', rarity: 'super_rare' },
    ],
  },
  {
    id: 'mrd',
    name: 'Metal Raiders (sample)',
    code: 'MRD',
    releaseYear: 2002,
    printings: [
      { cardId: '70781052', code: 'MRD-003', rarity: 'ultra_rare' },
      { cardId: '11549357', code: 'MRD-047', rarity: 'common' },
      { cardId: '97590747', code: 'MRD-048', rarity: 'common' },
      { cardId: '44095762', code: 'MRD-138', rarity: 'ultra_rare' },
      { cardId: '55144522', code: 'MRD-125', rarity: 'rare' },
      // Same logical card at two rarities: owning both must still count once.
      { cardId: '55144522', code: 'MRD-125', rarity: 'secret_rare' },
    ],
  },
  {
    id: 'srl',
    name: 'Spell Ruler (sample)',
    code: 'SRL',
    releaseYear: 2002,
    printings: [
      { cardId: '38033121', code: 'SRL-000', rarity: 'common' },
      { cardId: '19613556', code: 'SRL-097', rarity: 'super_rare' },
      { cardId: '17814387', code: 'SRL-061', rarity: 'super_rare' },
      { cardId: '05318639', code: 'SRL-047', rarity: 'super_rare' },
    ],
  },
];

export const printings: Printing[] = setSeeds.flatMap((set) =>
  set.printings.map((p) => ({
    id: `${set.id}-${p.code.toLowerCase()}-${p.rarity}-en`,
    cardId: p.cardId,
    setId: set.id,
    setCode: p.code,
    rarity: p.rarity,
    edition: 'unlimited' as const,
    language: 'en' as const,
    image: { thumbUrl: null, fullUrl: null },
  })),
);

export const sets: CardSet[] = setSeeds.map(({ printings: setPrintings, ...set }) => ({
  ...set,
  totalCards: new Set(setPrintings.map((p) => p.cardId)).size,
  boxArtUrl: null,
}));

/** The single mock user of phase 1. Phase 2 derives the user from the verified Supabase JWT. */
export const MOCK_USER_ID = 'mock-user';

export const trackedSetIds: Record<string, string[]> = {
  [MOCK_USER_ID]: ['lob', 'mrd', 'srl'],
};

const lot = (printingId: string, condition: Condition, quantity: number): InventoryLot => ({
  id: `lot-${printingId}-${condition}`,
  printingId,
  language: 'en',
  condition,
  quantity,
});

export const inventory: Record<string, InventoryLot[]> = {
  [MOCK_USER_ID]: [
    lot('lob-lob-001-ultra_rare-en', 'near_mint', 2),
    lot('lob-lob-001-ultra_rare-en', 'played', 1),
    lot('lob-lob-005-ultra_rare-en', 'near_mint', 1),
    lot('lob-lob-007-super_rare-en', 'excellent', 3),
    lot('lob-lob-073-common-en', 'good', 1),
    lot('mrd-mrd-125-rare-en', 'near_mint', 1),
    lot('mrd-mrd-125-secret_rare-en', 'mint', 1),
    lot('mrd-mrd-003-ultra_rare-en', 'light_played', 1),
  ],
};
