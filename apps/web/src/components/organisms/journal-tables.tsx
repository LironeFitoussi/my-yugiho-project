import { Link } from '@tanstack/react-router';
import {
  CONDITION_LABELS,
  EDITION_LABELS,
  type OpeningCard,
  type OpeningSummary,
  type Purchase,
} from '@ygo/shared';
import { CardImage } from '@/components/atoms/card-image';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';
import { formatDay, formatMoney, valueText } from '@/lib/format';

const cell = 'px-3 py-2';
const head = 'px-3 py-2 font-medium';

export function OpeningsTable({ openings }: { openings: OpeningSummary[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className={head}>
              Opened
            </th>
            <th scope="col" className={head}>
              Set
            </th>
            <th scope="col" className={`${head} text-right`}>
              Cost
            </th>
            <th scope="col" className={`${head} text-right`}>
              Per card
            </th>
            <th scope="col" className={`${head} text-right`}>
              Cards
            </th>
            <th scope="col" className={`${head} text-right`}>
              Value now
            </th>
          </tr>
        </thead>
        <tbody>
          {openings.map((o) => (
            <tr key={o.id} className="border-t">
              <td className={cell}>
                <Link
                  to="/openings/$openingId"
                  params={{ openingId: o.id }}
                  className="rounded-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {formatDay(o.openedOn)}
                </Link>
              </td>
              <td className={cell}>{o.setName}</td>
              <td className={`${cell} text-right tabular-nums`}>
                {o.cost ? formatMoney(o.cost.amountMinor, o.cost.currency) : <Unknown />}
              </td>
              <td className={`${cell} text-right tabular-nums`}>
                {o.averageCost ? (
                  formatMoney(o.averageCost.amountMinor, o.averageCost.currency)
                ) : (
                  <Unknown />
                )}
              </td>
              <td className={`${cell} text-right tabular-nums`}>{o.cardCount}</td>
              <td className={`${cell} text-right tabular-nums`}>{valueText(o.valueNow)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PurchasesTable({ purchases }: { purchases: Purchase[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[36rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className={head}>
              Bought
            </th>
            <th scope="col" className={head}>
              What
            </th>
            <th scope="col" className={`${head} text-right`}>
              Price
            </th>
            <th scope="col" className={`${head} text-right`}>
              Packs opened
            </th>
            <th scope="col" className={head}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {purchases.map((p) => (
            <tr key={p.id} className="border-t">
              <td className={cell}>{formatDay(p.purchasedOn)}</td>
              <td className={cell}>{p.description}</td>
              <td className={`${cell} text-right tabular-nums`}>
                {p.total ? formatMoney(p.total.amountMinor, p.total.currency) : <Unknown />}
              </td>
              <td className={`${cell} text-right tabular-nums`}>
                {p.packsOpened} of {p.packCount}
              </td>
              <td className={`${cell} text-right`}>
                {p.packsOpened < p.packCount && (
                  <Link
                    to="/openings/new"
                    search={{ purchaseId: p.id }}
                    className="rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    Record a pack
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OpeningCardsTable({ cards }: { cards: OpeningCard[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className={head}>
              Card
            </th>
            <th scope="col" className={head}>
              Printing
            </th>
            <th scope="col" className={head}>
              Edition, condition
            </th>
            <th scope="col" className={`${head} text-right`}>
              Copies
            </th>
            <th scope="col" className={`${head} text-right`}>
              Price now
            </th>
          </tr>
        </thead>
        <tbody>
          {cards.map((c) => (
            <tr key={`${c.printing.id}-${c.edition}-${c.condition}`} className="border-t">
              <td className={cell}>
                <Link
                  to="/sets/$setId/cards/$printingId"
                  params={{ setId: c.printing.setId, printingId: c.printing.id }}
                  className="flex items-center gap-3 rounded-sm font-medium hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <CardImage src={c.printing.image.thumbUrl} alt="" className="w-8 shrink-0" />
                  {c.card.name}
                </Link>
              </td>
              <td className={cell}>
                <span className="flex flex-wrap items-center gap-2">
                  <SetCode code={c.printing.setCode} />
                  <RarityBadge rarity={c.printing.rarity} />
                </span>
              </td>
              <td className={cell}>
                {EDITION_LABELS[c.edition]}, {CONDITION_LABELS[c.condition]}
              </td>
              <td className={`${cell} text-right tabular-nums`}>{c.quantity}</td>
              <td className={`${cell} text-right tabular-nums`}>
                {c.priceNow.status === 'known' ? (
                  formatMoney(c.priceNow.amountMinor, c.priceNow.currency)
                ) : (
                  <Unknown />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Unknown() {
  return <span className="text-muted-foreground">Unknown</span>;
}
