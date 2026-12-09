import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AppRequest } from '../../common/request.js';
import type { AllowedRole, AuthPrincipal } from './auth.types.js';
import { IS_PUBLIC, ROLES } from './decorators.js';
import { TokensService } from './tokens.service.js';

/** Allowed if the caller's role is listed; 'admin' covers all staff; super_admin covers every admin role. */
export const isAllowed = (p: AuthPrincipal, allowed: readonly AllowedRole[]): boolean => {
  if (p.typ === 'user') return allowed.includes(p.role);
  return (
    allowed.includes('admin') ||
    allowed.includes(p.role) ||
    (p.role === 'super_admin' &&
      allowed.some((r) => r === 'ops' || r === 'support' || r === 'finance'))
  );
};

/**
 * Global guard: verifies the Bearer access token, then checks @Roles. Routes without @Public need a
 * valid token AND an explicit @Roles list; a route that forgets @Roles is refused, not opened.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) throw new UnauthorizedException('Sign in required');
    req.auth = await this.tokens.verifyAccess(token);

    const roles = this.reflector.getAllAndOverride<AllowedRole[] | undefined>(ROLES, targets);
    if (!roles?.length) throw new ForbiddenException('Route has no role policy');
    if (!isAllowed(req.auth, roles)) throw new ForbiddenException('Not allowed for your role');
    return true;
  }
}
