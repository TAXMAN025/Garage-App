import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiBase, clearSession, REFRESH_COOKIE } from '@/lib/server/auth';

/** Revoke the refresh token on the API, then clear the cookies. */
export async function POST() {
  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await fetch(`${apiBase()}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    }).catch(() => undefined);
  }
  const res = new NextResponse(null, { status: 204 });
  clearSession(res);
  return res;
}
