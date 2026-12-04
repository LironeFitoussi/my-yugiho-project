import { createFileRoute } from '@tanstack/react-router';
import { CardKind, OwnershipFilter, Rarity } from '@ygo/shared';
import { z } from 'zod';
import { CatalogPage } from '@/features/catalog/pages/catalog-page';
import { CardView } from '@/features/preferences/view-preference';

/** Search, filters, tab, view and page live in the URL, so Back and shared links keep them. */
const CatalogSearch = z.object({
  tab: z.enum(['cards', 'sets']).optional().catch(undefined),
  q: z.string().max(100).optional().catch(undefined),
  kind: CardKind.optional().catch(undefined),
  rarity: Rarity.optional().catch(undefined),
  ownership: OwnershipFilter.optional().catch(undefined),
  view: CardView.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});
export type CatalogSearch = z.infer<typeof CatalogSearch>;

export const Route = createFileRoute('/_authed/catalog/')({
  validateSearch: CatalogSearch,
  component: CatalogPage,
});
