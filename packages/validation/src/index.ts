import { OtpChannel, UserRole, VehicleType } from '@garage/shared-types';
import { z } from 'zod';

/** Indian mobile number in E.164 form, e.g. +919876543210. */
export const phoneSchema = z
  .string()
  .regex(/^\+91[6-9]\d{9}$/, 'Enter a valid Indian mobile number');

export const emailSchema = z.email();

export const userRoleSchema = z.enum([UserRole.Customer, UserRole.Mechanic]);
export const vehicleTypeSchema = z.enum([
  VehicleType.TwoWheeler,
  VehicleType.FourWheeler,
  VehicleType.Commercial,
]);

/** Integer paise, never floats. */
export const paiseSchema = z.number().int().nonnegative();

export const otpSendSchema = z.discriminatedUnion('channel', [
  z.object({ channel: z.literal(OtpChannel.Phone), value: phoneSchema, role: userRoleSchema }),
  z.object({ channel: z.literal(OtpChannel.Email), value: emailSchema, role: userRoleSchema }),
]);
export type OtpSendInput = z.infer<typeof otpSendSchema>;

/** 6-digit numeric OTP. */
export const otpCodeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');

export const otpVerifySchema = z.discriminatedUnion('channel', [
  z.object({
    channel: z.literal(OtpChannel.Phone),
    value: phoneSchema,
    role: userRoleSchema,
    code: otpCodeSchema,
  }),
  z.object({
    channel: z.literal(OtpChannel.Email),
    value: emailSchema,
    role: userRoleSchema,
    code: otpCodeSchema,
  }),
]);
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export const refreshTokenSchema = z.object({ refreshToken: z.string().min(20).max(200) });
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

/** Profile setup after signup. Phone is optional for email signups (required before booking / KYC). */
export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your name').max(120),
  })
  .strict();
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
