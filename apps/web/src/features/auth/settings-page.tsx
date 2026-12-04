import { useNavigate } from '@tanstack/react-router';
import { LogOutIcon } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/molecules/page-header';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';

export function SettingsPage() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  const handleSignOut = async () => {
    setPending(true);
    await signOut();
    void navigate({ to: '/login', replace: true });
  };

  return (
    <>
      <PageHeader title="Settings" />
      <section
        aria-labelledby="account-heading"
        className="flex max-w-md flex-col gap-3 rounded-xl border p-4"
      >
        <h2 id="account-heading" className="font-semibold">
          Account
        </h2>
        <p className="text-sm">
          Signed in with Google as{' '}
          <span className="font-medium">{session?.user.email ?? 'an account without email'}</span>
        </p>
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => void handleSignOut()}
          disabled={pending}
        >
          <LogOutIcon />
          Sign out
        </Button>
      </section>
      <p className="text-sm text-muted-foreground">
        Display preferences, privacy, sharing and MCP connections arrive in later phases.
      </p>
    </>
  );
}
