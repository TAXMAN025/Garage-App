import type { DocStatus, DocType, Equipment, IsoDateTime, IssueQuestion, Skill } from './dto';
import type { AdminRole, KycStatus, Paise, VehicleType } from './enums';

/** Admin API shapes (/v1/admin/*). */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminMechanicRow {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  kycStatus: KycStatus;
  homeArea: string | null;
  status: 'active' | 'blocked' | 'deleted';
  isOnline: boolean;
  ratingAvg: number;
  jobsCompleted: number;
  skills: string[];
  vehicleTypes: VehicleType[];
  pendingDocuments: number;
  createdAt: IsoDateTime;
}

export interface AdminDocument {
  id: string;
  docType: DocType;
  docNumberMasked: string | null;
  status: DocStatus;
  rejectionReason: string | null;
  /** Signed link valid for 5 minutes. */
  url: string;
  uploadedAt: IsoDateTime;
}

export interface AdminMechanicDetail extends AdminMechanicRow {
  avatarUrl: string | null;
  equipment: string[];
  documents: AdminDocument[];
  bank: {
    accountHolder: string | null;
    accountLast4: string | null;
    ifsc: string | null;
    upiId: string | null;
  } | null;
  kycReviewedAt: IsoDateTime | null;
  kycReviewedBy: string | null;
}

export interface AdminCustomerRow {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  phoneVerified: boolean;
  status: 'active' | 'blocked' | 'deleted';
  vehicles: number;
  jobs: number;
  createdAt: IsoDateTime;
  lastLoginAt: IsoDateTime | null;
}

export interface AdminService {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number | null;
  needsEquipment: Equipment | null;
  requiredSkills: Skill[];
  issueQuestions: IssueQuestion[];
}

export interface AdminPrice {
  id: string;
  serviceId: string;
  serviceName: string;
  zoneId: string;
  vehicleType: VehicleType;
  visitFee: Paise;
  labourMin: Paise;
  labourMax: Paise;
  perKmFee: Paise;
  commissionPct: number;
}

export type SurchargeType = 'night' | 'highway' | 'peak' | 'holiday';

export interface AdminSurcharge {
  id: string;
  zoneId: string | null;
  type: SurchargeType;
  amount: Paise | null;
  percent: number | null;
  /** "HH:MM" (night window), may wrap past midnight. */
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface GeoJsonMultiPolygon {
  type: 'MultiPolygon';
  coordinates: [number, number][][][];
}

export interface AdminZone {
  id: string;
  city: string;
  name: string;
  boundary: GeoJsonMultiPolygon;
  matchRadiusM: number;
  maxRadiusM: number;
  isActive: boolean;
  areaKm2: number;
}

export interface AdminMe {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
}
