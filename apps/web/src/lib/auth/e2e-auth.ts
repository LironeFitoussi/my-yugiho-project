import type { AuthClient, AuthSession } from './types';

export const E2E_SESSION_KEY = 'ygo.e2e.session';

/**
 * End-to-end test stand-in for Supabase: reads a pre-signed session from localStorage.
 * Only compiled in when VITE_E2E_AUTH=1 at build time; never part of a normal build.
 */
export function createE2eAuthClient(): AuthClient {
  const listeners = new Set<(session: AuthSession | null) => void>();
  const read = (): AuthSession | null => {
    try {
      const raw = localStorage.getItem(E2E_SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  };
  return {
    getSession: async () => read(),
    onSessionChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async signInWithGoogle() {
      throw new Error('Google sign-in is not available in end-to-end tests');
    },
    async signOut() {
      localStorage.removeItem(E2E_SESSION_KEY);
      for (const listener of listeners) listener(null);
    },
  };
}
