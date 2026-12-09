/**
 * Admin-only row shapes for the mock panel. When the admin API lands (P2+), the shared ones
 * move to @garage/shared-types next to the app DTOs.
 */
import type {
  AdminRole,
  GeoPoint,
  JobStatus,
  KycStatus,
  Paise,
  VehicleType,
} from '@garage/shared-types';

export interface OpsJob {
  id: string;
  code: string;
  status: JobStatus;
  service: string;
  vehicleType: VehicleType;
  customer: string;
  mechanic: string | null;
  zone: string;
  pickup: string;
  location: GeoPoint;
  estimate: Paise;
  final: Paise | null;
  createdAt: string;
  ageMinutes: number;
  isSos: boolean;
  events: {
    at: string;
    to: JobStatus;
    actor: 'customer' | 'mechanic' | 'admin' | 'system';
    note?: string;
  }[];
}

export interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  jobs: number;
  spent: Paise;
  rating: number;
  status: 'active' | 'blocked';
  joinedAt: string;
  vehicles: number;
}

export interface MechanicRow {
  id: string;
  name: string;
  phone: string;
  zone: string;
  kycStatus: KycStatus;
  isOnline: boolean;
  location: GeoPoint | null;
  rating: number;
  jobs: number;
  acceptance: number;
  cashOwed: Paise;
  skills: string[];
  vehicleTypes: VehicleType[];
  joinedAt: string;
  documents: {
    type: string;
    last4: string | null;
    status: 'pending' | 'approved' | 'rejected';
    reason?: string;
  }[];
}

export interface PriceRow {
  id: string;
  service: string;
  zone: string;
  vehicleType: VehicleType;
  visitFee: Paise;
  labourMin: Paise;
  labourMax: Paise;
  perKm: Paise;
  commissionPct: number;
}

export interface ZoneRow {
  id: string;
  name: string;
  city: string;
  active: boolean;
  matchRadiusM: number;
  maxRadiusM: number;
  polygon: GeoPoint[];
  onlineMechanics: number;
}

export interface PaymentRow {
  id: string;
  jobCode: string;
  customer: string;
  method: 'upi' | 'card' | 'netbanking' | 'wallet' | 'cash';
  amount: Paise;
  status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'cash_confirmed';
  gatewayId: string | null;
  at: string;
}

export interface PayoutRow {
  id: string;
  mechanic: string;
  period: string;
  gross: Paise;
  cashAdjusted: Paise;
  net: Paise;
  status: 'pending' | 'processing' | 'paid' | 'failed';
}

export interface RefundRow {
  id: string;
  paymentId: string;
  jobCode: string;
  customer: string;
  amount: Paise;
  reason: string;
  status: 'requested' | 'processing' | 'refunded' | 'rejected';
  at: string;
}

export interface TicketRow {
  id: string;
  subject: string;
  category: 'complaint' | 'refund' | 'quote_dispute' | 'payment' | 'safety' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  raisedBy: string;
  role: 'customer' | 'mechanic';
  jobCode: string | null;
  assignedTo: string | null;
  at: string;
}

export interface ReviewRow {
  id: string;
  jobCode: string;
  from: string;
  to: string;
  rating: number;
  comment: string | null;
  tags: string[];
  flagged: boolean;
  at: string;
}

export interface OfferRow {
  id: string;
  code: string;
  title: string;
  type: 'flat' | 'percent';
  value: number;
  maxDiscount: Paise | null;
  uses: number;
  limit: number | null;
  active: boolean;
  validUntil: string;
}

export interface CampaignRow {
  id: string;
  title: string;
  channel: 'push' | 'sms' | 'whatsapp';
  audience: string;
  status: 'draft' | 'scheduled' | 'sent';
  sent: number;
  opened: number;
  at: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastLogin: string | null;
}
