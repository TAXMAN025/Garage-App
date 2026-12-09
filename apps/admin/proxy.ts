import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from './lib/roles';

/**
 * Optimistic auth check: no session cookie → /login. Role checks happen in RoleGate (UI)
 * and, once the API exists, in the admin role guards (the real protection).
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isLogin = request.nextUrl.pathname === '/login';
  if (!hasSession && !isLogin) return NextResponse.redirect(new URL('/login', request.url));
  if (hasSession && isLogin) return NextResponse.redirect(new URL('/', request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)'],
};
