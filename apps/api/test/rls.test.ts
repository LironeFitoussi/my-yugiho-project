import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { newUserId, ownerClient, seedUsers } from './helpers.js';

/**
 * Row-level security is the second layer: even a query that forgets its user filter must
 * not see another user's rows when it runs as app_user.
 */
let db: PrismaClient;
const alice = newUserId();
const bob = newUserId();

beforeAll(async () => {
  await seedUsers(alice, bob);
  db = ownerClient();
});

afterAll(async () => {
  await db.$disconnect();
});

const countAs = (userId: string | null, table: 'inventory_lots' | 'tracked_sets') =>
  db.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE app_user`;
    if (userId) await tx.$executeRaw`SELECT set_config('app.user_id', ${userId}, true)`;
    const rows = await tx.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT COUNT(*)::int AS n FROM ${table}`,
    );
    return rows[0]?.n ?? -1;
  });

describe('row-level security', () => {
  it('hides every private row when no user is set', async () => {
    expect(await countAs(null, 'inventory_lots')).toBe(0);
    expect(await countAs(null, 'tracked_sets')).toBe(0);
  });

  it('shows a user only their own rows, even without a WHERE clause', async () => {
    expect(await countAs(alice, 'inventory_lots')).toBe(8);
    expect(await countAs(alice, 'tracked_sets')).toBe(3);
  });

  it('blocks writing rows for another user', async () => {
    await expect(
      db.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE app_user`;
        await tx.$executeRaw`SELECT set_config('app.user_id', ${alice}, true)`;
        await tx.$executeRaw`INSERT INTO tracked_sets (user_id, set_id) VALUES (${bob}::uuid, 'lob')`;
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it('keeps the catalog readable and read-only for app_user', async () => {
    const readable = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE app_user`;
      return tx.$queryRaw<Array<{ n: number }>>`SELECT COUNT(*)::int AS n FROM printings`;
    });
    expect(readable[0]?.n).toBeGreaterThan(0);
    await expect(
      db.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE app_user`;
        await tx.$executeRaw`DELETE FROM printings`;
      }),
    ).rejects.toThrow(/permission denied/);
  });

  it('gives app_user no access to catalog import runs', async () => {
    await expect(
      db.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE app_user`;
        await tx.$queryRaw`SELECT COUNT(*) FROM catalog_sync_runs`;
      }),
    ).rejects.toThrow(/permission denied/);
  });
});
