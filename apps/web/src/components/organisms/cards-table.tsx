import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import type { SetCardEntry } from '@ygo/shared';
import { useMemo } from 'react';
import { CardImage } from '@/components/atoms/card-image';
import { QuantityBadge } from '@/components/atoms/quantity-badge';
import { RarityBadge } from '@/components/atoms/rarity-badge';
import { SetCode } from '@/components/atoms/set-code';

const column = createColumnHelper<SetCardEntry>();

/** Minimal table view. Sorting and filtering happen on the server, so rows arrive ordered. */
export function CardsTable({
  entries,
  onOpen,
}: {
  entries: SetCardEntry[];
  onOpen: (printingId: string) => void;
}) {
  const columns = useMemo(
    () => [
      column.display({
        id: 'image',
        header: () => <span className="sr-only">Image</span>,
        cell: ({ row }) => (
          <CardImage
            src={row.original.printing.image.thumbUrl}
            alt=""
            className="w-9 [&_span]:hidden [&_svg]:size-4"
          />
        ),
      }),
      column.accessor((e) => e.card.name, {
        id: 'name',
        header: 'Name',
        cell: ({ row, getValue }) => (
          <button
            type="button"
            onClick={() => onOpen(row.original.printing.id)}
            className="rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {getValue()}
          </button>
        ),
      }),
      column.accessor((e) => e.printing.setCode, {
        id: 'code',
        header: 'Code',
        cell: ({ getValue }) => <SetCode code={getValue()} />,
      }),
      column.accessor((e) => e.printing.rarity, {
        id: 'rarity',
        header: 'Rarity',
        cell: ({ getValue }) => <RarityBadge rarity={getValue()} />,
      }),
      column.accessor('ownedQuantity', {
        header: 'Owned',
        cell: ({ getValue }) => <QuantityBadge quantity={getValue()} />,
      }),
    ],
    [onOpen],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- this app does not use the React Compiler.
  const table = useReactTable({
    data: entries,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.printing.id,
  });

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[32rem] text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} scope="col" className="px-3 py-2 font-medium">
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-t hover:bg-muted/30">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-3 py-2 align-middle">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
