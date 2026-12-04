import { Link } from '@tanstack/react-router';
import {
  CONDITION_LABELS,
  EDITION_LABELS,
  rarityLabel,
  type CardDetail,
  type PriceInfo,
} from '@ygo/shared';
import { CardImage } from '@/components/atoms/card-image';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

function Stat({ label, value }: { label: string; value: string | number | null }) {
  if (value === null) return null;
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function PriceWithProvenance({ price }: { price: PriceInfo }) {
  if (price.status === 'unknown') {
    return <p className="text-sm text-muted-foreground">No price data for this printing yet.</p>;
  }
  const amount = formatMoney(price.amountMinor, price.currency);
  return (
    <p className="text-sm">
      <span className="font-medium">{amount}</span>{' '}
      <span className="text-muted-foreground">
        ({price.precision === 'printing' ? 'this printing' : 'card-level estimate'}, {price.source},{' '}
        {formatDate(price.observedAt)})
      </span>
    </p>
  );
}

/**
 * Shared body of the quick view and the full card page, so both always show the same
 * printing data. `full` adds alternate printings and the per-lot inventory table.
 */
export function CardDetailsContent({
  detail,
  variant,
  inventoryEditor,
  priceHistory,
}: {
  detail: CardDetail;
  variant: 'quick' | 'full';
  /** Replaces the read-only copies table on the full page with editing controls. */
  inventoryEditor?: React.ReactNode;
  /** Price history, shown under the current price on the full page. */
  priceHistory?: React.ReactNode;
}) {
  const { card, printing, set, inventory, alternatePrintings, price } = detail;
  const totalOwned = inventory.reduce((sum, lot) => sum + lot.quantity, 0);
  const isMonster = card.kind === 'monster';

  return (
    <div className={cn('grid gap-6', variant === 'full' && 'md:grid-cols-[minmax(0,20rem)_1fr]')}>
      <CardImage
        src={printing.image.fullUrl ?? printing.image.thumbUrl}
        alt={card.name}
        priority
        className={cn(variant === 'quick' ? 'mx-auto max-w-56' : 'max-w-80')}
      />

      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground capitalize">
            {[card.subtype, card.kind].filter(Boolean).join(' ')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <SetCode code={printing.setCode} className="text-sm" />
            <RarityBadge rarity={printing.rarity} />
            <span className="text-xs uppercase text-muted-foreground">{printing.language}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {set.name}
            {set.releaseYear ? ` · ${set.releaseYear}` : ''}
          </p>
        </div>

        {isMonster && (
          <dl className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            <Stat label="Attribute" value={card.attribute} />
            <Stat label="Type" value={card.race} />
            <Stat label="Level" value={card.level} />
            <Stat label="Link" value={card.linkRating} />
            <Stat label="Scale" value={card.pendulumScale} />
            <Stat label="ATK" value={card.atk} />
            <Stat label="DEF" value={card.def} />
          </dl>
        )}

        <p className="whitespace-pre-line text-sm leading-relaxed">{card.text}</p>

        <section aria-labelledby="price-heading" className="flex flex-col gap-1">
          <h3 id="price-heading" className="text-sm font-semibold">
            Market price
          </h3>
          <PriceWithProvenance price={price} />
          {variant === 'full' && priceHistory}
        </section>

        <section aria-labelledby="inventory-heading" className="flex flex-col gap-2">
          <h3 id="inventory-heading" className="text-sm font-semibold">
            Your copies
          </h3>
          {variant === 'full' && inventoryEditor ? (
            inventoryEditor
          ) : inventory.length === 0 ? (
            <p className="text-sm text-muted-foreground">You do not own this printing yet.</p>
          ) : variant === 'quick' ? (
            <p className="text-sm">
              {totalOwned} {totalOwned === 1 ? 'copy' : 'copies'} in{' '}
              {inventory.length === 1 ? '1 group' : `${inventory.length} groups`} (edition and
              condition)
            </p>
          ) : (
            <table className="w-full max-w-md text-sm">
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
                {inventory.map((lot) => (
                  <tr key={lot.id} className="border-t">
                    <td className="py-1.5">{EDITION_LABELS[lot.edition]}</td>
                    <td className="py-1.5">{CONDITION_LABELS[lot.condition]}</td>
                    <td className="py-1.5 text-right tabular-nums">{lot.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {variant === 'full' && alternatePrintings.length > 0 && (
          <section aria-labelledby="alternates-heading" className="flex flex-col gap-2">
            <h3 id="alternates-heading" className="text-sm font-semibold">
              Other printings
            </h3>
            <ul className="flex flex-col gap-1">
              {alternatePrintings.map((alt) => (
                <li key={alt.id}>
                  <Link
                    to="/sets/$setId/cards/$printingId"
                    params={{ setId: alt.setId, printingId: alt.id }}
                    className="inline-flex items-center gap-2 rounded-sm text-sm hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <SetCode code={alt.setCode} />
                    <span>{rarityLabel(alt.rarity)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
