import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The 4-digit job start code (docs/ARCHITECTURE.md "Job start OTP"). Derived from the job id with
 * a server secret, so nothing readable is stored and the customer's app can always show it; only
 * the customer (and the API) can see it. The mechanic proves they reached the customer by typing it.
 */
export function startOtpFor(secret: string, jobId: string): string {
  const mac = createHmac('sha256', secret).update(`job-start/v1/${jobId}`).digest();
  return String(mac.readUInt32BE(0) % 10_000).padStart(4, '0');
}

export function checkStartOtp(secret: string, jobId: string, code: string): boolean {
  const want = Buffer.from(startOtpFor(secret, jobId));
  const got = Buffer.from(code.padEnd(4).slice(0, 8));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Wrong codes allowed per job before the mechanic has to wait (stops guessing 10 000 codes). */
export const START_OTP_MAX_TRIES = 5;
export const START_OTP_LOCK_MS = 10 * 60_000;
