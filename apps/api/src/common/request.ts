import type { Request } from 'express';
import type { AuthPrincipal } from '../modules/auth/auth.types.js';

export interface AppRequest extends Request {
  /** Set by JwtAuthGuard on authenticated routes. */
  auth?: AuthPrincipal;
}

/** Client IP for rate limiting (trust proxy is set in main.ts). */
export const clientIp = (req: Request): string => req.ip ?? req.socket.remoteAddress ?? 'unknown';
