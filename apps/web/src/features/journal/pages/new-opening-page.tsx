import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { Currency, parseDecimalMinor, type CreateOpeningBody } from '@ygo/shared';
import { useState } from 'react';
import { PageHeader } from '@/components/molecules/page-header';
import {
  CardPicker,
  PackRowsEditor,
  SetPicker,
  type PackRow,
} from '@/components/organisms/opening-pickers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useCatalogPrintings } from '@/features/catalog/hooks/use-catalog-printings';
import { useCatalogSets } from '@/features/catalog/hooks/use-catalog-sets';
import { todayIso } from '@/lib/format';
import { useCreateOpening, usePurchases } from '../hooks/use-journal';

const route = getRouteApi('/_authed/openings/new');
const label = 'flex flex-col gap-1 text-xs font-medium text-muted-foreground';

type CostMode = 'purchase' | 'paid' | 'unknown';

export function NewOpeningPage() {
  const search = route.useSearch();
  const navigate = useNavigate();
  const purchases = usePurchases();
  const create = useCreateOpening();
  // One key for this form: retrying a failed save can never record the pack twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const [costMode, setCostMode] = useState<CostMode>(search.purchaseId ? 'purchase' : 'paid');
  const [purchaseId, setPurchaseId] = useState(search.purchaseId ?? '');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [openedOn, setOpenedOn] = useState(todayIso());
  const [cardCount, setCardCount] = useState('9');
  const [note, setNote] = useState('');
  const [chosenSet, setChosenSet] = useState<{ id: string; name: string } | null>(null);
  const [setQuery, setSetQuery] = useState<string | undefined>();
  const [cardQuery, setCardQuery] = useState<string | undefined>();
  const [rows, setRows] = useState<PackRow[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);

  const openPurchases = (purchases.data ?? []).filter((p) => p.packsOpened < p.packCount);
  const purchase =
    costMode === 'purchase' ? openPurchases.find((p) => p.id === purchaseId) : undefined;
  // A purchase for one set fixes the set.
  const set =
    purchase?.setId && purchase.setName
      ? { id: purchase.setId, name: purchase.setName }
      : chosenSet;

  const sets = useCatalogSets(
    { q: setQuery, sort: 'release', page: 1, pageSize: 8 },
    !set && !!setQuery,
  );
  const cards = useCatalogPrintings(
    { q: cardQuery, setId: set?.id, ownership: 'all', page: 1, pageSize: 10 },
    !!set && !!cardQuery,
  );

  const addCard = (entry: PackRow['entry']) => {
    const existing = rows.findIndex(
      (r) =>
        r.entry.printing.id === entry.printing.id &&
        r.edition === 'unknown' &&
        r.condition === 'near_mint',
    );
    if (existing >= 0) {
      setRows(
        rows.map((r, i) =>
          i === existing ? { ...r, quantity: Math.min(100, r.quantity + 1) } : r,
        ),
      );
    } else {
      setRows([...rows, { entry, edition: 'unknown', condition: 'near_mint', quantity: 1 }]);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Number(cardCount);
    const listed = rows.reduce((sum, r) => sum + r.quantity, 0);
    if (!set) return setInvalid('Choose the set the pack came from.');
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      return setInvalid('Cards in the pack must be a whole number from 1 to 100.');
    }
    if (listed > count) return setInvalid(`You listed ${listed} cards but the pack has ${count}.`);
    const keys = rows.map((r) => `${r.entry.printing.id}|${r.edition}|${r.condition}`);
    if (new Set(keys).size !== keys.length) {
      return setInvalid('The same card, edition and condition is listed twice; combine them.');
    }
    let cost: CreateOpeningBody['cost'];
    if (costMode === 'paid') {
      const amount = parseDecimalMinor(price, { allowZero: true });
      if (amount === null) return setInvalid('Enter the price like 4.99, or choose "Unknown".');
      cost = { amountMinor: amount, currency };
    }
    if (costMode === 'purchase' && !purchase) return setInvalid('Choose the purchase.');
    setInvalid(null);
    create.mutate(
      {
        idempotencyKey,
        setId: set.id,
        openedOn,
        cardCount: count,
        cards: rows.map((r) => ({
          printingId: r.entry.printing.id,
          edition: r.edition,
          condition: r.condition,
          quantity: r.quantity,
        })),
        ...(costMode === 'purchase' && purchase ? { purchaseId: purchase.id } : {}),
        ...(cost ? { cost } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: (o) =>
          void navigate({ to: '/openings/$openingId', params: { openingId: o.id } }),
      },
    );
  };

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link to="/openings" className="hover:underline">
            Pack journal
          </Link>
        }
        title="Record a pack"
        description="Its cards are added to your collection when you save."
      />
      <form onSubmit={submit} aria-label="Record a pack" className="flex max-w-3xl flex-col gap-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-semibold">Cost</legend>
          <div
            className="flex flex-wrap gap-4 text-sm"
            role="radiogroup"
            aria-label="Where the cost comes from"
          >
            {(
              [
                ['paid', 'Price paid'],
                ['purchase', 'From a purchase'],
                ['unknown', 'Unknown'],
              ] as const
            ).map(([mode, text]) => (
              <label key={mode} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="cost-mode"
                  checked={costMode === mode}
                  onChange={() => setCostMode(mode)}
                  disabled={mode === 'purchase' && openPurchases.length === 0}
                />
                {text}
              </label>
            ))}
          </div>
          {costMode === 'paid' && (
            <div className="flex flex-wrap items-end gap-3">
              <label className={`${label} w-32`}>
                Price paid
                <Input
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="4.99"
                />
              </label>
              <label className={label}>
                Currency
                <NativeSelect
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                >
                  {Currency.options.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
          )}
          {costMode === 'purchase' && (
            <label className={`${label} max-w-md`}>
              Purchase
              <NativeSelect value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)}>
                <option value="">Choose…</option>
                {openPurchases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.description} ({p.packCount - p.packsOpened} of {p.packCount} packs left)
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-semibold">Pack</legend>
          <SetPicker
            query={setQuery}
            onQuery={setSetQuery}
            results={sets.data?.items ?? []}
            selected={set}
            locked={!!purchase?.setId}
            onSelect={(s) => {
              setChosenSet(s);
              setRows([]);
            }}
          />
          <div className="flex flex-wrap items-end gap-3">
            <label className={label}>
              Opened on
              <Input type="date" value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} />
            </label>
            <label className={`${label} w-28`}>
              Cards in pack
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                value={cardCount}
                onChange={(e) => setCardCount(e.target.value)}
              />
            </label>
          </div>
        </fieldset>

        {set && (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-semibold">Cards you got</legend>
            <CardPicker
              query={cardQuery}
              onQuery={setCardQuery}
              results={cards.data?.items ?? []}
              onAdd={addCard}
            />
            <PackRowsEditor rows={rows} onChange={setRows} />
          </fieldset>
        )}

        <label className={`${label} max-w-xl`}>
          Note (optional)
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            className="rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </label>

        {(invalid ?? (create.isError ? create.error.message : null)) && (
          <p role="alert" className="text-sm text-destructive">
            {invalid ?? create.error?.message}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>
            Save pack
          </Button>
          <Button asChild variant="ghost">
            <Link to="/openings">Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
