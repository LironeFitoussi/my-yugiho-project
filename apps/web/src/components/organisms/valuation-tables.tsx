import { Link } from '@tanstack/react-router';
import type { SetValuation, ValuedPrinting } from '@ygo/shared';
import { CardImage } from '@/components/atoms/card-image';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';
import { formatMoney } from '@/lib/format';

/** The owned printings worth the most (quantity × unit price). */
export function TopPrintingsTable({
  rows,
  currency,
}: {
  rows: ValuedPrinting[];
  currency: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[36rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Card
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Printing
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Copies
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Each
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Value
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.printingId} className="border-t">
              <td className="px-3 py-2">
                <Link
                  to="/sets/$setId/cards/$printingId"
                  params={{ setId: r.setId, printingId: r.printingId }}
                  className="flex items-center gap-3 rounded-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <CardImage src={r.image.thumbUrl} alt="" className="w-8 shrink-0" />
                  {r.cardName}
                </Link>
              </td>
              <td className="px-3 py-2">
                <span className="flex flex-wrap items-center gap-2">
                  <SetCode code={r.setCode} />
                  <RarityBadge rarity={r.rarity} />
                </span>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{r.quantity}</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatMoney(r.unitPriceMinor, currency)}
              </td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">
                {formatMoney(r.totalMinor, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Known value per set, with how many of its copies have a price. */
export function SetValuationTable({ rows, currency }: { rows: SetValuation[]; currency: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[28rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Set
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Copies with a price
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Known value
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.setId} className="border-t">
              <td className="px-3 py-2">
                <Link
                  to="/sets/$setId"
                  params={{ setId: r.setId }}
                  className="rounded-sm hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {r.setName}
                </Link>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {r.pricedCopies} of {r.copies}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {r.pricedCopies === 0 ? (
                  <span className="text-muted-foreground">No price data</span>
                ) : (
                  formatMoney(r.knownValueMinor, currency)
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
