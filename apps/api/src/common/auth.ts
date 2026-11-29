import {
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { MOCK_USER_ID } from '../mock/fixtures.js';

export type AuthenticatedUser = { id: string };
type AuthedRequest = Request & { user?: AuthenticatedUser };

/**
 * Phase 1 stand-in for authentication: every request acts as the single mock user.
 * Phase 2 replaces it with a guard that verifies the Supabase JWT and derives the user id
 * from the token. The user id is never taken from a client-supplied value.
 */
@Injectable()
export class MockAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    req.user = { id: MOCK_USER_ID };
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!req.user) throw new UnauthorizedException();
    return req.user;
  },
);
