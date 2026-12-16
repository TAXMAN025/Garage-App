import type { JobStatus, OtpChannel } from '@garage/shared-types';
import type { NavigatorScreenParams } from '@react-navigation/native';

type JobParams = { jobId: string };

export type AuthStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Login: undefined;
  Otp: { channel: OtpChannel; value: string };
  RolePicker: undefined;
  ProfileSetup: undefined;
};

export type CustomerTabParamList = {
  CustomerHome: undefined;
  CustomerBookings: undefined;
  CustomerOffers: undefined;
  CustomerProfile: undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList>;
  // booking steps
  BookingService: undefined;
  BookingVehicle: { serviceId: string };
  BookingIssue: { serviceId: string; vehicleId: string };
  BookingLocation: { serviceId: string; vehicleId: string };
  BookingEstimate: { serviceId: string; vehicleId: string };
  BookingConfirm: { serviceId: string; vehicleId: string };
  // live job
  Searching: JobParams;
  MechanicAssigned: JobParams;
  Tracking: JobParams;
  QuoteApproval: JobParams;
  PaymentMethod: JobParams;
  PaymentSuccess: JobParams;
  RateMechanic: JobParams;
  JobDetail: JobParams;
  // account
  Vehicles: undefined;
  AddVehicle: { vehicleId?: string } | undefined;
  Addresses: undefined;
  AddAddress: { addressId?: string } | undefined;
  Notifications: undefined;
  EditProfile: undefined;
  /** Add or change the verified phone; `reason: 'booking'` returns to booking afterwards. */
  AddPhone: { reason?: 'booking' | 'kyc' } | undefined;
  Settings: undefined;
  Help: undefined;
};

export type MechanicOnboardingParamList = {
  /** Buy the ₹799 plan before KYC. */
  Subscription: undefined;
  SubscriptionSuccess: undefined;
  KycInfo: undefined;
  KycSkills: undefined;
  KycVehicleTypes: undefined;
  KycEquipment: undefined;
  KycDocuments: undefined;
  KycBank: undefined;
  KycUnderReview: undefined;
  /** Verify a phone before KYC (email signups). */
  AddPhone: { reason?: 'booking' | 'kyc' } | undefined;
};

export type MechanicTabParamList = {
  MechanicHome: undefined;
  MechanicJobs: undefined;
  MechanicEarnings: undefined;
  MechanicProfile: undefined;
};

export type MechanicStackParamList = {
  MechanicTabs: NavigatorScreenParams<MechanicTabParamList>;
  IncomingOffer: undefined;
  /** Permission explainer before the first time online. */
  GoOnline: undefined;
  // active job
  JobNavigate: JobParams;
  JobArrived: JobParams;
  JobDiagnosis: JobParams;
  JobBuildQuote: JobParams;
  JobAwaitingApproval: JobParams;
  JobInProgress: JobParams;
  JobComplete: JobParams;
  JobCollectPayment: JobParams;
  MechanicJobDetail: JobParams;
  // account
  /** Renew the ₹799 plan (or buy it after it ended). */
  Subscription: undefined;
  SubscriptionSuccess: undefined;
  Payouts: undefined;
  Ratings: undefined;
  DocumentStatus: undefined;
  Notifications: undefined;
  EditProfile: undefined;
  Settings: undefined;
  Help: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Customer: NavigatorScreenParams<CustomerStackParamList>;
  Mechanic: NavigatorScreenParams<MechanicStackParamList>;
  MechanicOnboarding: NavigatorScreenParams<MechanicOnboardingParamList>;
  /** Dev-only component gallery. */
  UiKit: undefined;
  /** Dev-only list of every screen for the current role. */
  ScreenDirectory: undefined;
};

/** Mock job ids by status, used as params when stubs link into job screens. */
export const mockJobId = (status: JobStatus) => `job-${status}`;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- React Navigation's typing hook
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- must be an interface merge
    interface RootParamList extends RootStackParamList {}
  }
}
