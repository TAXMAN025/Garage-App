import type { AuthTokens, Me } from '@garage/shared-types';
import { createApiClient } from '@garage/api-client';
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

async function doRefresh(): Promise<boolean> {
  const refreshToken = await tokenStorage.loadRefreshToken();
  if (!refreshToken) return false;
  try {
    const tokens = await authHttp.post<AuthTokens>('/auth/refresh', { refreshToken });
    await startSession(tokens);
    return true;
  } catch {
    accessToken = null;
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

/** On app start: a stored refresh token becomes a signed-in session, or null. */
export async function restoreSession(): Promise<Session | null> {
  if (env.useMockAuth) return null;
  if (!(await refreshSession()) || !accessToken) return null;
  try {
    const me = await createApiClient({ baseUrl: env.apiUrl, getAccessToken }).get<Me>('/me');
    return sessionFromMe(me);
  } catch {
    return null;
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
