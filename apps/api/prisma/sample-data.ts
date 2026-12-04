import type { Rarity } from '../src/generated/prisma/client.js';

/**
 * SAMPLE catalog for development and tests only.
 *
 * Each set holds a short hand-picked sample, not the real set list, so every set is stored
 * with listComplete = false. Set codes and rarities are illustrative and unverified, card
 * text is a placeholder, passcodes are left empty, and there are no prices or images.
 * The real catalog import replaces this data.
 */

type CardSeed = {
  name: string;
  kind: 'monster' | 'spell' | 'trap';
  subtype: string;
  attribute: string | null;
  race: string | null;
  level: number | null;
  atk: number | null;
  def: number | null;
};

const monster = (
  _ref: string,
  name: string,
  subtype: string,
  attribute: string,
  race: string,
  level: number,
  atk: number,
  def: number,
): [string, CardSeed] => [
  _ref,
  { name, kind: 'monster', subtype, attribute, race, level, atk, def },
];

const spellTrap = (
  _ref: string,
  name: string,
  kind: 'spell' | 'trap',
  subtype: string,
): [string, CardSeed] => [
  _ref,
  { name, kind, subtype, attribute: null, race: null, level: null, atk: null, def: null },
];

/** Keyed by a local reference used only to link printings below. */
export const sampleCards: Array<[string, CardSeed]> = [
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

type PrintingSeed = { cardId: string; code: string; rarity: Rarity };

export const sampleSets: Array<{
  id: string;
  name: string;
  code: string;
  releaseYear: number;
  printings: PrintingSeed[];
}> = [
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

/** Sample lots given to each seeded user: [set id, set code, rarity, condition, quantity]. */
export const sampleLots = [
  ['lob', 'LOB-001', 'ultra_rare', 'near_mint', 2],
  ['lob', 'LOB-001', 'ultra_rare', 'played', 1],
  ['lob', 'LOB-005', 'ultra_rare', 'near_mint', 1],
  ['lob', 'LOB-007', 'super_rare', 'excellent', 3],
  ['lob', 'LOB-073', 'common', 'good', 1],
  ['mrd', 'MRD-125', 'rare', 'near_mint', 1],
  ['mrd', 'MRD-125', 'secret_rare', 'mint', 1],
  ['mrd', 'MRD-003', 'ultra_rare', 'light_played', 1],
] as const;
