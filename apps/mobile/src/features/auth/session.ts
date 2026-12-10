import type { AuthTokens, Me } from '@garage/shared-types';
import { ApiError, createApiClient } from '@garage/api-client';
import { env } from '../../config/env';
import { tokenStorage } from '../../services/tokenStorage';
import { type Session, useAuthStore } from './store';

/**
 * Token lifecycle for the real API (USE_MOCK_AUTH=false):
 * - access token (15 min) in memory, refresh token (30 days, rotated) in Keychain;
 * - on 401, http.ts calls refreshSession() once, single-flight, then retries;
 * - a failed refresh, or any signOut(), clears tokens and returns to the auth stack.
 */
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

// Own client so refresh never recurses through the 401 handler.
const authHttp = createApiClient({ baseUrl: env.apiUrl });

export const getAccessToken = (): string | null => accessToken;

/** Keep tokens from a login or refresh. */
export async function startSession(tokens: AuthTokens): Promise<void> {
  accessToken = tokens.accessToken;
  await tokenStorage.saveRefreshToken(tokens.refreshToken);
}

export function sessionFromMe(me: Me): Session {
  const name = me.name ?? '';
  return me.role === 'mechanic'
    ? { userId: me.id, name, role: 'mechanic', kycStatus: me.kycStatus ?? 'pending' }
    : { userId: me.id, name, role: 'customer' };
}

/** Only these mean the server looked at the refresh token and refused it. */
const isRejection = (e: unknown): boolean => {
  // Check the status, not just the class: ApiError can come from more than one module copy.
  const status =
    e instanceof ApiError
      ? e.status
      : e && typeof e === 'object' && 'status' in e && typeof e.status === 'number'
        ? e.status
        : null;
  return status === 400 || status === 401 || status === 403;
};

/** Last refresh failed because the API couldn't be reached (network, 5xx), not a bad token. */
let lastRefreshUnreachable = false;

async function doRefresh(): Promise<boolean> {
  lastRefreshUnreachable = false;
  const refreshToken = await tokenStorage.loadRefreshToken();
  if (!refreshToken) return false;
  try {
    const tokens = await authHttp.post<AuthTokens>('/auth/refresh', { refreshToken });
    await startSession(tokens);
    return true;
  } catch (e) {
    accessToken = null;
    if (!isRejection(e)) {
      // Offline, server down or a database blip: keep the login and try again later.
      lastRefreshUnreachable = true;
      return false;
    }
    await tokenStorage.clear();
    if (useAuthStore.getState().session) useAuthStore.getState().signOut();
    return false;
  }
}

/** Get a new access token with the stored refresh token. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  if (env.useMockAuth) return Promise.resolve(false);
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export type RestoreResult =
  | { kind: 'session'; session: Session }
  | { kind: 'signedOut' }
  /** A login is stored but the API can't be reached right now: offer a retry, don't sign out. */
  | { kind: 'offline' };

/** On app start: a stored refresh token becomes a signed-in session. */
export async function restoreSession(): Promise<RestoreResult> {
  if (env.useMockAuth) return { kind: 'signedOut' };
  const ok = await refreshSession();
  if (!ok || !accessToken) return { kind: lastRefreshUnreachable ? 'offline' : 'signedOut' };
  try {
    const me = await createApiClient({ baseUrl: env.apiUrl, getAccessToken }).get<Me>('/me');
    return { kind: 'session', session: sessionFromMe(me) };
  } catch (e) {
    return { kind: isRejection(e) ? 'signedOut' : 'offline' };
  }
}

const signOutListeners = new Set<() => void>();

/** Run something on every sign-out (e.g. close the socket). */
export function onSignOut(cb: () => void): () => void {
  signOutListeners.add(cb);
  return () => signOutListeners.delete(cb);
}

// Every sign-out path (profile, settings, dev menu, failed refresh) ends the server session too.
useAuthStore.subscribe((state, prev) => {
  if (!prev.session || state.session) return;
  for (const cb of signOutListeners) cb();
  if (env.useMockAuth) return;
  accessToken = null;
  void (async () => {
    const refreshToken = await tokenStorage.loadRefreshToken();
    await tokenStorage.clear();
    if (refreshToken) await authHttp.post('/auth/logout', { refreshToken }).catch(() => undefined);
  })();
});
