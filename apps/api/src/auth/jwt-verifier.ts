import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { APP_CONFIG, type AppConfig } from '../config/env.js';

export type VerifiedClaims = { sub: string; email?: string };

/** Verifies an access token and returns its claims, or throws. */
export abstract class JwtVerifier {
  abstract verify(token: string): Promise<VerifiedClaims>;
}

/** Key source for Supabase tokens. Tests provide their own local key set. */
export const JWT_KEY_SOURCE = Symbol('JWT_KEY_SOURCE');
export type JwtKeySource = JWTVerifyGetKey | Uint8Array;

export function supabaseKeySource(config: AppConfig): JwtKeySource {
  if (config.SUPABASE_JWT_SECRET) return new TextEncoder().encode(config.SUPABASE_JWT_SECRET);
  return createRemoteJWKSet(new URL(`${config.supabaseUrl}/auth/v1/.well-known/jwks.json`), {
    cacheMaxAge: 10 * 60_000,
  });
}

/**
 * Supabase access tokens: issuer `<project>/auth/v1`, audience `authenticated`, the user id
 * in `sub`. Only asymmetric keys from the project's JWKS are accepted, unless the project
 * explicitly configures the legacy shared secret.
 */
@Injectable()
export class SupabaseJwtVerifier extends JwtVerifier {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(JWT_KEY_SOURCE) private readonly keys: JwtKeySource,
  ) {
    super();
  }

  async verify(token: string): Promise<VerifiedClaims> {
    const options = {
      issuer: `${this.config.supabaseUrl}/auth/v1`,
      audience: 'authenticated',
      algorithms: this.keys instanceof Uint8Array ? ['HS256'] : ['RS256', 'ES256', 'EdDSA'],
    };
    const { payload } =
      this.keys instanceof Uint8Array
        ? await jwtVerify(token, this.keys, options)
        : // The two overloads take different key types, so each branch calls its own.
          await jwtVerify(token, this.keys, options);
    return toClaims(payload);
  }
}

function toClaims(payload: JWTPayload): VerifiedClaims {
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new Error('Token has no subject');
  }
  const email = typeof payload.email === 'string' ? payload.email : undefined;
  return { sub: payload.sub, email };
}
