import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';
import { takeRedirect } from '@/lib/auth/redirect';

/**
 * Google returns here. supabase-js exchanges the one-time code for a session on load; once
 * a session exists, continue to the page the user originally asked for.
 */
export function AuthCallbackPage() {
  const { client } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const finish = async () => {
      const session = await client.getSession();
      if (cancelled) return;
      if (session) void navigate({ href: takeRedirect(), replace: true });
      else setFailed(true);
    };
    void finish();
    return () => {
      cancelled = true;
    };
  }, [client, navigate]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 text-center">
      {failed ? (
        <div role="alert" className="flex flex-col items-center gap-3">
          <p className="font-medium">Sign-in did not complete.</p>
          <Button asChild variant="outline">
            <Link to="/login">Try again</Link>
          </Button>
        </div>
      ) : (
        <p aria-live="polite" className="text-sm text-muted-foreground">
          Signing you in…
        </p>
      )}
    </main>
  );
}
