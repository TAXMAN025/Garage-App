import 'server-only';
import type { AdminLoginResult, AuthTokens } from '@garage/shared-types';
import type { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '../roles';

/**
 * Admin tokens never reach browser JavaScript: the access and refresh tokens live in httpOnly
 * cookies set by these route handlers, and every API call goes through /api/v1/* which attaches
 * the token server-side. Only a display copy of the session (name, email, role) is readable.
 */
export const ACCESS_COOKIE = 'garage_admin_at';
export const REFRESH_COOKIE = 'garage_admin_rt';

export const apiBase = () => process.env.GARAGE_API_URL ?? 'http://localhost:3000/v1';

const secure = process.env.NODE_ENV === 'production';

export function setTokenCookies(res: NextResponse, tokens: AuthTokens) {
  const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...base,
    expires: new Date(tokens.accessExpiresAt),
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...base,
    expires: new Date(tokens.refreshExpiresAt),
  });
}

export function setDisplaySession(
  res: NextResponse,
  login: Pick<AdminLoginResult, 'admin' | 'refreshExpiresAt'>,
) {
  res.cookies.set(
    SESSION_COOKIE,
    JSON.stringify({
      name: login.admin.name ?? login.admin.email,
      email: login.admin.email,
      role: login.admin.role,
    }),
    {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      path: '/',
      expires: new Date(login.refreshExpiresAt),
    },
  );
}

export function clearSession(res: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, SESSION_COOKIE])
    res.cookies.set(name, '', { path: '/', maxAge: 0 });
}
