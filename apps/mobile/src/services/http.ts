import { createApiClient } from '@garage/api-client';
import { env } from '../config/env';
import { getAccessToken, refreshSession } from '../features/auth/session';

/** Typed API client: Bearer access token, one automatic refresh + retry on 401. */
export const http = createApiClient({
  baseUrl: env.apiUrl,
  getAccessToken,
  onUnauthorized: refreshSession,
});

/** For auth endpoints that must not carry (or refresh) a token. */
export const publicHttp = createApiClient({ baseUrl: env.apiUrl });
