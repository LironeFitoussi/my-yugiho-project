import {
  CONDITION_LABELS,
  EDITION_LABELS,
  type Condition,
  type Edition,
  type InventoryLot,
} from '@ygo/shared';
import { MinusIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

const EDITIONS = Object.keys(EDITION_LABELS) as Edition[];
const CONDITIONS = Object.keys(CONDITION_LABELS) as Condition[];
const MAX_QUANTITY = 9999;

/**
 * The user's copies of one printing, one row per edition and condition, with controls to
 * change them. Render-only: the parent performs the change and reports pending and errors.
 */
export function InventoryEditor({
  lots,
  pending,
  error,
  onSetQuantity,
}: {
  lots: InventoryLot[];
  pending: boolean;
  error: string | null;
  onSetQuantity: (edition: Edition, condition: Condition, quantity: number) => void;
}) {
  const [edition, setEdition] = useState<Edition>('unknown');
  const [condition, setCondition] = useState<Condition>('near_mint');
  const [quantity, setQuantity] = useState(1);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = lots.find((l) => l.edition === edition && l.condition === condition);
    onSetQuantity(edition, condition, Math.min(MAX_QUANTITY, (existing?.quantity ?? 0) + quantity));
  };

  return (
    <div className="flex flex-col gap-3">
      {lots.length === 0 ? (
        <p className="text-sm text-muted-foreground">You do not own this printing yet.</p>
      ) : (
        <table className="w-full max-w-lg text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Edition
              </th>
              <th scope="col" className="py-1 font-medium">
                Condition
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Quantity
              </th>
            </tr>
          </thead>
          <tbody>
            {lots.map((lot) => {
              const name = `${EDITION_LABELS[lot.edition]}, ${CONDITION_LABELS[lot.condition]}`;
              const set = (q: number) => onSetQuantity(lot.edition, lot.condition, q);
              return (
                <tr key={lot.id} className="border-t">
                  <td className="py-1.5">{EDITION_LABELS[lot.edition]}</td>
                  <td className="py-1.5">{CONDITION_LABELS[lot.condition]}</td>
                  <td className="py-1.5">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={pending}
                        onClick={() => set(lot.quantity - 1)}
                        aria-label={`One fewer: ${name}`}
                      >
                        {lot.quantity === 1 ? <Trash2Icon /> : <MinusIcon />}
                      </Button>
                      <span className="w-8 text-center tabular-nums">{lot.quantity}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={pending || lot.quantity >= MAX_QUANTITY}
                        onClick={() => set(lot.quantity + 1)}
                        aria-label={`One more: ${name}`}
                      >
                        <PlusIcon />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-2" aria-label="Add copies">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Edition
          <NativeSelect value={edition} onChange={(e) => setEdition(e.target.value as Edition)}>
            {EDITIONS.map((ed) => (
              <option key={ed} value={ed}>
                {EDITION_LABELS[ed]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Condition
          <NativeSelect
            value={condition}
            onChange={(e) => setCondition(e.target.value as Condition)}
          >
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex w-20 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Quantity
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUANTITY}
            value={quantity}
            onChange={(e) =>
              setQuantity(
                Math.max(1, Math.min(MAX_QUANTITY, Math.trunc(Number(e.target.value)) || 1)),
              )
            }
          />
        </label>
        <Button type="submit" disabled={pending}>
          <PlusIcon /> Add copies
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
