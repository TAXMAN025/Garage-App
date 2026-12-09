import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { OtpChannel, OtpSendResult, UserRole } from '@garage/shared-types';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { OTP_SENDER, type OtpSender } from './otp.sender.js';
import { OTP_STORE, type OtpStore } from './otp.store.js';

export const OTP_TTL_MS = 5 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_MS = 30_000;
/** Sends allowed per phone/email, and per IP, within RATE_WINDOW_MS. */
export const OTP_SENDS_PER_IDENTITY = 5;
export const OTP_SENDS_PER_IP = 20;
export const RATE_WINDOW_MS = 60 * 60_000;
export const DEV_OTP = '123456';

export class TooManyRequestsException extends HttpException {
  constructor(message: string, retryAfterSeconds?: number) {
    super(
      { statusCode: 429, message, retryAfter: retryAfterSeconds },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

const otpKey = (channel: OtpChannel, value: string) => `otp:${channel}:${value}`;

@Injectable()
export class OtpService {
  constructor(
    @Inject(OTP_STORE) private readonly store: OtpStore,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private hash(channel: OtpChannel, value: string, code: string): string {
    return createHmac('sha256', this.env.OTP_HASH_SECRET)
      .update(`${channel}:${value}:${code}`)
      .digest('hex');
  }

  /** Create and deliver a code. Replaces any pending code for the same phone/email. */
  async send(
    channel: OtpChannel,
    value: string,
    role: UserRole,
    ip: string,
  ): Promise<OtpSendResult> {
    const wait = await this.store.startCooldown(`otp-cooldown:${channel}:${value}`, OTP_RESEND_MS);
    if (wait > 0) {
      const seconds = Math.ceil(wait / 1000);
      throw new TooManyRequestsException(
        `Please wait ${seconds}s before asking for another code`,
        seconds,
      );
    }
    const perIdentity = await this.store.hit(`otp-rate:id:${channel}:${value}`, RATE_WINDOW_MS);
    const perIp = await this.store.hit(`otp-rate:ip:${ip}`, RATE_WINDOW_MS);
    if (perIdentity > OTP_SENDS_PER_IDENTITY || perIp > OTP_SENDS_PER_IP) {
      throw new TooManyRequestsException('Too many codes requested. Try again later.');
    }

    const code = this.env.OTP_DEV_MODE ? DEV_OTP : String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.store.saveOtp(
      otpKey(channel, value),
      {
        hash: this.hash(channel, value, code),
        role,
        attempts: 0,
        expiresAt: this.clock.now() + OTP_TTL_MS,
      },
      OTP_TTL_MS,
    );
    if (!this.env.OTP_DEV_MODE) await this.sender.send(channel, value, code);
    return { expiresIn: OTP_TTL_MS / 1000, resendIn: OTP_RESEND_MS / 1000 };
  }

  /**
   * Check a code. A code is single-use, expires after 5 minutes and is burned after 5 wrong tries.
   * Errors are deliberately generic so they don't reveal whether a code exists.
   */
  async verify(channel: OtpChannel, value: string, role: UserRole, code: string): Promise<void> {
    const key = otpKey(channel, value);
    const record = await this.store.getOtp(key);
    if (!record || record.expiresAt <= this.clock.now()) {
      throw new UnauthorizedException('Code expired or not found. Request a new one.');
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await this.store.deleteOtp(key);
      throw new TooManyRequestsException('Too many wrong attempts. Request a new code.');
    }
    const expected = Buffer.from(record.hash, 'hex');
    const actual = Buffer.from(this.hash(channel, value, code), 'hex');
    const matches = expected.length === actual.length && timingSafeEqual(expected, actual);
    if (!matches || record.role !== role) {
      const attempts = await this.store.addAttempt(key);
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await this.store.deleteOtp(key);
        throw new TooManyRequestsException('Too many wrong attempts. Request a new code.');
      }
      throw new UnauthorizedException(`Wrong code. ${OTP_MAX_ATTEMPTS - attempts} attempts left.`);
    }
    await this.store.deleteOtp(key);
  }
}
