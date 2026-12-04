import { Injectable } from '@nestjs/common';
import type { Profile, UpdatePreferencesBody } from '@ygo/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Profile as ProfileRow } from '../generated/prisma/client.js';

const toProfile = (row: ProfileRow): Profile => ({
  userId: row.userId,
  displayName: row.displayName,
  preferredView: row.preferredView,
  preferredCurrency: row.preferredCurrency,
});

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the profile, creating it on first use (no Supabase-specific trigger needed). */
  get(userId: string): Promise<Profile> {
    return this.prisma.withUser(userId, async (tx) =>
      toProfile(await tx.profile.upsert({ where: { userId }, create: { userId }, update: {} })),
    );
  }

  update(userId: string, body: UpdatePreferencesBody): Promise<Profile> {
    return this.prisma.withUser(userId, async (tx) =>
      toProfile(
        await tx.profile.upsert({
          where: { userId },
          create: { userId, ...body },
          update: body,
        }),
      ),
    );
  }
}
