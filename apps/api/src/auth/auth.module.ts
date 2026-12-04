import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { APP_CONFIG } from '../config/env.js';
import { AuthGuard } from './auth.guard.js';
import {
  JWT_KEY_SOURCE,
  JwtVerifier,
  supabaseKeySource,
  SupabaseJwtVerifier,
} from './jwt-verifier.js';

@Global()
@Module({
  providers: [
    { provide: JWT_KEY_SOURCE, inject: [APP_CONFIG], useFactory: supabaseKeySource },
    { provide: JwtVerifier, useClass: SupabaseJwtVerifier },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
