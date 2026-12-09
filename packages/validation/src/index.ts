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
