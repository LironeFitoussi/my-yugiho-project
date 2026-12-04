import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { inject } from 'vitest';
import { seed } from '../prisma/seed.js';
import { configureApp } from '../src/app.factory.js';
import { AppModule } from '../src/app.module.js';
import { JWT_KEY_SOURCE } from '../src/auth/jwt-verifier.js';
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

export async function buildApp(): Promise<INestApplication> {
  const config = loadConfig({ DATABASE_URL: inject('databaseUrl'), SUPABASE_URL });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
    .overrideProvider(JWT_KEY_SOURCE)
    .useValue(localJwks)
    .compile();
  const app = configureApp(moduleRef.createNestApplication({ logger: false }), config);
  await app.init();
  return app;
}
