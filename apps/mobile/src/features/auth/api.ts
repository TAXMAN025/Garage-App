import { ApiError } from '@garage/api-client';
import type {
  Me,
  OtpChannel,
  OtpSendResult,
  OtpVerifyResult,
  UserRole,
} from '@garage/shared-types';
import { env } from '../../config/env';
import { mockResponse } from '../../mocks/delay';
import { http, publicHttp } from '../../services/http';
import { mockAccounts } from './mockAccounts';

/** Dev builds accept 123456 (mirrors OTP_DEV_MODE on the API). */
export const DEV_OTP = '123456';

export interface OtpTarget {
  channel: OtpChannel;
  value: string;
  role: UserRole;
}

/** POST /v1/auth/otp/send. Value is already validated (+91 phone or lowercase email). */
export function sendOtp(target: OtpTarget): Promise<OtpSendResult> {
  if (env.useMockAuth) return mockResponse({ expiresIn: 300, resendIn: 30 });
  return publicHttp.post<OtpSendResult>('/auth/otp/send', target);
}

/** POST /v1/auth/otp/verify. Mock: 123456 creates a new account for the chosen role. */
export async function verifyOtp(input: OtpTarget & { code: string }): Promise<OtpVerifyResult> {
  if (!env.useMockAuth) return publicHttp.post<OtpVerifyResult>('/auth/otp/verify', input);
  if (input.code !== DEV_OTP) throw new ApiError(401, { message: 'Wrong code. Try again.' });
  const base = input.role === 'mechanic' ? mockAccounts.mechanicPending : mockAccounts.customer;
  const user: Me = {
    id: base.userId,
    role: input.role,
    name: null,
    phone: input.channel === 'phone' ? input.value : null,
    email: input.channel === 'email' ? input.value : null,
    phoneVerifiedAt: input.channel === 'phone' ? new Date().toISOString() : null,
    emailVerifiedAt: input.channel === 'email' ? new Date().toISOString() : null,
    ...(input.role === 'mechanic' ? { kycStatus: 'pending' as const } : {}),
  };
  return mockResponse({
    user,
    isNewUser: true,
    accessToken: 'mock',
    accessExpiresAt: new Date().toISOString(),
    refreshToken: 'mock',
    refreshExpiresAt: new Date().toISOString(),
  });
}

/** PATCH /v1/me (profile setup). */
export function updateMe(name: string, current: Me): Promise<Me> {
  if (env.useMockAuth) return mockResponse({ ...current, name });
  return http.patch<Me>('/me', { name });
}

/** A message to show for a failed auth call. */
export function authErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Try again.',
): string {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.status >= 500)
      return 'Garage is unreachable right now. Try again.';
    return error.message;
  }
  if (error instanceof TypeError) return 'No connection. Check your internet and try again.';
  return fallback;
}
