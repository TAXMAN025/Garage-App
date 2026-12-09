/**
 * Shared enums and types. Values mirror the Postgres enums in docs/ARCHITECTURE.md.
 * Define them here once; never redefine per app.
 */

export const UserRole = {
  Customer: 'customer',
  Mechanic: 'mechanic',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AdminRole = {
  SuperAdmin: 'super_admin',
  Ops: 'ops',
  Support: 'support',
  Finance: 'finance',
} as const;
export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];

export const VehicleType = {
  TwoWheeler: '2W',
  FourWheeler: '4W',
  Commercial: 'commercial',
} as const;
export type VehicleType = (typeof VehicleType)[keyof typeof VehicleType];

export const JobStatus = {
  Searching: 'searching',
  NoMechanic: 'no_mechanic',
  Accepted: 'accepted',
  Arrived: 'arrived',
  InDiagnosis: 'in_diagnosis',
  QuotePending: 'quote_pending',
  InProgress: 'in_progress',
  Completed: 'completed',
  Paid: 'paid',
  Cancelled: 'cancelled',
  Escalated: 'escalated',
} as const;
export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

export const KycStatus = {
  Pending: 'pending',
  Submitted: 'submitted',
  Approved: 'approved',
  Rejected: 'rejected',
  Suspended: 'suspended',
} as const;
export type KycStatus = (typeof KycStatus)[keyof typeof KycStatus];

export const OtpChannel = {
  Phone: 'phone',
  Email: 'email',
} as const;
export type OtpChannel = (typeof OtpChannel)[keyof typeof OtpChannel];

/** Money is always integer paise. Format only at display time (en-IN, ₹). */
export type Paise = number;

const jobStatusLabels: Record<JobStatus, string> = {
  searching: 'Booked, finding a mechanic',
  no_mechanic: 'No mechanic available',
  accepted: 'Mechanic assigned',
  arrived: 'Mechanic arrived',
  in_diagnosis: 'Job started, diagnosing',
  quote_pending: 'Revised quote sent',
  in_progress: 'Quote approved, work started',
  completed: 'Work completed',
  paid: 'Paid',
  cancelled: 'Cancelled',
  escalated: 'Escalated to towing',
};

/** Human label for a status change, for timelines. */
export const jobStatusLabel = (status: JobStatus): string => jobStatusLabels[status];
