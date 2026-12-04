import { createFileRoute } from '@tanstack/react-router';
import { OpeningsPage } from '@/features/journal/pages/openings-page';

export const Route = createFileRoute('/_authed/openings/')({ component: OpeningsPage });
