import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 does not read .env files itself.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

/**
 * Migrations use the direct (owner) connection. The running API uses DATABASE_URL, which may
 * point at a connection pooler.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
});
