import { Currency, parseDecimalMinor, type CreatePurchaseBody } from '@ygo/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { todayIso } from '@/lib/format';

const label = 'flex flex-col gap-1 text-xs font-medium text-muted-foreground';

/** Records a sealed purchase. Buying never adds cards; recording its packs does. */
export function PurchaseForm({
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  pending: boolean;
  error: string | null;
  onSubmit: (body: CreatePurchaseBody) => void;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState('');
  const [packCount, setPackCount] = useState('24');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [purchasedOn, setPurchasedOn] = useState(todayIso());
  const [invalid, setInvalid] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const packs = Number(packCount);
    const amount = price.trim() === '' ? null : parseDecimalMinor(price, { allowZero: true });
    if (!description.trim()) return setInvalid('Describe what you bought.');
    if (!Number.isInteger(packs) || packs < 1 || packs > 1000) {
      return setInvalid('Packs must be a whole number from 1 to 1000.');
    }
    if (price.trim() !== '' && amount === null) {
      return setInvalid('Enter the price like 89.99, or leave it empty if unknown.');
    }
    setInvalid(null);
    onSubmit({
      description: description.trim(),
      packCount: packs,
      purchasedOn,
      ...(amount === null ? {} : { total: { amountMinor: amount, currency } }),
    });
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Add a purchase"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className={`${label} min-w-56 flex-1`}>
          What did you buy
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Metal Raiders booster box"
          />
        </label>
        <label className={`${label} w-24`}>
          Packs
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={packCount}
            onChange={(e) => setPackCount(e.target.value)}
          />
        </label>
        <label className={`${label} w-32`}>
          Price paid
          <Input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Unknown"
          />
        </label>
        <label className={label}>
          Currency
          <NativeSelect value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            {Currency.options.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className={label}>
          Date
          <Input type="date" value={purchasedOn} onChange={(e) => setPurchasedOn(e.target.value)} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        The price is split across the packs exactly, to the cent, as you record them.
      </p>
      {(invalid ?? error) && (
        <p role="alert" className="text-sm text-destructive">
          {invalid ?? error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          Save purchase
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
