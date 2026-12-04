import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { inject } from 'vitest';
import { seed } from '../prisma/seed.js';
import { configureApp } from '../src/app.factory.js';
import { AppModule } from '../src/app.module.js';
import { JWT_KEY_SOURCE } from '../src/auth/jwt-verifier.js';
import { CATALOG_SOURCE } from '../src/catalog/import/catalog-jobs.js';
import type { CatalogSource } from '../src/catalog/import/ygoprodeck.client.js';
import { IMAGE_FETCH } from '../src/images/image-mirror.service.js';
import { loadConfig } from '../src/config/env.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

export const SUPABASE_URL = 'https://test-project.supabase.co';
const ISSUER = `${SUPABASE_URL}/auth/v1`;

const { privateKey, publicKey } = await generateKeyPair('ES256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'ES256' };
const localJwks = createLocalJWKSet({ keys: [jwk] });

/** Signs a token shaped like a Supabase access token. Overrides build invalid ones. */
export async function tokenFor(
  sub: string,
  overrides: { audience?: string; issuer?: string; expiresIn?: string | number } = {},
): Promise<string> {
  return new SignJWT({ role: 'authenticated', email: `${sub.slice(0, 8)}@example.test` })
    .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
    .setSubject(sub)
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(overrides.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(overrides.expiresIn ?? '1h')
    .sign(privateKey);
}

export const newUserId = () => randomUUID();

export function ownerClient(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: inject('databaseUrl') }) });
}

/** Loads the sample catalog and gives each user the sample tracked sets and lots. */
export async function seedUsers(...userIds: string[]) {
  const db = ownerClient();
  try {
    await seed(db, userIds);
  } finally {
    await db.$disconnect();
  }
}

/** Image downloads in tests go here instead of the network (404 unless a test sets one). */
export const testImageFetch = {
  respond: (_url: string): Response => new Response('', { status: 404 }),
  requests: [] as string[],
};

/** Tests never reach the catalog source unless they pass their own. */
const offlineSource: CatalogSource = {
  databaseVersion: () => Promise.reject(new Error('catalog source disabled in tests')),
  sets: () => Promise.reject(new Error('catalog source disabled in tests')),
  cards: () => Promise.reject(new Error('catalog source disabled in tests')),
};

/**
 * The app under test. The job worker and the daily sync are off; tests drive the worker with
 * `app.get(JobWorker).runOnce()`.
 */
export async function buildApp(
  options: { catalogSource?: CatalogSource } = {},
): Promise<INestApplication> {
  const config = loadConfig({
    DATABASE_URL: inject('databaseUrl'),
    SUPABASE_URL,
    IMAGE_DIR: join(tmpdir(), `ygo-test-images-${randomUUID()}`),
    JOB_WORKER: 'off',
    CATALOG_DAILY_SYNC: 'off',
    PRICE_DAILY_SYNC: 'off',
  });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(localJwks)
    .overrideProvider(CATALOG_SOURCE)
    .useValue(options.catalogSource ?? offlineSource)
    .overrideProvider(IMAGE_FETCH)
    .useValue(async (input: string | URL | Request) => {
      testImageFetch.requests.push(String(input));
      return testImageFetch.respond(String(input));
    })
    .compile();
  const app = configureApp(moduleRef.createNestApplication({ logger: false }), config);
  await app.init();
  return app;
}
