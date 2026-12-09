'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ROLE_LABEL } from '@/lib/roles';
import { useSession, writeSession } from '@/lib/session';
import { Button } from './ui';

export function Topbar() {
  const session = useSession();
  const router = useRouter();
  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-bgCard px-g6">
      <span className="text-caption text-textSecondary">Surat · mock data (USE_MOCKS)</span>
      {session ? (
        <div className="flex items-center gap-g3">
          <div className="flex flex-col items-end">
            <span className="text-bodyStrong">{session.name}</span>
            <span className="text-caption text-textSecondary">{ROLE_LABEL[session.role]}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Log out"
            onClick={() => {
              writeSession(null);
              router.replace('/login');
            }}
          >
            <LogOut size={18} />
          </Button>
        </div>
      ) : null}
    </header>
  );
}
