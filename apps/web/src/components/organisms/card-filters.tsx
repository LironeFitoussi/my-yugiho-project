import { rarityLabel, type OwnershipFilter, type Rarity } from '@ygo/shared';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

export type CardFilterValues = {
  ownership: OwnershipFilter;
  rarity: Rarity | undefined;
  q: string | undefined;
  sort: 'code' | 'name';
};

/** Filter bar for a set. The parent owns the values (kept in the URL). */
export function CardFilters({
  values,
  rarities,
  onChange,
}: {
  values: CardFilterValues;
  /** Rarities present in the set, in display order. */
  rarities: Rarity[];
  onChange: (next: Partial<CardFilterValues>) => void;
}) {
  // Keep a rarity from the URL selectable even if the set does not (or no longer) has it.
  const rarityOptions =
    values.rarity && !rarities.includes(values.rarity) ? [...rarities, values.rarity] : rarities;
  // Local text so typing stays responsive; pushed to the URL after a short pause.
  const [text, setText] = useState(values.q ?? '');
  // When the URL changes from outside (Back, a shared link), adopt it during render.
  const [syncedQ, setSyncedQ] = useState(values.q);
  if (values.q !== syncedQ) {
    setSyncedQ(values.q);
    setText(values.q ?? '');
  }
  useEffect(() => {
    if (text === (values.q ?? '')) return;
    const timer = setTimeout(() => onChange({ q: text || undefined }), 250);
    return () => clearTimeout(timer);
  }, [text, values.q, onChange]);

  return (
    <div className="flex flex-wrap items-end gap-3" role="search" aria-label="Filter cards">
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
        Search
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Name or code"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Show
        <NativeSelect
          value={values.ownership}
          onChange={(e) => onChange({ ownership: e.target.value as OwnershipFilter })}
        >
          <option value="all">All cards</option>
          <option value="owned">Owned</option>
          <option value="missing">Missing</option>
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
          {rarityOptions.map((r) => (
            <option key={r} value={r}>
              {rarityLabel(r)}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Sort
        <NativeSelect
          value={values.sort}
          onChange={(e) => onChange({ sort: e.target.value as 'code' | 'name' })}
        >
          <option value="code">Set code</option>
          <option value="name">Name</option>
        </NativeSelect>
      </label>
    </div>
  );
}
