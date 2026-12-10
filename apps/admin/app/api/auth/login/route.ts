import type { AdminLoginResult } from '@garage/shared-types';
import { NextResponse } from 'next/server';
import { apiBase, setDisplaySession, setTokenCookies } from '@/lib/server/auth';

/** Email + password → API admin login → httpOnly token cookies. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const upstream = await fetch(`${apiBase()}/admin/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': request.headers.get('user-agent') ?? 'garage-admin',
      'X-Forwarded-For': request.headers.get('x-forwarded-for') ?? '',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  }).catch(() => null);
  if (!upstream)
    return NextResponse.json({ message: 'Garage API is unreachable' }, { status: 502 });
  const data = (await upstream.json().catch(() => ({}))) as AdminLoginResult & { message?: string };
  if (!upstream.ok)
    return NextResponse.json(
      { message: data.message ?? 'Login failed' },
      { status: upstream.status },
    );
  const res = NextResponse.json({ admin: data.admin });
  setTokenCookies(res, data);
  setDisplaySession(res, data);
  return res;
}
