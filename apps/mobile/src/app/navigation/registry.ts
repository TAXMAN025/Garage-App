import type { StubSpec } from './StubScreen';
import type {
  AuthStackParamList,
  CustomerStackParamList,
  CustomerTabParamList,
  MechanicOnboardingParamList,
  MechanicStackParamList,
  MechanicTabParamList,
} from './types';

/**
 * Every screen in the app, per navigator. Navigators, the dev "All screens" list and
 * the reachability test all read from here. `stub` screens are UI.1 placeholders;
 * UI.2 (customer) and UI.3 (mechanic) replace them with real screens.
 */
type Registry<P> = { [K in keyof P]: StubSpec & { modal?: 'modal' | 'fullScreenModal' } };

const job = (status: string) => ({ jobId: `job-${status}` });

// ── Auth (shared) ────────────────────────────────────────────────────────────

export const authScreens: Registry<AuthStackParamList> = {
  Splash: {
    title: 'Garage',
    description: 'Logo and app load. Moves on to onboarding by itself.',
    safeTop: true,
    links: [{ label: 'Continue', to: 'Onboarding', variant: 'primary' }],
  },
  Onboarding: {
    title: 'Welcome',
    description: '3 slides: book help fast, see the price first, track your mechanic.',
    safeTop: true,
    links: [{ label: 'Get started', to: 'RolePicker', variant: 'primary' }],
  },
  Login: {
    title: 'Log in',
    description: 'Phone number or email; we send a one-time code.',
    links: [
      {
        label: 'Continue with phone',
        to: 'Otp',
        params: { channel: 'phone', value: '+919876543210' },
        variant: 'primary',
      },
      {
        label: 'Use email instead',
        to: 'Otp',
        params: { channel: 'email', value: 'riya@example.com' },
      },
    ],
  },
  Otp: {
    title: 'Enter code',
    description: '6-digit code, auto-read from SMS. Dev code 123456.',
    links: [{ label: 'Verify (new user)', to: 'ProfileSetup', variant: 'primary' }],
  },
  RolePicker: {
    title: 'How will you use Garage?',
    description: '"I need help" or "I\'m a mechanic". Picks the account to log into (users.role).',
    links: [{ label: 'Continue', to: 'Login', variant: 'primary' }],
  },
  ProfileSetup: {
    title: 'Your details',
    description: 'Name for a new account. Email signups add a phone before their first booking.',
  },
};

// ── Customer ─────────────────────────────────────────────────────────────────

export const customerTabs: Registry<CustomerTabParamList> = {
  CustomerHome: {
    title: 'Home',
    description: 'Service grid, active job banner and SOS.',
    data: 'activeJob',
    links: [
      { label: 'Book a service', to: 'BookingService', variant: 'primary' },
      { label: 'Track active job', to: 'Tracking', params: job('accepted') },
      { label: 'Notifications', to: 'Notifications' },
    ],
  },
  CustomerBookings: {
    title: 'Bookings',
    description: 'Past and current jobs.',
    data: 'customerHistory',
    links: [{ label: 'Open a paid job', to: 'JobDetail', params: job('paid') }],
  },
  CustomerOffers: { title: 'Offers', description: 'Coupons and referral code.', data: 'offers' },
  CustomerProfile: { title: 'Profile', description: 'Account, vehicles, addresses, settings.' },
};

export const customerScreens: Registry<Omit<CustomerStackParamList, 'CustomerTabs'>> = {
  BookingService: {
    title: 'Choose a service',
    description: 'Step 1 of 6: service grid.',
    data: 'services',
    links: [
      {
        label: 'Tyre puncture',
        to: 'BookingVehicle',
        params: { serviceId: 'svc-tyre' },
        variant: 'primary',
      },
    ],
  },
  BookingVehicle: {
    title: 'Which vehicle?',
    description: 'Step 2 of 6: pick a saved vehicle or add one.',
    data: 'vehicles',
    links: [
      {
        label: 'Honda Activa 6G',
        to: 'BookingIssue',
        params: { vehicleId: 'veh-activa' },
        variant: 'primary',
      },
      { label: 'Add a vehicle', to: 'AddVehicle' },
    ],
  },
  BookingIssue: {
    title: 'What happened?',
    description: 'Step 3 of 6: issue text, quick answers, photos and a voice note.',
    links: [{ label: 'Next', to: 'BookingLocation', variant: 'primary' }],
  },
  BookingLocation: {
    title: 'Where are you?',
    description: 'Step 4 of 6: current location or a saved address, map pin.',
    data: 'addresses',
    links: [{ label: 'Use this location', to: 'BookingEstimate', variant: 'primary' }],
  },
  BookingEstimate: {
    title: 'Estimate',
    description: 'Step 5 of 6: visit fee + labour range, surcharges, what is not included.',
    data: 'estimate',
    links: [{ label: 'Continue', to: 'BookingConfirm', variant: 'primary' }],
  },
  BookingConfirm: {
    title: 'Confirm booking',
    description: 'Step 6 of 6: summary, payment preference, coupon, confirm.',
    links: [
      {
        label: 'Confirm and find a mechanic',
        to: 'Searching',
        params: job('searching'),
        variant: 'primary',
      },
    ],
  },
  Searching: {
    title: 'Finding a mechanic',
    description: 'Pulsing ring while offers go out. Cancel allowed.',
    data: 'job',
    links: [
      {
        label: 'Mechanic found',
        to: 'MechanicAssigned',
        params: job('accepted'),
        variant: 'primary',
      },
    ],
  },
  MechanicAssigned: {
    title: 'Mechanic assigned',
    description: 'Mechanic card, ETA, start code to share on arrival.',
    data: 'job',
    links: [{ label: 'Track on map', to: 'Tracking', variant: 'primary' }],
  },
  Tracking: {
    title: 'Live tracking',
    description: 'Map with mechanic marker and route, call/chat, SOS button.',
    data: 'job',
    links: [
      {
        label: 'Revised quote arrived',
        to: 'QuoteApproval',
        params: job('quote_pending'),
        variant: 'primary',
      },
    ],
  },
  QuoteApproval: {
    title: 'Revised quote',
    description: 'Bottom sheet: line items, total, approve or reject.',
    data: 'quote',
    modal: 'modal',
    links: [
      { label: 'Approve', to: 'PaymentMethod', params: job('completed'), variant: 'primary' },
    ],
  },
  PaymentMethod: {
    title: 'Pay',
    description: 'UPI, card, net banking, wallet or cash.',
    data: 'job',
    links: [{ label: 'Pay now', to: 'PaymentSuccess', params: job('paid'), variant: 'primary' }],
  },
  PaymentSuccess: {
    title: 'Payment successful',
    description: 'Receipt and invoice download.',
    data: 'invoice',
    links: [{ label: 'Rate your mechanic', to: 'RateMechanic', variant: 'primary' }],
  },
  RateMechanic: {
    title: 'Rate Imran',
    description: 'Stars, quick tags and a comment.',
    modal: 'modal',
    links: [{ label: 'Submit', to: 'CustomerTabs', variant: 'primary' }],
  },
  JobDetail: {
    title: 'Job detail',
    description: 'Timeline, mechanic, quote, invoice, help with this job.',
    data: 'job',
    links: [{ label: 'Get help with this job', to: 'Help' }],
  },
  Vehicles: {
    title: 'My vehicles',
    description: 'List, set default, delete.',
    data: 'vehicles',
    links: [{ label: 'Add vehicle', to: 'AddVehicle', variant: 'primary' }],
  },
  AddVehicle: { title: 'Add vehicle', description: 'Type, brand, model, fuel, plate.' },
  Addresses: {
    title: 'Saved addresses',
    description: 'Home, work and others.',
    data: 'addresses',
    links: [{ label: 'Add address', to: 'AddAddress', variant: 'primary' }],
  },
  AddAddress: { title: 'Add address', description: 'Drop a pin on the map and label it.' },
  Notifications: {
    title: 'Notifications',
    description: 'Job updates and offers.',
    data: 'customerNotifications',
  },
  EditProfile: { title: 'Edit profile', description: 'Name, phone, email, photo.' },
  AddPhone: {
    title: 'Mobile number',
    description: 'Add or change the verified phone with an OTP.',
  },
  Settings: { title: 'Settings', description: 'Language, notifications, privacy, log out.' },
  Help: { title: 'Help & support', description: 'FAQs, raise a ticket, call support.' },
};

// ── Mechanic onboarding (KYC not approved) ───────────────────────────────────

export const mechanicOnboardingScreens: Registry<MechanicOnboardingParamList> = {
  Subscription: {
    title: 'Your plan',
    description: 'Buy Garage Pro, ₹799/month, before KYC. 30 days start at approval.',
    links: [{ label: 'Pay ₹799', to: 'SubscriptionSuccess', variant: 'primary' }],
  },
  SubscriptionSuccess: {
    title: 'Payment successful',
    description: 'Paid; next is KYC.',
    links: [{ label: 'Continue to KYC', to: 'KycInfo', variant: 'primary' }],
  },
  KycInfo: {
    title: 'Your details',
    description: 'KYC 1 of 6: name, photo, home area.',
    links: [{ label: 'Next', to: 'KycSkills', variant: 'primary' }],
  },
  KycSkills: {
    title: 'Skills',
    description: 'KYC 2 of 6: what you can fix.',
    data: 'catalogueOptions',
    links: [{ label: 'Next', to: 'KycVehicleTypes', variant: 'primary' }],
  },
  KycVehicleTypes: {
    title: 'Vehicle types',
    description: 'KYC 3 of 6: 2W, 4W, commercial.',
    links: [{ label: 'Next', to: 'KycEquipment', variant: 'primary' }],
  },
  KycEquipment: {
    title: 'Equipment',
    description: 'KYC 4 of 6: jumpstarter, compressor, tow truck…',
    data: 'catalogueOptions',
    links: [{ label: 'Next', to: 'KycDocuments', variant: 'primary' }],
  },
  KycDocuments: {
    title: 'Documents',
    description: 'KYC 5 of 6: Aadhaar, licence, RC, selfie. Only last 4 digits stored.',
    data: 'mechanicProfile',
    links: [{ label: 'Next', to: 'KycBank', variant: 'primary' }],
  },
  KycBank: {
    title: 'Bank details',
    description: 'KYC 6 of 6: account or UPI for payouts.',
    links: [{ label: 'Submit for review', to: 'KycUnderReview', variant: 'primary' }],
  },
  KycUnderReview: {
    title: 'Your KYC is under review',
    description: 'You get jobs once an admin approves your documents.',
    data: 'mechanicProfile',
    links: [{ label: 'Fix a document', to: 'KycDocuments' }],
  },
  AddPhone: { title: 'Mobile number', description: 'Verify a phone before KYC (email signups).' },
};

// ── Mechanic (approved) ──────────────────────────────────────────────────────

export const mechanicTabs: Registry<MechanicTabParamList> = {
  MechanicHome: {
    title: 'Home',
    description: 'Online toggle and today’s earnings.',
    data: 'earningsDay',
    links: [
      { label: 'Simulate incoming offer', to: 'IncomingOffer', variant: 'primary' },
      { label: 'Resume active job', to: 'JobNavigate', params: job('accepted') },
      { label: 'Notifications', to: 'Notifications' },
    ],
  },
  MechanicJobs: {
    title: 'Jobs',
    description: 'Job history.',
    data: 'mechanicHistory',
    links: [{ label: 'Open a paid job', to: 'MechanicJobDetail', params: job('paid') }],
  },
  MechanicEarnings: {
    title: 'Earnings',
    description: 'Day/week, commission, cash owed, payouts.',
    data: 'earningsWeek',
    links: [{ label: 'Payouts', to: 'Payouts' }],
  },
  MechanicProfile: { title: 'Profile', description: 'Ratings, documents, bank, settings.' },
};

export const mechanicScreens: Registry<Omit<MechanicStackParamList, 'MechanicTabs'>> = {
  Subscription: {
    title: 'Your plan',
    description: 'Renew Garage Pro (last 7 days) or buy again after it ended.',
  },
  SubscriptionSuccess: {
    title: 'Payment successful',
    description: 'Renewed; shows the new end date.',
  },
  GoOnline: {
    title: 'Before you go online',
    description: 'Location, notifications and full-screen offers, each explained.',
  },
  IncomingOffer: {
    title: 'New job request',
    description: 'Full screen, 45 s countdown ring, earnings, accept / reject.',
    data: 'incomingOffer',
    modal: 'fullScreenModal',
    safeTop: true,
    links: [
      { label: 'Accept', to: 'JobNavigate', params: job('accepted'), variant: 'primary' },
      { label: 'Reject', to: 'MechanicTabs' },
    ],
  },
  JobNavigate: {
    title: 'Head to customer',
    description: 'Map route, call customer, open in Google Maps.',
    data: 'job',
    links: [
      { label: "I've arrived", to: 'JobArrived', params: job('arrived'), variant: 'primary' },
    ],
  },
  JobArrived: {
    title: 'Enter start code',
    description: 'Ask the customer for their 4-digit code.',
    data: 'job',
    links: [
      { label: 'Start job', to: 'JobDiagnosis', params: job('in_diagnosis'), variant: 'primary' },
    ],
  },
  JobDiagnosis: {
    title: 'Diagnosis',
    description: 'Notes and photos of the problem.',
    data: 'job',
    links: [{ label: 'Build quote', to: 'JobBuildQuote', variant: 'primary' }],
  },
  JobBuildQuote: {
    title: 'Build quote',
    description: 'Labour and parts; customer approves before work.',
    data: 'quote',
    links: [
      {
        label: 'Send to customer',
        to: 'JobAwaitingApproval',
        params: job('quote_pending'),
        variant: 'primary',
      },
    ],
  },
  JobAwaitingApproval: {
    title: 'Waiting for approval',
    description: 'Customer is reviewing the quote.',
    data: 'job',
    links: [
      {
        label: 'Customer approved',
        to: 'JobInProgress',
        params: job('in_progress'),
        variant: 'primary',
      },
    ],
  },
  JobInProgress: {
    title: 'Work in progress',
    description: 'Approved quote, add completion photos.',
    data: 'job',
    links: [
      { label: 'Mark complete', to: 'JobComplete', params: job('completed'), variant: 'primary' },
    ],
  },
  JobComplete: {
    title: 'Job complete',
    description: 'Summary and final amount.',
    data: 'job',
    links: [{ label: 'Collect payment', to: 'JobCollectPayment', variant: 'primary' }],
  },
  JobCollectPayment: {
    title: 'Collect payment',
    description: 'Cash confirmation or wait for online payment.',
    data: 'job',
    links: [{ label: 'Done', to: 'MechanicTabs', variant: 'primary' }],
  },
  MechanicJobDetail: {
    title: 'Job detail',
    description: 'Timeline, earning, customer rating.',
    data: 'job',
  },
  Payouts: { title: 'Payouts', description: 'Weekly payouts and ledger.', data: 'payouts' },
  Ratings: { title: 'Ratings', description: 'Average rating and reviews.', data: 'reviews' },
  DocumentStatus: {
    title: 'Documents',
    description: 'Status of each KYC document.',
    data: 'mechanicProfile',
  },
  Notifications: {
    title: 'Notifications',
    description: 'Payouts, approvals and job updates.',
    data: 'mechanicNotifications',
  },
  EditProfile: { title: 'Edit profile', description: 'Name, photo, skills, vehicle types.' },
  Settings: { title: 'Settings', description: 'Notifications, theme, language, log out.' },
  Help: { title: 'Help & support', description: 'FAQs, raise a ticket, call support.' },
};
