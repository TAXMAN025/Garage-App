import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

/**
 * The origin (scheme + host) the current HTTP request came in on, e.g. http://192.168.1.50:3000.
 * Local storage uses it for signed links when PUBLIC_API_URL isn't set, so a phone that reached
 * the API over Wi-Fi gets links it can open (not http://localhost, which is the phone itself).
 */
const origin = new AsyncLocalStorage<string>();

export const requestOrigin = (): string | undefined => origin.getStore();

export function captureRequestOrigin(req: Request, _res: Response, next: NextFunction): void {
  const host = req.get('host');
  if (!host) return next();
  origin.run(`${req.protocol}://${host}`, next);
}
