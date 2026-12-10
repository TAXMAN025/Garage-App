'use client';

import type { AdminRole } from '@garage/shared-types';
import { createContext, type ReactNode, useContext, useSyncExternalStore } from 'react';
import { SESSION_COOKIE } from './roles';

export interface AdminSession {
  name: string;
  email: string;
  role: AdminRole;
}

/**
 * Display copy of the admin session (name, email, role), set by /api/auth/login next to the
 * httpOnly token cookies. It only drives the UI (sidebar, RoleGate); the API checks the token.
 * Read on the client so pages stay static under Cache Components.
 */
function readCookie(): AdminSession | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie.split('; ').find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw.split('=').slice(1).join('='))) as AdminSession;
  } catch {
    return null;
  }
}

let cached: AdminSession | null | undefined;
const listeners = new Set<() => void>();

function snapshot() {
  if (cached === undefined) cached = readCookie();
  return cached;
}

/** Re-read the cookie after login, or forget it after logout (the server clears the cookies). */
export function writeSession(session: AdminSession | null) {
  if (!session) document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
  cached = session ?? null;
  listeners.forEach((l) => l());
}

export function reloadSession() {
  cached = readCookie();
  listeners.forEach((l) => l());
}

export async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
  writeSession(null);
}

const SessionContext = createContext<AdminSession | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => null,
  );
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
