/**
 * API data shapes (camelCase) shared by mobile, admin and api.
 * Mirrors docs/ARCHITECTURE.md. Money is always integer paise (`Paise`);
 * timestamps are ISO-8601 strings; ids are UUID strings.
 */
import type { JobStatus, KycStatus, Paise, UserRole, VehicleType } from './enums';

export type IsoDateTime = string;

export interface GeoPoint {
  lat: number;
  lng: number;
}

// ── Identity ──────────────────────────────────────────────────────────────────

export interface UserSummary {
  id: string;
  role: UserRole;
  name: string | null;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
}

// ── Customers ─────────────────────────────────────────────────────────────────

export type FuelType = 'petrol' | 'diesel' | 'cng' | 'ev' | 'hybrid';

export interface Vehicle {
  id: string;
  type: VehicleType;
  brand: string;
  model: string;
  fuel: FuelType | null;
  year: number | null;
  plateNumber: string;
  isDefault: boolean;
}

export interface SavedAddress {
  id: string;
  label: string | null;
  addressLine: string;
  location: GeoPoint;
}

// ── Catalogue ─────────────────────────────────────────────────────────────────

export type ServiceCode =
  'tyre_puncture' | 'battery_jumpstart' | 'towing' | 'fuel_delivery' | 'general_breakdown';

export interface IssueQuestion {
  id: string;
  label: string;
  options: string[];
}

export interface Service {
  id: string;
  code: ServiceCode;
  name: string;
  description: string;
  /** Lowest visit fee + labour across vehicle types, for "from ₹299". */
  fromPrice: Paise;
  issueQuestions: IssueQuestion[];
  needsDropLocation: boolean;
}

export interface Estimate {
  /** Same as priceSnapshotId. */
  id: string;
  /**
   * Signed snapshot of exactly these numbers (valid for 30 minutes). Booking sends it back so the
   * job keeps the price the customer saw, even if prices change meanwhile.
   */
  priceSnapshotId: string;
  expiresAt: IsoDateTime;
  serviceId: string;
  zoneId: string;
  vehicleType: VehicleType;
  visitFee: Paise;
  labourMin: Paise;
  labourMax: Paise;
  /** Towing only: billable km (road estimate) and its charge. */
  distanceKm: number | null;
  perKmTotal: Paise;
  /** Flat surcharges have min = max; percent ones apply to each end of the range. */
  surcharges: {
    type: 'night' | 'highway' | 'peak' | 'holiday';
    label: string;
    min: Paise;
    max: Paise;
  }[];
  totalMin: Paise;
  totalMax: Paise;
}

// ── Mechanics ─────────────────────────────────────────────────────────────────

export interface MechanicSummary {
  id: string;
  name: string;
  avatarUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  jobsCompleted: number;
  vehicleNumber: string | null;
  /** Masked number for calls (call masking). */
  maskedPhone: string;
}

export type DocType = 'aadhaar' | 'pan' | 'driving_licence' | 'vehicle_rc' | 'selfie' | 'other';
export type DocStatus = 'pending' | 'approved' | 'rejected';

export interface MechanicDocument {
  id: string;
  docType: DocType;
  /** Only the last 4 digits are ever stored. */
  docNumberMasked: string | null;
  status: DocStatus;
  rejectionReason: string | null;
}

export interface Skill {
  id: string;
  code: string;
  name: string;
}

export interface Equipment {
  id: string;
  code: string;
  name: string;
}

export interface MechanicProfile extends MechanicSummary {
  kycStatus: KycStatus;
  /** Area of Surat the mechanic works from (KYC step 1). */
  homeArea: string | null;
  isOnline: boolean;
  skills: Skill[];
  vehicleTypes: VehicleType[];
  equipment: Equipment[];
  documents: MechanicDocument[];
  bank: { accountHolder: string; accountLast4: string; ifsc: string; upiId: string | null } | null;
  acceptanceRate: number;
  cashBalanceOwed: Paise;
}

// ── Jobs ──────────────────────────────────────────────────────────────────────

export type ActorType = 'customer' | 'mechanic' | 'admin' | 'system';
export type PaymentMethod = 'online' | 'cash' | 'wallet';

export interface JobStatusEvent {
  from: JobStatus | null;
  to: JobStatus;
  actor: ActorType;
  note: string | null;
  at: IsoDateTime;
}

export interface Job {
  id: string;
  /** Human code, e.g. GRG-24A7K. */
  code: string;
  status: JobStatus;
  service: Pick<Service, 'id' | 'code' | 'name'>;
  vehicle: Pick<Vehicle, 'id' | 'type' | 'brand' | 'model' | 'plateNumber'>;
  customer: { id: string; name: string; maskedPhone: string };
  mechanic: MechanicSummary | null;
  issueText: string | null;
  pickup: { address: string; location: GeoPoint };
  drop: { address: string; location: GeoPoint } | null;
  estimateMin: Paise;
  estimateMax: Paise;
  finalAmount: Paise | null;
  paymentMethod: PaymentMethod | null;
  /** 4-digit start code, only sent to the customer while the mechanic is on the way. */
  startOtp: string | null;
  etaMinutes: number | null;
  distanceM: number | null;
  /** Mechanic's last known position while they are on the way (customer view). */
  mechanicLocation?: { lat: number; lng: number; at: IsoDateTime } | null;
  /** Mechanic's findings after the start code. */
  diagnosisNotes?: string | null;
  /** From the booking's price snapshot: the quote's visit fee and the surcharges it may add. */
  priceBasis?: {
    visitFee: Paise;
    surcharges: { id: string; type: string; min: Paise; max: Paise }[];
  } | null;
  isSos: boolean;
  parentJobId: string | null;
  createdAt: IsoDateTime;
  events: JobStatusEvent[];
}

export interface JobOffer {
  id: string;
  job: Pick<Job, 'id' | 'code' | 'service' | 'vehicle' | 'pickup' | 'issueText'>;
  distanceM: number;
  estEarning: Paise;
  /** Short-lived signed links to the customer's issue photos. */
  photoUrls: string[];
  sentAt: IsoDateTime;
  expiresAt: IsoDateTime;
}

// ── Quotes and invoices ───────────────────────────────────────────────────────

export type QuoteStatus = 'sent' | 'approved' | 'rejected' | 'superseded' | 'disputed';
export type QuoteItemType = 'visit_fee' | 'labour' | 'part' | 'surcharge' | 'towing_km' | 'fuel';

export interface QuoteItem {
  id: string;
  itemType: QuoteItemType;
  description: string;
  quantity: number;
  unitPrice: Paise;
  amount: Paise;
}

export interface Quote {
  id: string;
  jobId: string;
  version: number;
  status: QuoteStatus;
  diagnosisNotes: string | null;
  items: QuoteItem[];
  subtotal: Paise;
  surchargeTotal: Paise;
  discountTotal: Paise;
  taxTotal: Paise;
  total: Paise;
}

export interface Invoice {
  id: string;
  jobId: string;
  invoiceNumber: string;
  taxableAmount: Paise;
  cgst: Paise;
  sgst: Paise;
  total: Paise;
  issuedAt: IsoDateTime;
}

// ── Money for mechanics ───────────────────────────────────────────────────────

export type LedgerEntryType =
  | 'job_earning'
  | 'commission'
  | 'cash_commission_due'
  | 'payout'
  | 'refund'
  | 'adjustment'
  | 'coupon_cost';

export interface LedgerEntry {
  id: string;
  jobId: string | null;
  jobCode: string | null;
  entryType: LedgerEntryType;
  /** Signed: + credit, - debit. */
  amount: Paise;
  createdAt: IsoDateTime;
}

export interface EarningsSummary {
  period: 'day' | 'week';
  gross: Paise;
  commission: Paise;
  net: Paise;
  jobs: number;
  cashOwed: Paise;
  byDay: { date: string; net: Paise; jobs: number }[];
}

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed';

export interface Payout {
  id: string;
  periodStart: string;
  periodEnd: string;
  gross: Paise;
  cashCommissionAdjusted: Paise;
  net: Paise;
  status: PayoutStatus;
  paidAt: IsoDateTime | null;
}

// ── Engagement ────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  jobId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  comment: string | null;
  reviewerName: string;
  createdAt: IsoDateTime;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  /** Deep-link target, e.g. { jobId }. */
  data: Record<string, string> | null;
  readAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

export interface Offer {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percent';
  /** Paise when flat, whole percent when percent. */
  value: number;
  maxDiscount: Paise | null;
  minOrder: Paise | null;
  validUntil: IsoDateTime;
}

export interface SupportTicket {
  id: string;
  jobId: string | null;
  category: 'complaint' | 'refund' | 'quote_dispute' | 'payment' | 'safety' | 'other';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  subject: string;
  createdAt: IsoDateTime;
}

// ── Mechanic availability (P2.4) ──────────────────────────────────────────────

export interface MechanicAvailability {
  online: boolean;
  /** When the server last stored this mechanic's position (Postgres copy). */
  locationUpdatedAt: IsoDateTime | null;
}

/** Ack for socket mechanic:location. */
export type LocationAck =
  { ok: true } | { ok: false; error: 'not_online' | 'invalid' | 'forbidden' };

// ── Mechanic subscription (P3.2) ──────────────────────────────────────────────

/**
 * `none` = never bought (or the last one was refunded); `paid_awaiting_kyc` = paid before KYC,
 * the 30 days start at approval.
 */
export type SubscriptionStatus =
  'none' | 'pending_payment' | 'paid_awaiting_kyc' | 'active' | 'expired' | 'refunded';

export interface SubscriptionPlan {
  code: string;
  name: string;
  /** Paise. */
  price: Paise;
  periodDays: number;
}

export interface MechanicSubscription {
  status: SubscriptionStatus;
  plan: SubscriptionPlan;
  /** Current paid period, or the latest one when expired; null before KYC approval. */
  startsAt: IsoDateTime | null;
  /** End of the last paid period (renewals stack on it). */
  endsAt: IsoDateTime | null;
  /** Whole days left until endsAt (0 when ended or not started). */
  daysLeft: number;
  /** True while the subscription lets the mechanic go online (KYC is checked separately). */
  active: boolean;
  /** May buy now: nothing paid yet, expired, or renewing an active one. */
  canPurchase: boolean;
  /** 'mock' = no real payment (development); 'razorpay' = real checkout. */
  paymentMode: 'mock' | 'razorpay';
}

export interface SubscriptionPurchaseResult {
  subscription: MechanicSubscription;
  payment: {
    id: string;
    status: 'created' | 'captured' | 'failed' | 'refunded';
    /** Paise. */
    amount: Paise;
    gateway: 'mock' | 'razorpay';
  };
}
