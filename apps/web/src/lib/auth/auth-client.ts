import { createE2eAuthClient } from './e2e-auth';
import { createSupabaseAuthClient } from './supabase-auth';
import type { AuthClient } from './types';

/** Builds the auth client from public build-time settings. */
export function createAuthClient(): AuthClient {
  if (import.meta.env.VITE_E2E_AUTH === '1') return createE2eAuthClient();

  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anonKey) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set. See .env.example.');
  }
  return createSupabaseAuthClient(url, anonKey);
}
