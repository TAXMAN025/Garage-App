import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AppRequest } from '../../common/request.js';
import type { AllowedRole, AuthPrincipal } from './auth.types.js';

export const IS_PUBLIC = 'garage:isPublic';
export const ROLES = 'garage:roles';

/** No access token needed (login, refresh, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Roles allowed on a route or controller. Every non-public route must declare them (deny by default).
 * 'admin' allows any staff role; super_admin passes every admin check.
 */
export const Roles = (...roles: AllowedRole[]) => SetMetadata(ROLES, roles);

/** The verified caller on an authenticated route. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthPrincipal => {
    const auth = ctx.switchToHttp().getRequest<AppRequest>().auth;
    if (!auth) throw new Error('CurrentUser used on a route without authentication');
    return auth;
  },
);
