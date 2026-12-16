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

// ── Admin (P1.3) ─────────────────────────────────────────────────────────────

const paise = z.number().int().min(0).max(10_000_000_00); // up to ₹1 crore

export const adminListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const adminMechanicsQuerySchema = adminListQuerySchema.extend({
  kycStatus: z.enum(['pending', 'submitted', 'approved', 'rejected', 'suspended']).optional(),
});

/** Per-document KYC decisions. Rejections need a reason the mechanic will see. */
export const kycDecisionSchema = z
  .object({
    decisions: z
      .array(
        z
          .object({
            documentId: z.uuid(),
            status: z.enum(['approved', 'rejected']),
            reason: z.string().trim().min(3).max(200).optional(),
          })
          .strict()
          .refine((d) => d.status === 'approved' || !!d.reason, {
            message: 'A rejection needs a reason',
            path: ['reason'],
          }),
      )
      .min(1),
  })
  .strict();
export type KycDecisionInput = z.infer<typeof kycDecisionSchema>;

export const userStatusUpdateSchema = z.object({ status: z.enum(['active', 'blocked']) }).strict();

export const issueQuestionSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(120),
  options: z.array(z.string().min(1).max(60)).min(2).max(10),
});

export const serviceCreateSchema = z
  .object({
    code: z.string().regex(/^[a-z][a-z0-9_]{2,40}$/, 'lower_snake_case code'),
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).nullable().default(null),
    isActive: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(999).nullable().default(null),
    needsEquipmentId: z.uuid().nullable().default(null),
    skillIds: z.array(z.uuid()).min(1),
    issueQuestions: z.array(issueQuestionSchema).max(10).default([]),
  })
  .strict();
export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;

export const serviceUpdateSchema = serviceCreateSchema
  .omit({ code: true })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;

const priceFields = {
  visitFee: paise,
  labourMin: paise,
  labourMax: paise,
  perKmFee: paise.default(0),
  commissionPct: z.number().min(0).max(100),
};

/** Upsert prices by (service, zone, vehicle type). Amounts are integer paise. */
export const pricesUpsertSchema = z
  .array(
    z
      .object({
        serviceId: z.uuid(),
        zoneId: z.uuid(),
        vehicleType: vehicleTypeSchema,
        ...priceFields,
      })
      .strict()
      .refine((p) => p.labourMax >= p.labourMin, {
        message: 'Labour max must be at least labour min',
        path: ['labourMax'],
      }),
  )
  .min(1)
  .max(200);
export type PricesUpsertInput = z.infer<typeof pricesUpsertSchema>;

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time as HH:MM');

const surchargeBase = z
  .object({
    zoneId: z.uuid().nullable().default(null),
    type: z.enum(['night', 'highway', 'peak', 'holiday']),
    amount: paise.nullable().default(null),
    percent: z.number().min(0).max(100).nullable().default(null),
    startsAt: hhmm.nullable().default(null),
    endsAt: hhmm.nullable().default(null),
    isActive: z.boolean().default(true),
  })
  .strict();

export const surchargeCreateSchema = surchargeBase
  .refine(
    (s) => (s.amount === null) !== (s.percent === null),
    'Set either a flat amount or a percent',
  )
  .refine(
    (s) => s.type !== 'night' || (s.startsAt !== null && s.endsAt !== null),
    'A night surcharge needs a time window',
  );
export type SurchargeCreateInput = z.infer<typeof surchargeCreateSchema>;

export const surchargeUpdateSchema = surchargeBase
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type SurchargeUpdateInput = z.infer<typeof surchargeUpdateSchema>;

const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export const geoJsonMultiPolygonSchema = z.object({
  type: z.literal('MultiPolygon'),
  coordinates: z
    .array(
      z
        .array(
          z
            .array(position)
            .min(4)
            .refine((ring) => {
              const a = ring[0];
              const b = ring[ring.length - 1];
              return !!a && !!b && a[0] === b[0] && a[1] === b[1];
            }, 'Each ring must be closed'),
        )
        .min(1),
    )
    .min(1),
});

export const zoneCreateSchema = z
  .object({
    city: z.string().trim().min(2).max(60),
    name: z.string().trim().min(2).max(60),
    boundary: geoJsonMultiPolygonSchema,
    matchRadiusM: z.number().int().min(500).max(50_000).default(5000),
    maxRadiusM: z.number().int().min(500).max(100_000).default(15000),
    isActive: z.boolean().default(false),
  })
  .strict()
  .refine((z) => z.maxRadiusM >= z.matchRadiusM, 'Max radius must be at least the match radius');
export type ZoneCreateInput = z.infer<typeof zoneCreateSchema>;

export const zoneUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    boundary: geoJsonMultiPolygonSchema.optional(),
    matchRadiusM: z.number().int().min(500).max(50_000).optional(),
    maxRadiusM: z.number().int().min(500).max(100_000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type ZoneUpdateInput = z.infer<typeof zoneUpdateSchema>;

// ── Catalogue and estimates (P1.4) ───────────────────────────────────────────

export const servicesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  vehicleType: vehicleTypeSchema.optional(),
});
export type ServicesQuery = z.infer<typeof servicesQuerySchema>;

export const estimateRequestSchema = z
  .object({
    serviceId: z.uuid(),
    vehicleType: vehicleTypeSchema,
    location: geoPointSchema,
    /** Towing destination; per-km is charged on the distance to it. */
    dropLocation: geoPointSchema.optional(),
    onHighway: z.boolean().default(false),
  })
  .strict();
export type EstimateRequest = z.infer<typeof estimateRequestSchema>;

// ── Booking (P2.1) ───────────────────────────────────────────────────────────

export const MAX_ISSUE_PHOTOS = 4;
export const MAX_VOICE_NOTE_SECONDS = 120;

export const jobMediaUploadSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('issue_photo'), contentType: uploadContentTypeSchema }).strict(),
  z
    .object({
      kind: z.literal('voice_note'),
      contentType: z.enum(['audio/mp4', 'audio/aac', 'audio/mpeg']),
    })
    .strict(),
]);
export type JobMediaUploadInput = z.infer<typeof jobMediaUploadSchema>;

export const jobCreateSchema = z
  .object({
    /** The signed estimate the customer saw (POST /customer/estimates). */
    priceSnapshotId: z.string().min(20).max(4000),
    serviceId: z.uuid(),
    vehicleId: z.uuid(),
    location: geoPointSchema,
    address: z.string().trim().min(6).max(300),
    dropLocation: geoPointSchema.optional(),
    dropAddress: z.string().trim().min(3).max(300).optional(),
    issueText: z.string().trim().max(1000).optional(),
    issueAnswers: z.record(z.string().max(40), z.string().max(60)).optional(),
    media: z
      .array(
        z
          .object({
            kind: z.enum(['issue_photo', 'voice_note']),
            fileKey: z.string().min(1).max(300),
            durationS: z.number().int().min(1).max(MAX_VOICE_NOTE_SECONDS).optional(),
          })
          .strict(),
      )
      .max(MAX_ISSUE_PHOTOS + 1)
      .default([]),
    isSos: z.boolean().default(false),
  })
  .strict()
  .refine(
    (j) => j.media.filter((m) => m.kind === 'issue_photo').length <= MAX_ISSUE_PHOTOS,
    `Up to ${MAX_ISSUE_PHOTOS} photos`,
  )
  .refine(
    (j) => j.media.filter((m) => m.kind === 'voice_note').length <= 1,
    'One voice note at most',
  );
export type JobCreateInput = z.infer<typeof jobCreateSchema>;

// ── Job state (P2.2) ─────────────────────────────────────────────────────────

export const jobCancelSchema = z.object({ reason: z.string().trim().min(2).max(200) }).strict();
export type JobCancelInput = z.infer<typeof jobCancelSchema>;

// ── Mechanic availability and live location (P2.4) ──────────────────────────

const fixPoint = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const availabilitySchema = z
  .object({ online: z.boolean(), location: fixPoint.strict().optional() })
  .strict();
export type AvailabilityInput = z.infer<typeof availabilitySchema>;

/** One position fix from the mechanic's foreground service (socket mechanic:location or HTTP). */
export const locationFixSchema = fixPoint
  .extend({
    accuracyM: z.number().min(0).max(100_000).optional(),
    heading: z.number().min(0).max(360).optional(),
    speedMps: z.number().min(0).max(200).optional(),
  })
  .strict();
export type LocationFixInput = z.infer<typeof locationFixSchema>;

export const deviceRegisterSchema = z
  .object({
    fcmToken: z.string().trim().min(20).max(4096),
    platform: z.enum(['android', 'ios']),
    appVersion: z.string().trim().max(40).optional(),
  })
  .strict();
export type DeviceRegisterInput = z.infer<typeof deviceRegisterSchema>;

// ── Mechanic job flow (P2.5) ─────────────────────────────────────────────────

export const jobStartSchema = z
  .object({ code: z.string().regex(/^\d{4}$/, 'Enter the 4-digit code') })
  .strict();
export type JobStartInput = z.infer<typeof jobStartSchema>;

export const mechanicJobUploadSchema = z.object({ contentType: uploadContentTypeSchema }).strict();
export type MechanicJobUploadInput = z.infer<typeof mechanicJobUploadSchema>;

export const diagnosisSchema = z
  .object({
    notes: z.string().trim().min(5, 'Describe what you found').max(1000),
    media: z
      .array(z.object({ fileKey: z.string().min(1).max(300) }).strict())
      .max(6)
      .default([]),
  })
  .strict();
export type DiagnosisInput = z.infer<typeof diagnosisSchema>;

// ── Revised quotes and escalation (P3.1) ─────────────────────────────────────

const linePaise = z.number().int().min(0).max(10_000_000); // up to ₹1,00,000 per line

export const quoteSendSchema = z
  .object({
    labour: linePaise,
    parts: z
      .array(
        z
          .object({
            description: z.string().trim().min(2).max(80),
            quantity: z.number().int().min(1).max(50),
            unitPrice: linePaise.refine((v) => v > 0, 'Add a price'),
          })
          .strict(),
      )
      .max(20)
      .default([]),
    /** Surcharges from the booking's price snapshot that apply, each within its range. */
    surcharges: z
      .array(z.object({ id: z.uuid(), amount: linePaise }).strict())
      .max(10)
      .default([]),
  })
  .strict();
export type QuoteSendInput = z.infer<typeof quoteSendSchema>;

/** The quote id the customer is looking at: refused if a newer quote replaced it. */
export const quoteApproveSchema = z.object({ quoteId: z.uuid().optional() }).strict().default({});
export type QuoteApproveInput = z.infer<typeof quoteApproveSchema>;

export const quoteRejectSchema = z
  .object({ reason: z.string().trim().min(2).max(200), quoteId: z.uuid().optional() })
  .strict();
export type QuoteRejectInput = z.infer<typeof quoteRejectSchema>;

export const escalateSchema = z
  .object({
    reason: z.string().trim().min(5).max(300),
    /** Where the vehicle should be towed (per-km is charged on the distance to it). */
    dropLocation: geoPointSchema,
    dropAddress: z.string().trim().min(3).max(200),
  })
  .strict();
export type EscalateInput = z.infer<typeof escalateSchema>;

// ── Mechanic subscription (P3.2) ─────────────────────────────────────────────

/** Buy or renew. The idempotency key makes a double tap (or a retry) one payment. */
export const subscriptionPurchaseSchema = z
  .object({
    planCode: z.string().trim().min(1).max(40).default('monthly'),
    idempotencyKey: z.string().trim().min(8).max(80),
  })
  .strict();
export type SubscriptionPurchaseInput = z.infer<typeof subscriptionPurchaseSchema>;

export const adminSubscriptionsQuerySchema = adminListQuerySchema.extend({
  status: z
    .enum(['pending_payment', 'paid_awaiting_kyc', 'active', 'expired', 'refunded'])
    .optional(),
  /** Only active ones ending within this many days. */
  expiringInDays: z.coerce.number().int().min(1).max(60).optional(),
});
export type AdminSubscriptionsQuery = z.infer<typeof adminSubscriptionsQuerySchema>;

export const subscriptionExtendSchema = z
  .object({
    days: z.number().int().min(1).max(90),
    reason: z.string().trim().min(3).max(200),
  })
  .strict();
export type SubscriptionExtendInput = z.infer<typeof subscriptionExtendSchema>;

export const subscriptionRefundSchema = z
  .object({ reason: z.string().trim().min(3).max(200) })
  .strict();
export type SubscriptionRefundInput = z.infer<typeof subscriptionRefundSchema>;
