import { createApiClient } from '@garage/api-client';
import { env } from '../config/env';

/** Typed API client. Token storage + refresh arrive in P0.5. */
export const http = createApiClient({ baseUrl: env.apiUrl });
