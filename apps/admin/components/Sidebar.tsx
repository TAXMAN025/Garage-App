'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MODULES, moduleForPath, ROLE_MODULES } from '@/lib/roles';
import { useSession } from '@/lib/session';

/** Navigation filtered by the admin's role. */
export function Sidebar() {
  const session = useSession();
  const pathname = usePathname();
  const allowed = session ? ROLE_MODULES[session.role] : [];
  const current = moduleForPath(pathname)?.key;
  const groups = [...new Set(MODULES.map((m) => m.group))];

  return (
    <nav
      aria-label="Admin"
      className="flex w-60 shrink-0 flex-col gap-g5 border-r border-border bg-bgCard px-g3 py-g5"
    >
      <Link href="/" className="flex items-center gap-g2 px-g3">
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-label text-textOnPrimary">
          G
        </span>
        <span className="text-h3">Garage Admin</span>
      </Link>
      {groups.map((g) => {
        const items = MODULES.filter((m) => m.group === g && allowed.includes(m.key));
        if (!items.length) return null;
        return (
          <div key={g} className="flex flex-col gap-g1">
            <span className="px-g3 text-overline uppercase text-textSecondary">{g}</span>
            {items.map((m) => (
              <Link
                key={m.key}
                href={m.href}
                aria-current={current === m.key ? 'page' : undefined}
                className={`rounded-sm px-g3 py-g2 text-body ${current === m.key ? 'bg-selected text-primary font-semibold' : 'hover:bg-bgTint'}`}
              >
                {m.label}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
