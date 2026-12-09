'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { canAccess } from '@/lib/roles';
import { useSession } from '@/lib/session';
import { Card } from './ui';

/** Client-side check after the proxy's cookie check: hide modules the role can't use. */
export function RoleGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (
      session === null &&
      typeof document !== 'undefined' &&
      !document.cookie.includes('garage_admin_session=')
    )
      router.replace('/login');
  }, [session, router]);

  // Server render has no session yet (cookie is read on the client); the proxy already
  // required one, so render the page and only block once we know the role lacks access.
  if (session && !canAccess(session.role, pathname)) {
    return (
      <Card title="No access">
        <p className="text-textSecondary">
          Your role can’t open this module. Ask a super admin if you need it.
        </p>
      </Card>
    );
  }
  return <>{children}</>;
}
