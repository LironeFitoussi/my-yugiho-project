import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { JwtVerifier } from './jwt-verifier.js';

export type AuthenticatedUser = { id: string; email?: string };
export type AuthedRequest = Request & { user?: AuthenticatedUser };

const IS_PUBLIC = 'auth:isPublic';
/** Marks a route that does not need a signed-in user. Everything else does. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Global guard. The user id comes only from a verified Supabase access token, never from a
 * header, query or body the client controls.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: JwtVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Sign in required');

    try {
      const claims = await this.verifier.verify(token);
      if (!UUID.test(claims.sub)) throw new Error('Unexpected subject format');
      req.user = { id: claims.sub, email: claims.email };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}
