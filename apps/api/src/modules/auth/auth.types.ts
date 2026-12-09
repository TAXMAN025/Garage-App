import type { AdminRole, UserRole } from '@garage/shared-types';

/** Who is calling, from a verified access token. */
export type AuthPrincipal =
  { typ: 'user'; sub: string; role: UserRole } | { typ: 'admin'; sub: string; role: AdminRole };

/** What a route allows: an app role, any admin ('admin'), or a specific admin role. */
export type AllowedRole = UserRole | 'admin' | AdminRole;
