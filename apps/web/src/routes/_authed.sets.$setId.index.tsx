import { createFileRoute } from '@tanstack/react-router';
import { OwnershipFilter, Rarity } from '@ygo/shared';
import { z } from 'zod';
import { CardView } from '@/features/preferences/view-preference';
import { SetPage } from '@/features/collection/pages/set-page';

/** Filters, sort and view live in the URL, so switching views or going Back keeps them. */
const SetSearch = z.object({
  view: CardView.optional().catch(undefined),
  ownership: OwnershipFilter.optional().catch(undefined),
  rarity: Rarity.optional().catch(undefined),
  q: z.string().max(100).optional().catch(undefined),
  sort: z.enum(['code', 'name']).optional().catch(undefined),
});
export type SetSearch = z.infer<typeof SetSearch>;

export const Route = createFileRoute('/_authed/sets/$setId/')({
  validateSearch: SetSearch,
  component: SetPage,
});
