import { defineConfig, devices } from '@playwright/test';
import { E2E_JWT_SECRET, E2E_SUPABASE_URL, E2E_USER_ID } from './e2e/session';

/**
 * End-to-end tests against production builds. They use their own database, ports and a
 * web build with the test auth client (VITE_E2E_AUTH=1), so they never touch dev data.
 * Run `pnpm build` first.
 */
const DB = process.env.E2E_DATABASE_URL || 'postgresql://postgres@localhost:54329/ygo_e2e';
const API_PORT = 3101;
const WEB_PORT = 4174;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      // Apply migrations and re-seed (idempotent, non-destructive) before every run.
      command: 'npx prisma migrate deploy && npx prisma db seed && node dist/main.js',
      cwd: '../api',
      url: `http://localhost:${API_PORT}/health`,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: DB,
        DIRECT_URL: DB,
        SEED_USER_IDS: E2E_USER_ID,
        SUPABASE_URL: E2E_SUPABASE_URL,
        SUPABASE_JWT_SECRET: E2E_JWT_SECRET,
        // Never reach the real catalog source from e2e.
        CATALOG_DAILY_SYNC: 'off',
        PRICE_DAILY_SYNC: 'off',
        WEB_ORIGIN: `http://localhost:${WEB_PORT}`,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `vite build --outDir dist-e2e --logLevel warn && vite preview --outDir dist-e2e --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_E2E_AUTH: '1', VITE_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
