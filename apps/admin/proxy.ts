import { type NextRequest, NextResponse } from 'next/server';

/** Cookie set by /api/auth/login (httpOnly refresh token). Kept in sync with lib/server/auth.ts. */
const REFRESH_COOKIE = 'garage_admin_rt';

/**
 * Optimistic auth check: no refresh-token cookie → /login. Role checks happen in RoleGate (UI)
 * and in the API's admin role guards (the real protection).
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) return NextResponse.next();
  const hasSession = request.cookies.has(REFRESH_COOKIE);
  const isLogin = request.nextUrl.pathname === '/login';
  if (!hasSession && !isLogin) return NextResponse.redirect(new URL('/login', request.url));
  if (hasSession && isLogin) return NextResponse.redirect(new URL('/', request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)'],
};
