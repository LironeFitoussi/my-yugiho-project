import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '@/features/auth/settings-page';

export const Route = createFileRoute('/_authed/settings')({
  component: SettingsPage,
});
