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
 * Mock admin session in a cookie (P0.5 replaces it with email + password → httpOnly JWT).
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

export function writeSession(session: AdminSession | null) {
  document.cookie = session
    ? `${SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(session))}; path=/; max-age=${60 * 60 * 8}; samesite=lax`
    : `${SESSION_COOKIE}=; path=/; max-age=0`;
  cached = session;
  listeners.forEach((l) => l());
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
