import { Logger } from '@nestjs/common';
import { importPKCS8, SignJWT } from 'jose';

/** A data-only push. Values must be strings (FCM data payload). */
export interface PushMessage {
  data: Record<string, string>;
  /** Seconds FCM keeps it for an offline device; offers are useless after they expire. */
  ttlSeconds: number;
  highPriority: boolean;
}

export type PushResult = 'sent' | 'invalid_token' | 'failed' | 'skipped';

export interface PushSender {
  send(token: string, msg: PushMessage): Promise<PushResult>;
}

export const PUSH_SENDER = Symbol('PUSH_SENDER');

/** No Firebase credentials: log instead of sending (development). */
export class LogPushSender implements PushSender {
  private readonly logger = new Logger('Push');

  send(token: string, msg: PushMessage): Promise<PushResult> {
    this.logger.log(
      `push (not sent, FCM not configured) ${msg.data.type ?? ''} → …${token.slice(-6)}`,
    );
    return Promise.resolve('skipped');
  }
}

export interface FcmCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

type Fetch = typeof fetch;
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/** FCM HTTP v1 with a service account (OAuth2 JWT bearer grant, token cached until near expiry). */
export class FcmPushSender implements PushSender {
  private readonly logger = new Logger('Push');
  private access: { token: string; exp: number } | null = null;

  constructor(
    private readonly creds: FcmCredentials,
    private readonly http: Fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private async accessToken(): Promise<string> {
    if (this.access && this.access.exp - 60_000 > this.now()) return this.access.token;
    const key = await importPKCS8(this.creds.privateKey.replace(/\\n/g, '\n'), 'RS256');
    const iat = Math.floor(this.now() / 1000);
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(this.creds.clientEmail)
      .setAudience(TOKEN_URL)
      .setIssuedAt(iat)
      .setExpirationTime(iat + 3600)
      .sign(key);
    const res = await this.http(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    });
    if (!res.ok) throw new Error(`FCM auth failed: ${res.status}`);
    const body = (await res.json()) as { access_token: string; expires_in: number };
    this.access = { token: body.access_token, exp: this.now() + body.expires_in * 1000 };
    return body.access_token;
  }

  async send(token: string, msg: PushMessage): Promise<PushResult> {
    try {
      const res = await this.http(
        `https://fcm.googleapis.com/v1/projects/${this.creds.projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${await this.accessToken()}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              data: msg.data,
              android: {
                priority: msg.highPriority ? 'HIGH' : 'NORMAL',
                ttl: `${msg.ttlSeconds}s`,
              },
            },
          }),
        },
      );
      if (res.ok) return 'sent';
      const text = await res.text();
      if (res.status === 404 || text.includes('UNREGISTERED')) return 'invalid_token';
      this.logger.warn(`FCM send failed: ${res.status}`);
      return 'failed';
    } catch (err) {
      this.logger.warn(`FCM send error: ${String(err)}`);
      return 'failed';
    }
  }
}
