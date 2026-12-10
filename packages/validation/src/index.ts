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

// ── Customer profile, vehicles, addresses (P1.1) ─────────────────────────────

/** Indian registration plate, stored without spaces in upper case: GJ05AB1234, MH12A1, 22BH1234AA. */
export const plateSchema = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, '').toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}|\d{2}BH\d{4}[A-Z]{1,2})$/,
        'Enter a plate like GJ 05 AB 1234',
      ),
  );

export const fuelSchema = z.enum(['petrol', 'diesel', 'cng', 'ev', 'hybrid']);

const vehicleFields = {
  type: vehicleTypeSchema,
  brand: z.string().trim().min(1, 'Enter the brand').max(40),
  model: z.string().trim().min(1, 'Enter the model').max(60),
  fuel: fuelSchema.nullable().default(null),
  year: z
    .number()
    .int()
    .min(1980)
    .max(new Date().getFullYear() + 1)
    .nullable()
    .default(null),
  plateNumber: plateSchema,
  isDefault: z.boolean().optional(),
};

export const vehicleCreateSchema = z.object(vehicleFields).strict();
export type VehicleCreateInput = z.infer<typeof vehicleCreateSchema>;

export const vehicleUpdateSchema = z
  .object({
    type: vehicleFields.type.optional(),
    brand: vehicleFields.brand.optional(),
    model: vehicleFields.model.optional(),
    fuel: fuelSchema.nullable().optional(),
    year: z
      .number()
      .int()
      .min(1980)
      .max(new Date().getFullYear() + 1)
      .nullable()
      .optional(),
    plateNumber: plateSchema.optional(),
    isDefault: z.literal(true).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type VehicleUpdateInput = z.infer<typeof vehicleUpdateSchema>;

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const addressCreateSchema = z
  .object({
    label: z.string().trim().min(1).max(30).nullable().default(null),
    addressLine: z.string().trim().min(6, 'Add house/flat number and area').max(300),
    location: geoPointSchema,
  })
  .strict();
export type AddressCreateInput = z.infer<typeof addressCreateSchema>;

export const addressUpdateSchema = z
  .object({
    label: z.string().trim().min(1).max(30).nullable().optional(),
    addressLine: z.string().trim().min(6).max(300).optional(),
    location: geoPointSchema.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type AddressUpdateInput = z.infer<typeof addressUpdateSchema>;

/** Add or change the account's phone: send a code, then verify it. */
export const phoneOtpSendSchema = z.object({ phone: phoneSchema }).strict();
export const phoneOtpVerifySchema = z.object({ phone: phoneSchema, code: otpCodeSchema }).strict();
export type PhoneOtpVerifyInput = z.infer<typeof phoneOtpVerifySchema>;

// ── Mechanic KYC (P1.2) ──────────────────────────────────────────────────────

export const kycDocTypeSchema = z.enum([
  'aadhaar',
  'pan',
  'driving_licence',
  'vehicle_rc',
  'selfie',
]);
export type KycDocTypeInput = z.infer<typeof kycDocTypeSchema>;
/** Documents every mechanic must have before review. */
export const REQUIRED_KYC_DOCS = ['aadhaar', 'driving_licence', 'selfie'] as const;

export const uploadContentTypeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);

/** Ask for a presigned upload URL for one KYC document or the profile photo. */
export const kycUploadRequestSchema = z
  .object({
    purpose: z.union([kycDocTypeSchema, z.literal('avatar')]),
    contentType: uploadContentTypeSchema,
  })
  .strict();
export type KycUploadRequest = z.infer<typeof kycUploadRequestSchema>;

/** Only the last 4 characters of an ID number are ever sent or stored. */
export const idLast4Schema = z.string().regex(/^[0-9A-Za-z]{4}$/, 'Enter the last 4 characters');
export const ifscSchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC looks like HDFC0001234'));
export const upiSchema = z
  .string()
  .trim()
  .regex(/^[\w.-]{2,}@[a-zA-Z]{2,}$/, 'UPI ID looks like name@okhdfc');

export const kycDocumentInputSchema = z
  .object({
    docType: kycDocTypeSchema,
    fileKey: z.string().min(1).max(300),
    last4: idLast4Schema.nullable().default(null),
  })
  .strict()
  .refine((d) => d.docType === 'selfie' || d.last4 !== null, {
    message: 'Last 4 characters are required for ID documents',
    path: ['last4'],
  });

export const kycBankSchema = z
  .object({
    holder: z.string().trim().min(3).max(120).optional(),
    /** Sent once over TLS; the server keeps only the last 4 digits. */
    accountNumber: z
      .string()
      .regex(/^\d{9,18}$/, 'Account number is 9 to 18 digits')
      .optional(),
    ifsc: ifscSchema.optional(),
    upiId: upiSchema.optional(),
  })
  .strict()
  .refine(
    (b) => (b.holder && b.accountNumber && b.ifsc) || b.upiId,
    'Add a bank account or a UPI ID',
  );

/**
 * Submit (or resubmit) KYC. Documents not included keep their current row, so a resubmission after a
 * rejection only needs the replaced documents.
 */
export const kycSubmitSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    homeArea: z.string().trim().min(3).max(80),
    avatarKey: z.string().min(1).max(300).nullable().default(null),
    skillIds: z.array(z.uuid()).min(1, 'Pick at least one skill').max(20),
    vehicleTypes: z.array(vehicleTypeSchema).min(1, 'Pick at least one vehicle type'),
    equipmentIds: z.array(z.uuid()).max(20).default([]),
    documents: z.array(kycDocumentInputSchema).max(10),
    /** Optional on resubmission when an account is already on file (it is kept). */
    bank: kycBankSchema.optional(),
  })
  .strict();
export type KycSubmitInput = z.infer<typeof kycSubmitSchema>;
