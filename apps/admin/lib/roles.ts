import type { AdminRole } from '@garage/shared-types';

export type ModuleKey =
  | 'dashboard'
  | 'live-ops'
  | 'customers'
  | 'mechanics'
  | 'kyc'
  | 'services'
  | 'pricing'
  | 'zones'
  | 'finance'
  | 'payouts'
  | 'refunds'
  | 'support'
  | 'reviews'
  | 'offers'
  | 'notifications'
  | 'reports'
  | 'settings'
  | 'admins';

export interface ModuleDef {
  key: ModuleKey;
  label: string;
  href: string;
  group: 'Operations' | 'Catalogue' | 'Money' | 'Engagement' | 'Admin';
}

export const MODULES: ModuleDef[] = [
  { key: 'dashboard', label: 'Dashboard', href: '/', group: 'Operations' },
  { key: 'live-ops', label: 'Live operations', href: '/live-ops', group: 'Operations' },
  { key: 'customers', label: 'Customers', href: '/customers', group: 'Operations' },
  { key: 'mechanics', label: 'Mechanics', href: '/mechanics', group: 'Operations' },
  { key: 'kyc', label: 'KYC review', href: '/kyc', group: 'Operations' },
  { key: 'services', label: 'Services', href: '/services', group: 'Catalogue' },
  { key: 'pricing', label: 'Pricing', href: '/pricing', group: 'Catalogue' },
  { key: 'zones', label: 'Zones', href: '/zones', group: 'Catalogue' },
  { key: 'finance', label: 'Payments', href: '/finance', group: 'Money' },
  { key: 'payouts', label: 'Payouts', href: '/payouts', group: 'Money' },
  { key: 'refunds', label: 'Refunds', href: '/refunds', group: 'Money' },
  { key: 'support', label: 'Support tickets', href: '/support', group: 'Engagement' },
  { key: 'reviews', label: 'Reviews', href: '/reviews', group: 'Engagement' },
  { key: 'offers', label: 'Offers', href: '/offers', group: 'Engagement' },
  { key: 'notifications', label: 'Notifications', href: '/notifications', group: 'Engagement' },
  { key: 'reports', label: 'Reports', href: '/reports', group: 'Admin' },
  { key: 'settings', label: 'Settings', href: '/settings', group: 'Admin' },
  { key: 'admins', label: 'Admins & roles', href: '/admins', group: 'Admin' },
];

const ALL = MODULES.map((m) => m.key);

/** Which modules each admin role sees. The admin API enforces the same with role guards. */
export const ROLE_MODULES: Record<AdminRole, ModuleKey[]> = {
  super_admin: ALL,
  ops: [
    'dashboard',
    'live-ops',
    'customers',
    'mechanics',
    'kyc',
    'services',
    'pricing',
    'zones',
    'reviews',
    'reports',
  ],
  support: ['dashboard', 'live-ops', 'customers', 'mechanics', 'support', 'reviews', 'refunds'],
  finance: ['dashboard', 'finance', 'payouts', 'refunds', 'reports', 'pricing'],
};

export const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: 'Super admin',
  ops: 'Operations',
  support: 'Support',
  finance: 'Finance',
};

export const SESSION_COOKIE = 'garage_admin_session';

export function moduleForPath(pathname: string): ModuleDef | undefined {
  if (pathname === '/') return MODULES[0];
  return MODULES.filter((m) => m.href !== '/').find(
    (m) => pathname === m.href || pathname.startsWith(`${m.href}/`),
  );
}

export function canAccess(role: AdminRole, pathname: string): boolean {
  const mod = moduleForPath(pathname);
  return !mod || ROLE_MODULES[role].includes(mod.key);
}
