import { createClient, type Session } from '@supabase/supabase-js';
import type { AuthClient, AuthSession } from './types';

const toSession = (session: Session | null): AuthSession | null =>
  session
    ? {
        accessToken: session.access_token,
        user: { id: session.user.id, email: session.user.email ?? null },
      }
    : null;

/**
 * Google sign-in through Supabase Auth with the PKCE flow. The browser only ever holds the
 * public anon key; supabase-js stores and refreshes the session.
 */
export function createSupabaseAuthClient(url: string, anonKey: string): AuthClient {
  const supabase = createClient(url, anonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return {
    async getSession() {
      const { data } = await supabase.auth.getSession();
      return toSession(data.session);
    },
    onSessionChange(listener) {
      const { data } = supabase.auth.onAuthStateChange((_event, session) =>
        listener(toSession(session)),
      );
      return () => data.subscription.unsubscribe();
    },
    async signInWithGoogle(redirectTo) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) throw error;
    },
    async signOut() {
      await supabase.auth.signOut();
    },
  };
}
