import { type MechanicProfile, type MechanicSummary, rupees } from '@garage/shared-types';
import { equipment, skills } from './catalogue';

export const mechanics: MechanicSummary[] = [
  {
    id: 'mock-mechanic-1',
    name: 'Imran Shaikh',
    avatarUrl: null,
    ratingAvg: 4.8,
    ratingCount: 212,
    jobsCompleted: 340,
    vehicleNumber: 'GJ05MK4411',
    maskedPhone: '+91 80470 12345',
  },
  {
    id: 'mock-mechanic-3',
    name: 'Bhavesh Rathod',
    avatarUrl: null,
    ratingAvg: 4.6,
    ratingCount: 98,
    jobsCompleted: 141,
    vehicleNumber: 'GJ05TW7788',
    maskedPhone: '+91 80470 67890',
  },
];

const [imran] = mechanics as [MechanicSummary, ...MechanicSummary[]];

/** The signed-in mechanic (approved). */
export const mechanicProfile: MechanicProfile = {
  homeArea: 'Adajan',
  ...imran,
  kycStatus: 'approved',
  isOnline: false,
  skills: skills.filter((s) => ['tyre_repair', 'battery', 'engine_diag'].includes(s.code)),
  vehicleTypes: ['2W', '4W'],
  equipment: equipment.filter((e) => ['jumpstarter', 'air_compressor'].includes(e.code)),
  documents: [
    {
      id: 'doc-1',
      docType: 'aadhaar',
      docNumberMasked: '4821',
      status: 'approved',
      rejectionReason: null,
    },
    {
      id: 'doc-2',
      docType: 'driving_licence',
      docNumberMasked: '0937',
      status: 'approved',
      rejectionReason: null,
    },
    {
      id: 'doc-3',
      docType: 'selfie',
      docNumberMasked: null,
      status: 'approved',
      rejectionReason: null,
    },
  ],
  bank: {
    accountHolder: 'Imran Shaikh',
    accountLast4: '6621',
    ifsc: 'HDFC0001234',
    upiId: 'imran@okhdfc',
  },
  acceptanceRate: 0.92,
  cashBalanceOwed: rupees(186),
};

/** A new mechanic whose KYC is under review. */
export const pendingMechanicProfile: MechanicProfile = {
  ...mechanicProfile,
  id: 'mock-mechanic-2',
  name: 'Kiran Desai',
  ratingAvg: 0,
  ratingCount: 0,
  jobsCompleted: 0,
  kycStatus: 'submitted',
  documents: [
    {
      id: 'doc-4',
      docType: 'aadhaar',
      docNumberMasked: '1290',
      status: 'pending',
      rejectionReason: null,
    },
    {
      id: 'doc-5',
      docType: 'driving_licence',
      docNumberMasked: '5512',
      status: 'rejected',
      rejectionReason: 'Photo is blurry. Please upload a clearer picture.',
    },
    {
      id: 'doc-6',
      docType: 'selfie',
      docNumberMasked: null,
      status: 'pending',
      rejectionReason: null,
    },
  ],
  acceptanceRate: 0,
  cashBalanceOwed: 0,
};
