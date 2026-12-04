import { createFileRoute } from '@tanstack/react-router';
import { ValuationPage } from '@/features/valuation/pages/valuation-page';

export const Route = createFileRoute('/_authed/valuation')({
  component: ValuationPage,
});
