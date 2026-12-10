'use client';

import {
  BadgePercent,
  Bell,
  BookOpen,
  ChartColumn,
  CreditCard,
  Headset,
  LayoutDashboard,
  type LucideIcon,
  Map,
  Radio,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  Undo2,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MODULES, moduleForPath, ROLE_MODULES, type ModuleKey } from '@/lib/roles';
import { useSession } from '@/lib/session';

const ICONS: Record<ModuleKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  'live-ops': Radio,
  customers: Users,
  mechanics: Wrench,
  kyc: ShieldCheck,
  services: BookOpen,
  pricing: Tag,
  zones: Map,
  finance: CreditCard,
  payouts: ReceiptIndianRupee,
  refunds: Undo2,
  support: Headset,
  reviews: Star,
  offers: BadgePercent,
  notifications: Bell,
  reports: ChartColumn,
  settings: Settings,
  admins: UserCog,
};

/** Floating navigation panel, filtered by the admin's role. */
export function Sidebar() {
  const session = useSession();
  const pathname = usePathname();
  const allowed = session ? ROLE_MODULES[session.role] : [];
  const current = moduleForPath(pathname)?.key;
  const groups = [...new Set(MODULES.map((m) => m.group))];

  return (
    <nav
      aria-label="Admin"
      className="sticky top-g4 m-g4 mr-0 flex max-h-[calc(100vh-2rem)] w-64 shrink-0 flex-col gap-g5 overflow-y-auto rounded-xl bg-bgCard px-g3 py-g5 shadow-float"
    >
      <Link href="/" className="flex items-center gap-g3 px-g3">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary text-h3 text-textOnPrimary shadow-card">
          G
        </span>
        <span className="flex flex-col">
          <span className="text-h3">Garage</span>
          <span className="text-caption text-textSecondary">Admin · Surat</span>
        </span>
      </Link>
      {groups.map((g) => {
        const items = MODULES.filter((m) => m.group === g && allowed.includes(m.key));
        if (!items.length) return null;
        return (
          <div key={g} className="flex flex-col gap-g1">
            <span className="px-g3 pb-g1 text-overline uppercase text-textSecondary">{g}</span>
            {items.map((m) => {
              const Icon = ICONS[m.key];
              const active = current === m.key;
              return (
                <Link
                  key={m.key}
                  href={m.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-g3 rounded-full px-g3 py-g2 text-body transition-colors ${
                    active
                      ? 'bg-primary font-semibold text-textOnPrimary shadow-card'
                      : 'text-textPrimary hover:bg-bgTint'
                  }`}
                >
                  <Icon size={18} aria-hidden />
                  {m.label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
