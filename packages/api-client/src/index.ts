import type { JobStatus } from '@garage/shared-types';

/** Socket.io event names shared by the API gateway and clients. */
export const SocketEvents = {
  JobStatusChanged: 'job:status',
  JobOffer: 'job:offer',
  JobOfferClosed: 'job:offer_closed',
  MechanicLocation: 'mechanic:location',
  /** Client → server: join a job's room (customer or assigned mechanic only). */
  JobSubscribe: 'job:subscribe',
  JobUnsubscribe: 'job:unsubscribe',
  /** Server → job room: the assigned mechanic's position while on the way. */
  JobMechanicLocation: 'job:mechanic_location',
} as const;
export type SocketEvent = (typeof SocketEvents)[keyof typeof SocketEvents];

export interface JobStatusChangedPayload {
  jobId: string;
  from: JobStatus | null;
  to: JobStatus;
  at: string;
}

/** job:mechanic_location, to the job's room while the mechanic is on the way. */
export interface JobMechanicLocationPayload {
  jobId: string;
  lat: number;
  lng: number;
  heading: number | null;
  distanceM: number;
  etaMinutes: number;
  at: string;
}

/** job:offer_closed: the offer is no longer open for this mechanic. */
export interface JobOfferClosedPayload {
  offerId: string;
  jobId: string;
  reason: 'lost' | 'expired' | 'cancelled';
}

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  /**
   * Called once when an authenticated request gets 401. Resolve true after refreshing the access
   * token to retry the request once; false to give up (the 401 is thrown).
   */
  onUnauthorized?: () => Promise<boolean>;
  fetchImpl?: typeof fetch;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(messageFrom(body) ?? `API request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

/** The API's human-readable message ({ message: string }), if the body has one. */
function messageFrom(body: unknown): string | null {
  if (body && typeof body === 'object' && 'message' in body) {
    const m = (body as { message: unknown }).message;
    if (typeof m === 'string') return m;
  }
  return null;
}

/** Minimal typed fetch wrapper. Endpoints get added per phase. */
export function createApiClient(options: ApiClientOptions) {
  // Look fetch up per call so a polyfill or test double installed later is used.
  const doFetch: typeof fetch = (input, init) => (options.fetchImpl ?? fetch)(input, init);

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    retried = false,
  ): Promise<T> {
    const token = options.getAccessToken ? await options.getAccessToken() : null;
    const res = await doFetch(`${options.baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 401 && token && !retried && options.onUnauthorized) {
      if (await options.onUnauthorized()) return request<T>(method, path, body, true);
    }
    const text = await res.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = text;
    }
    if (!res.ok) throw new ApiError(res.status, data);
    return data as T;
  }

  return {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
    patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    delete: <T>(path: string) => request<T>('DELETE', path),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
