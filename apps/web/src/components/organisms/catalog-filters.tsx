import {
  RARITIES,
  rarityLabel,
  type CardKind,
  type OwnershipFilter,
  type Rarity,
} from '@ygo/shared';
import { NativeSelect } from '@/components/ui/native-select';

export type CatalogFilterValues = {
  kind: CardKind | undefined;
  rarity: Rarity | undefined;
  ownership: OwnershipFilter;
};

const KIND_LABELS: Record<CardKind, string> = {
  monster: 'Monsters',
  spell: 'Spells',
  trap: 'Traps',
  skill: 'Skills',
  token: 'Tokens',
};

const RARITY_OPTIONS = Object.keys(RARITIES) as Rarity[];

/** Card filters for the catalog. The parent owns the values (kept in the URL). */
export function CatalogFilters({
  values,
  onChange,
}: {
  values: CatalogFilterValues;
  onChange: (next: Partial<CatalogFilterValues>) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Filter cards">
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Type
        <NativeSelect
          value={values.kind ?? ''}
          onChange={(e) =>
            onChange({ kind: (e.target.value || undefined) as CardKind | undefined })
          }
        >
          <option value="">All types</option>
          {(Object.keys(KIND_LABELS) as CardKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Rarity
        <NativeSelect
          value={values.rarity ?? ''}
          onChange={(e) =>
            onChange({ rarity: (e.target.value || undefined) as Rarity | undefined })
          }
        >
          <option value="">Any rarity</option>
          {RARITY_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {rarityLabel(r)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Show
        <NativeSelect
          value={values.ownership}
          onChange={(e) => onChange({ ownership: e.target.value as OwnershipFilter })}
        >
          <option value="all">All cards</option>
          <option value="owned">Owned</option>
          <option value="missing">Not owned</option>
        </NativeSelect>
      </label>
    </div>
  );
}
