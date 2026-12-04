import {
  CONDITION_LABELS,
  EDITION_LABELS,
  type CardSet,
  type CatalogEntry,
  type Condition,
  type Edition,
} from '@ygo/shared';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';
import { SearchInput } from '@/components/molecules/search-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

/** Chooses the set a pack came from: search, then pick one result. */
export function SetPicker({
  query,
  onQuery,
  results,
  selected,
  onSelect,
  locked,
}: {
  query: string | undefined;
  onQuery: (q: string | undefined) => void;
  results: CardSet[];
  selected: { id: string; name: string } | null;
  onSelect: (set: { id: string; name: string } | null) => void;
  /** Set fixed by the purchase. */
  locked?: boolean;
}) {
  if (selected) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Set:</span>
        <span className="font-medium">{selected.name}</span>
        {!locked && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelect(null)}>
            Change
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <SearchInput label="Set" value={query} onChange={onQuery} placeholder="Set name or code" />
      {results.length > 0 && (
        <ul className="flex flex-col divide-y rounded-md border" aria-label="Matching sets">
          {results.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onSelect({ id: s.id, name: s.name })}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="flex-1">{s.name}</span>
                <SetCode code={s.code} />
                <span className="text-muted-foreground">{s.releaseYear ?? ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Finds a card in the chosen set and adds it to the pack. */
export function CardPicker({
  query,
  onQuery,
  results,
  onAdd,
}: {
  query: string | undefined;
  onQuery: (q: string | undefined) => void;
  results: CatalogEntry[];
  onAdd: (entry: CatalogEntry) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        label="Find a card in this set"
        value={query}
        onChange={onQuery}
        placeholder="Name or set code, e.g. MRD-003"
      />
      {results.length > 0 && (
        <ul className="flex flex-col divide-y rounded-md border" aria-label="Matching cards">
          {results.map((e) => (
            <li key={e.printing.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
              <span className="flex-1">{e.card.name}</span>
              <SetCode code={e.printing.setCode} />
              <RarityBadge rarity={e.printing.rarity} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onAdd(e)}
                aria-label={`Add ${e.card.name}, ${e.printing.setCode}`}
              >
                <PlusIcon /> Add
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type PackRow = {
  entry: CatalogEntry;
  edition: Edition;
  condition: Condition;
  quantity: number;
};

/** The cards listed for the pack, each with its edition, condition and count. */
export function PackRowsEditor({
  rows,
  onChange,
}: {
  rows: PackRow[];
  onChange: (rows: PackRow[]) => void;
}) {
  const update = (i: number, patch: Partial<PackRow>) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No cards listed yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y rounded-md border" aria-label="Cards in this pack">
      {rows.map((r, i) => (
        <li key={i} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
          <span className="min-w-40 flex-1 font-medium">{r.entry.card.name}</span>
          <SetCode code={r.entry.printing.setCode} />
          <RarityBadge rarity={r.entry.printing.rarity} />
          <NativeSelect
            aria-label={`Edition of ${r.entry.card.name}`}
            value={r.edition}
            onChange={(e) => update(i, { edition: e.target.value as Edition })}
          >
            {(Object.keys(EDITION_LABELS) as Edition[]).map((ed) => (
              <option key={ed} value={ed}>
                {EDITION_LABELS[ed]}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label={`Condition of ${r.entry.card.name}`}
            value={r.condition}
            onChange={(e) => update(i, { condition: e.target.value as Condition })}
          >
            {(Object.keys(CONDITION_LABELS) as Condition[]).map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c]}
              </option>
            ))}
          </NativeSelect>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            className="w-16"
            aria-label={`Copies of ${r.entry.card.name}`}
            value={r.quantity}
            onChange={(e) =>
              update(i, {
                quantity: Math.max(1, Math.min(100, Math.trunc(Number(e.target.value)) || 1)),
              })
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${r.entry.card.name}`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            <Trash2Icon />
          </Button>
        </li>
      ))}
    </ul>
  );
}
