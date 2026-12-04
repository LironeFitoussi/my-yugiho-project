import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { LoginPage } from '@/features/auth/login-page';
import { safeRedirect } from '@/lib/auth/redirect';

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context, search }) => {
    if (await context.auth.getSession()) throw redirect({ href: safeRedirect(search.redirect) });
  },
  component: LoginPage,
});
