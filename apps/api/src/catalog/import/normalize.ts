import { isKnownRarity, raritySlug, type CardKind, type KnownRarity } from '@ygo/shared';
import type { YgoCard, YgoSet } from './ygoprodeck.schemas.js';

/**
 * Pure mapping from YGOPRODeck data to the catalog model. Nothing is invented: values the
 * source does not state stay null, rarities the app cannot map become "unknown", and records
 * the source contradicts itself on are skipped and reported.
 */

export type NormalizedCard = {
  passcode: string;
  /** Passcodes of all artworks, including `passcode`, sorted. */
  artPasscodes: string[];
  name: string;
  kind: CardKind;
  subtype: string | null;
  attribute: string | null;
  race: string | null;
  level: number | null;
  atk: number | null;
  def: number | null;
  linkRating: number | null;
  pendulumScale: number | null;
  text: string;
};

export type NormalizedSet = {
  id: string;
  name: string;
  sourceName: string;
  code: string;
  /** YYYY-MM-DD, or null when the source has no TCG date. */
  releaseDate: string | null;
  expectedPrintings: number | null;
  /** Source URL of the box art, only when it is on the source's image host. */
  boxArtSource: string | null;
  /** True when the imported distinct set codes match the source's own count. */
  listComplete: boolean;
};

export type NormalizedPrinting = {
  id: string;
  passcode: string;
  setId: string;
  setCode: string;
  rarity: string;
  language: 'en';
};

export type ImportIssues = {
  /** Source rarity names stored as "unknown", with how many printings had each. */
  unmappedRarities: Record<string, number>;
  /** One set code and rarity listed on several different cards; none of them is imported. */
  ambiguousPrintings: Array<{
    setId: string;
    setCode: string;
    rarity: string;
    passcodes: string[];
  }>;
  /** Identical printing rows listed more than once by the source (imported once). */
  duplicatePrintings: number;
  /** Set names used by cards but missing from the source's set list. */
  setsNotInList: string[];
};

export type NormalizedCatalog = {
  cards: NormalizedCard[];
  sets: NormalizedSet[];
  printings: NormalizedPrinting[];
  issues: ImportIssues;
};

/** Source spellings that clearly name a known rarity. */
const RARITY_ALIASES: Record<string, KnownRarity> = {
  starfoil: 'starfoil_rare',
  extra_secret: 'extra_secret_rare',
};

export function mapRarity(sourceName: string): KnownRarity {
  const slug = raritySlug(sourceName);
  if (slug !== 'unknown' && isKnownRarity(slug)) return slug;
  return RARITY_ALIASES[slug] ?? 'unknown';
}

/** Set names differ only in case at the source sometimes, so sets are keyed by their slug. */
export function setSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function passcodeOf(id: number): string {
  return String(id).padStart(8, '0');
}

export function printingIdOf(setCode: string, rarity: string): string {
  return `${setCode}-${rarity}-en`.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
}

export function normalizeCard(card: YgoCard): NormalizedCard {
  const frame = card.frameType;
  const kind: CardKind =
    frame === 'spell' || frame === 'trap' || frame === 'skill' || frame === 'token'
      ? frame
      : 'monster';
  const isMonsterLike = kind === 'monster' || kind === 'token';
  const passcode = passcodeOf(card.id);
  return {
    passcode,
    artPasscodes: [
      ...new Set([passcode, ...(card.card_images ?? []).map((i) => passcodeOf(i.id))]),
    ].sort(),
    name: card.name,
    kind,
    // Spells and traps carry their property ("Quick-Play", "Continuous") in `race`.
    subtype:
      kind === 'spell' || kind === 'trap'
        ? (card.race ?? null)
        : kind === 'monster'
          ? card.type.replace(/\s*Monster$/, '') || null
          : null,
    attribute: isMonsterLike ? (card.attribute ?? null) : null,
    // For skills the source puts the duelist's name in `race`.
    race: kind === 'spell' || kind === 'trap' ? null : (card.race ?? null),
    level: isMonsterLike ? (card.level ?? null) : null,
    atk: isMonsterLike ? (card.atk ?? null) : null,
    def: isMonsterLike ? (card.def ?? null) : null,
    linkRating: kind === 'monster' ? (card.linkval ?? null) : null,
    pendulumScale: kind === 'monster' ? (card.scale ?? null) : null,
    text: card.desc ?? '',
  };
}

/**
 * Maps a set list and card list to catalog rows. With `onlySet`, keeps just that set (by
 * name, case-insensitive) and the cards printed in it.
 */
export function normalizeCatalog(
  sourceSets: YgoSet[],
  sourceCards: YgoCard[],
  options: { onlySet?: string } = {},
): NormalizedCatalog {
  const only = options.onlySet === undefined ? undefined : setSlug(options.onlySet);
  const issues: ImportIssues = {
    unmappedRarities: {},
    ambiguousPrintings: [],
    duplicatePrintings: 0,
    setsNotInList: [],
  };

  // Sets from the list, keyed by slug.
  const listed = new Map<string, YgoSet>();
  for (const s of sourceSets) {
    const key = setSlug(s.set_name);
    if (only !== undefined && key !== only) continue;
    const known = listed.get(key);
    if (known) assertSameSet(known.set_name, s.set_name);
    else listed.set(key, s);
  }

  // Printings, grouped by id to catch contradictions.
  const byId = new Map<string, NormalizedPrinting[]>();
  const unlisted = new Map<string, { name: string; code: string }>();
  const cardsInScope = new Map<string, YgoCard>();
  for (const card of sourceCards) {
    const passcode = passcodeOf(card.id);
    if (only === undefined) cardsInScope.set(passcode, card);
    for (const entry of card.card_sets ?? []) {
      const setId = setSlug(entry.set_name);
      if (only !== undefined && setId !== only) continue;
      cardsInScope.set(passcode, card);
      const known = listed.get(setId)?.set_name ?? unlisted.get(setId)?.name;
      if (known !== undefined) assertSameSet(known, entry.set_name);
      else unlisted.set(setId, { name: entry.set_name, code: entry.set_code.split('-')[0]! });
      const rarity = mapRarity(entry.set_rarity);
      if (rarity === 'unknown') {
        issues.unmappedRarities[entry.set_rarity] =
          (issues.unmappedRarities[entry.set_rarity] ?? 0) + 1;
      }
      const printing: NormalizedPrinting = {
        id: printingIdOf(entry.set_code, rarity),
        passcode,
        setId,
        setCode: entry.set_code,
        rarity,
        language: 'en',
      };
      const group = byId.get(printing.id);
      if (group) group.push(printing);
      else byId.set(printing.id, [printing]);
    }
  }

  const printings: NormalizedPrinting[] = [];
  for (const group of byId.values()) {
    const first = group[0]!;
    const distinct = new Set(group.map((p) => `${p.setId}|${p.passcode}`));
    if (distinct.size === 1) {
      printings.push(first);
      issues.duplicatePrintings += group.length - 1;
    } else {
      issues.ambiguousPrintings.push({
        setId: first.setId,
        setCode: first.setCode,
        rarity: first.rarity,
        passcodes: [...new Set(group.map((p) => p.passcode))].sort(),
      });
    }
  }
  printings.sort((a, b) => a.id.localeCompare(b.id));

  const codesPerSet = new Map<string, Set<string>>();
  for (const p of printings) {
    const codes = codesPerSet.get(p.setId);
    if (codes) codes.add(p.setCode);
    else codesPerSet.set(p.setId, new Set([p.setCode]));
  }

  const sets: NormalizedSet[] = [];
  for (const [id, s] of listed) {
    const imported = codesPerSet.get(id)?.size ?? 0;
    sets.push({
      id,
      name: s.set_name,
      sourceName: s.set_name,
      code: s.set_code,
      releaseDate: validDate(s.tcg_date),
      expectedPrintings: s.num_of_cards,
      boxArtSource: imageUrl(s.set_image),
      listComplete: s.num_of_cards > 0 && imported === s.num_of_cards,
    });
  }
  for (const [id, s] of unlisted) {
    issues.setsNotInList.push(s.name);
    sets.push({
      id,
      name: s.name,
      sourceName: s.name,
      code: s.code,
      releaseDate: null,
      expectedPrintings: null,
      boxArtSource: null,
      listComplete: false,
    });
  }
  sets.sort((a, b) => a.id.localeCompare(b.id));
  issues.setsNotInList.sort();
  issues.ambiguousPrintings.sort((a, b) => a.setCode.localeCompare(b.setCode));

  const cards = [...cardsInScope.values()]
    .map(normalizeCard)
    .sort((a, b) => a.passcode.localeCompare(b.passcode));

  return { cards, sets, printings, issues };
}

/** Only images on the source's own host are mirrored. */
export const SOURCE_IMAGE_HOST = 'images.ygoprodeck.com';

function imageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === SOURCE_IMAGE_HOST ? url.href : null;
  } catch {
    return null;
  }
}

function validDate(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/**
 * The source sometimes spells one set's name with different capitalisation; those are the same
 * set. Two genuinely different names with the same slug would merge silently, so refuse.
 */
function assertSameSet(a: string, b: string) {
  if (a.toLowerCase() !== b.toLowerCase()) {
    throw new Error(`Set names "${a}" and "${b}" map to the same id; resolve before importing`);
  }
}
