import { Logger } from '@nestjs/common';
import type { OtpChannel } from '@garage/shared-types';

/** Delivers a login code by SMS or email. Real providers (SMS gateway, Resend/SES) plug in here. */
export interface OtpSender {
  send(channel: OtpChannel, to: string, code: string): Promise<void>;
}

export const OTP_SENDER = Symbol('OTP_SENDER');

/**
 * Used until SMS / email providers are configured. Never logs the code itself; with OTP_DEV_MODE the
 * code is always 123456, so nothing needs to be delivered.
 */
export class NoopOtpSender implements OtpSender {
  private readonly logger = new Logger('OtpSender');

  async send(channel: OtpChannel, to: string): Promise<void> {
    const masked =
      channel === 'phone'
        ? `${to.slice(0, 3)}******${to.slice(-2)}`
        : to.replace(/^(.).*(@.*)$/, '$1***$2');
    this.logger.log(
      `OTP requested for ${channel} ${masked} (no provider configured; nothing sent)`,
    );
  }
}
