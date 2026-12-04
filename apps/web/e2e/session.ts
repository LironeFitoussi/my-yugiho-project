import type { Page } from '@playwright/test';
import { SignJWT } from 'jose';

/** Shared with the API started by playwright.config.ts (legacy shared-secret mode). */
export const E2E_JWT_SECRET = 'e2e-only-secret-not-used-anywhere-else-0123456789';
export const E2E_SUPABASE_URL = 'https://e2e.supabase.test';
export const E2E_USER_ID = '22222222-2222-4222-8222-222222222222';

/** Signs a Supabase-shaped token and stores it where the e2e auth client reads it. */
export async function signIn(page: Page, userId = E2E_USER_ID) {
  const token = await new SignJWT({ role: 'authenticated', email: 'e2e@example.test' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(`${E2E_SUPABASE_URL}/auth/v1`)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(E2E_JWT_SECRET));
  const session = { accessToken: token, user: { id: userId, email: 'e2e@example.test' } };
  await page.addInitScript((value) => {
    localStorage.setItem('ygo.e2e.session', value);
  }, JSON.stringify(session));
}
