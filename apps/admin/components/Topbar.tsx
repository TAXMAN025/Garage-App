'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ROLE_LABEL } from '@/lib/roles';
import { logout, useSession } from '@/lib/session';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/** Top row: data-source note on the left, the signed-in admin pill and log out on the right. */
export function Topbar() {
  const session = useSession();
  const router = useRouter();
  return (
    <header className="flex flex-wrap items-center justify-between gap-g3 px-g6 pt-g5">
      <span className="rounded-full bg-accentBg px-g4 py-g2 text-label text-onAccent">
        KYC, people, catalogue, pricing and zones are live · other pages use mock data
      </span>
      {session ? (
        <div className="flex items-center gap-g2">
          <div className="flex items-center gap-g3 rounded-full bg-bgCard py-g1 pl-g1 pr-g5 shadow-card">
            <span className="flex size-10 items-center justify-center rounded-full bg-accentBg text-label text-onAccent">
              {initials(session.name)}
            </span>
            <span className="flex flex-col">
              <span className="text-bodyStrong">{session.name}</span>
              <span className="text-caption text-textSecondary">{ROLE_LABEL[session.role]}</span>
            </span>
          </div>
          <button
            type="button"
            aria-label="Log out"
            title="Log out"
            className="flex size-12 items-center justify-center rounded-full bg-bgCard text-textPrimary shadow-card transition-colors hover:bg-dangerBg hover:text-danger focus-visible:outline-2 focus-visible:outline-focus"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      ) : null}
    </header>
  );
}
