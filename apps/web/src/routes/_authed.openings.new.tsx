import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { NewOpeningPage } from '@/features/journal/pages/new-opening-page';

export const Route = createFileRoute('/_authed/openings/new')({
  validateSearch: z.object({ purchaseId: z.uuid().optional().catch(undefined) }),
  component: NewOpeningPage,
});
