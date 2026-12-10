import type { AuthTokens } from '@garage/shared-types';
import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_COOKIE,
  apiBase,
  clearSession,
  REFRESH_COOKIE,
  setTokenCookies,
} from '@/lib/server/auth';

/**
 * Same-origin proxy to the Garage API for the admin panel. Attaches the access token from the
 * httpOnly cookie, refreshes it once when it is missing or rejected, and passes the response back.
 * Only /admin/* (and the shared catalogue options) are forwarded; the API's role guards are the
 * real protection.
 */
async function forward(
  request: NextRequest,
  path: string[],
  token: string | undefined,
  body: string | undefined,
) {
  const url = `${apiBase()}/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;
  return fetch(url, {
    method: request.method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
    cache: 'no-store',
  });
}

async function refresh(refreshToken: string | undefined): Promise<AuthTokens | null> {
  if (!refreshToken) return null;
  const res = await fetch(`${apiBase()}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  }).catch(() => null);
  return res?.ok ? ((await res.json()) as AuthTokens) : null;
}

async function handle(request: NextRequest, ctx: RouteContext<'/api/v1/[...path]'>) {
  const { path } = await ctx.params;
  if (path[0] !== 'admin' && path.join('/') !== 'catalogue/options') {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }

  const jar = await cookies();
  const body =
    request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text();
  let token = jar.get(ACCESS_COOKIE)?.value;
  let renewed: AuthTokens | null = null;

  if (!token) {
    renewed = await refresh(jar.get(REFRESH_COOKIE)?.value);
    token = renewed?.accessToken;
  }
  let upstream = await forward(request, path, token, body).catch(() => null);
  if (upstream?.status === 401 && !renewed) {
    renewed = await refresh(jar.get(REFRESH_COOKIE)?.value);
    if (renewed)
      upstream = await forward(request, path, renewed.accessToken, body).catch(() => null);
  }
  if (!upstream)
    return NextResponse.json({ message: 'Garage API is unreachable' }, { status: 502 });

  const res = new NextResponse(upstream.status === 204 ? null : await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  });
  if (renewed) setTokenCookies(res, renewed);
  if (upstream.status === 401) clearSession(res);
  return res;
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
