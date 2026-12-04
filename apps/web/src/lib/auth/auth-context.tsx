import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { queryKeys } from '@/lib/api/query-keys';
import type { AuthClient, AuthSession } from './types';

type AuthState = {
  client: AuthClient;
  session: AuthSession | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/**
 * Holds the current session. Whenever the signed-in user changes (sign-out, another
 * account), every private query is removed so nothing from the previous user is shown.
 */
export function AuthProvider({
  client,
  initialSession,
  children,
}: {
  client: AuthClient;
  initialSession: AuthSession | null;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(initialSession);

  useEffect(
    () =>
      client.onSessionChange((next) => {
        setSession((previous) => {
          if (previous?.user.id !== next?.user.id) {
            queryClient.removeQueries({ queryKey: queryKeys.me.all });
          }
          return next;
        });
      }),
    [client, queryClient],
  );

  const value = useMemo<AuthState>(
    () => ({
      client,
      session,
      signOut: async () => {
        await client.signOut();
        queryClient.removeQueries({ queryKey: queryKeys.me.all });
        setSession(null);
      },
    }),
    [client, session, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
