import { JobStatus } from '@garage/shared-types';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../src/app/App';
import { press } from './helpers/press';
import { navigationRef } from '../src/app/navigation/navigationRef';
import { mockAccounts } from '../src/features/auth/mockAccounts';
import { useAuthStore } from '../src/features/auth/store';
import { useAvailability } from '../src/features/mechanic/availability';
import { useQuoteDraft } from '../src/features/mechanic/active-job/quoteDraft';
import { useKycStore } from '../src/features/mechanic/onboarding-kyc/store';
import { resetMockMe } from '../src/features/shared/profile/api';
import {
  activeSubscription,
  mockPlan,
  useJobSimulator,
  useMockSettings,
  useMockSubscription,
} from '../src/mocks';

const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const go = (to: string, params?: object) =>
  act(async () => (navigationRef.navigate as (to: string, params?: object) => void)(to, params));

beforeEach(() => {
  useAuthStore.getState().signOut();
  useKycStore.getState().reset();
  useQuoteDraft.getState().reset();
  useAvailability.getState().setOnline(false);
  useJobSimulator.getState().setStatus(null);
  useMockSettings.getState().set({ failRequests: false, emptyLists: false, autoSimulate: false });
  resetMockMe();
  useMockSubscription.getState().set(null);
});

/** A mechanic who already paid before KYC. */
const paidAwaitingKyc = () =>
  useMockSubscription.getState().set({
    status: 'paid_awaiting_kyc',
    plan: mockPlan,
    startsAt: null,
    endsAt: null,
    daysLeft: 0,
    active: false,
    canPurchase: false,
    paymentMode: 'mock',
  });

describe('mechanic subscription', () => {
  it('a new mechanic buys the ₹799 plan first, then goes on to KYC', async () => {
    useAuthStore.getState().signIn({ ...mockAccounts.mechanicPending, kycStatus: 'pending' });
    await render(<App />);
    expect(await screen.findByTestId('screen-Subscription')).toBeTruthy();
    expect(await screen.findByText('₹799')).toBeTruthy();
    expect(
      screen.getByText('Your 30 days start when your profile is approved, not today.'),
    ).toBeTruthy();
    expect(screen.getByTestId('subscription-mock')).toBeTruthy();
    await press('subscription-pay');
    expect(await screen.findByTestId('screen-SubscriptionSuccess')).toBeTruthy();
    expect(screen.getByText('Payment successful')).toBeTruthy();
    expect(useMockSubscription.getState().sub?.status).toBe('paid_awaiting_kyc');
    await press('subscription-next');
    expect(await screen.findByTestId('screen-KycInfo')).toBeTruthy();
  });

  it('an already paid mechanic opens straight on KYC', async () => {
    paidAwaitingKyc();
    useAuthStore.getState().signIn({ ...mockAccounts.mechanicPending, kycStatus: 'pending' });
    await render(<App />);
    expect(await screen.findByTestId('screen-KycInfo')).toBeTruthy();
  });

  it('an approved mechanic whose plan ended renews from home before going online', async () => {
    useMockSubscription.getState().set({
      ...activeSubscription(0),
      status: 'expired',
      active: false,
      daysLeft: 0,
      canPurchase: true,
    });
    useAuthStore.getState().signIn(mockAccounts.mechanicApproved);
    await render(<App />);
    expect(await screen.findByTestId('plan-renew-duty')).toBeTruthy();
    expect(screen.queryByTestId('online-toggle')).toBeNull();
    await press('plan-renew-duty');
    expect(await screen.findByTestId('screen-Subscription')).toBeTruthy();
    expect(await screen.findByText('Your 30 days start today.')).toBeTruthy();
    await press('subscription-pay');
    expect(await screen.findByTestId('screen-SubscriptionSuccess')).toBeTruthy();
    await press('subscription-done');
    expect(await screen.findByTestId('online-toggle')).toBeTruthy();
    expect(await screen.findByText('30 days left')).toBeTruthy();
  });
});

describe('mechanic KYC', () => {
  it('walks all 6 steps, submits, and waits for review until approved', async () => {
    paidAwaitingKyc();
    useAuthStore.getState().signIn({ ...mockAccounts.mechanicPending, kycStatus: 'pending' });
    await render(<App />);

    expect(await screen.findByTestId('screen-KycInfo')).toBeTruthy();
    await type('kyc-area', 'Adajan');
    await press('screen-KycInfo-next');

    await press('skill-tyre_repair');
    await press('screen-KycSkills-next');
    await press('kyc-vt-2W');
    await press('screen-KycVehicleTypes-next');
    await press('screen-KycEquipment-next');

    // Documents: last 4 digits only, plus photos
    expect(screen.getByTestId('screen-KycDocuments-next').props.accessibilityState.disabled).toBe(
      true,
    );
    for (const doc of ['aadhaar', 'driving_licence'] as const) {
      await fireEvent.changeText(
        screen.getAllByLabelText('Last 4 digits')[doc === 'aadhaar' ? 0 : 1]!,
        doc === 'aadhaar' ? '4821' : '0937',
      );
      await press(`kyc-upload-${doc}`);
    }
    await press('kyc-upload-selfie');
    expect(useKycStore.getState().documents.aadhaar?.last4).toBe('4821');
    await press('screen-KycDocuments-next');

    await type('kyc-holder', 'Kiran Desai');
    await type('kyc-account', '50100012345678');
    await type('kyc-ifsc', 'HDFC0001234');
    await press('screen-KycBank-next');

    expect(await screen.findByTestId('screen-KycUnderReview')).toBeTruthy();
    expect(useKycStore.getState().bank.accountLast4).toBe('5678');

    await press('dev-menu-fab');
    await press('dev-approve-kyc');
    expect(await screen.findByTestId('screen-MechanicHome')).toBeTruthy();
  });

  it('asks an email-only mechanic to verify a phone before KYC', async () => {
    resetMockMe({ role: 'mechanic', phone: null, phoneVerifiedAt: null });
    paidAwaitingKyc();
    useAuthStore.getState().signIn({ ...mockAccounts.mechanicPending, kycStatus: 'pending' });
    await render(<App />);
    await type('kyc-area', 'Vesu');
    await press('screen-KycInfo-next');
    expect(await screen.findByTestId('screen-AddPhone')).toBeTruthy();
    await type('add-phone-input', '9876511111');
    await press('add-phone-send');
    await type('add-phone-otp', '123456');
    expect(await screen.findByTestId('screen-KycSkills')).toBeTruthy();
  });

  it('after a rejection, replaces only the rejected document and resubmits', async () => {
    useAuthStore.getState().signIn({ ...mockAccounts.mechanicPending, kycStatus: 'rejected' });
    await render(<App />);
    expect(await screen.findByText('Some documents need fixing')).toBeTruthy();
    expect(
      await screen.findByText('Photo is blurry. Please upload a clearer picture.'),
    ).toBeTruthy();
    await press('kyc-fix-documents');
    expect(await screen.findByTestId('screen-KycDocuments')).toBeTruthy();
    await fireEvent.changeText(screen.getAllByLabelText('Last 4 digits')[1]!, '7777');
    await press('kyc-upload-driving_licence');
    await act(async () => {}); // let the mock upload resolve
    await press('screen-KycDocuments-next');
    expect(await screen.findByTestId('screen-KycUnderReview')).toBeTruthy();
    const session = useAuthStore.getState().session;
    expect(session?.role === 'mechanic' && session.kycStatus).toBe('submitted');
  });
});

describe('mechanic job', () => {
  it('goes online, accepts an offer and takes the job to cash payment', async () => {
    useAuthStore.getState().signIn(mockAccounts.mechanicApproved);
    await render(<App />);

    // Going online is a slide; assistive tech (and this test) activates it directly.
    await act(async () => {
      fireEvent(await screen.findByTestId('online-toggle'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    });
    expect(useAvailability.getState().isOnline).toBe(true);
    expect(await screen.findByText('Looking for jobs near you…')).toBeTruthy();

    await go('Mechanic', { screen: 'IncomingOffer' });
    expect(await screen.findByTestId('offer-seconds')).toHaveTextContent('45');
    expect(await screen.findByTestId('offer-earning')).toHaveTextContent('₹312');
    await press('offer-accept');

    expect(await screen.findByTestId('screen-JobNavigate')).toBeTruthy();
    // The button stays disabled until the job has loaded; a tap before that is ignored.
    await waitFor(() => expect(screen.getByTestId('job-arrived')).toBeEnabled());
    await press('job-arrived');
    expect(await screen.findByTestId('screen-JobArrived')).toBeTruthy();

    // Wrong code, then the right one
    await type('start-code-input', '0000');
    expect(
      await screen.findByText('That code is wrong. Ask the customer to check their app.'),
    ).toBeTruthy();
    await type('start-code-input', '4721');

    expect(await screen.findByTestId('screen-JobDiagnosis')).toBeTruthy();
    await type('diagnosis-notes', 'Tube torn near the valve');
    await press('job-build-quote');

    await type('quote-labour', '150');
    await type('part-name', 'Tube 90/100-10');
    await type('part-qty', '1');
    await type('part-price', '200');
    await press('part-add');
    expect(await screen.findByTestId('quote-builder-total')).toHaveTextContent('₹549');
    await press('quote-send');

    expect(await screen.findByTestId('screen-JobAwaitingApproval')).toBeTruthy();
    expect(useJobSimulator.getState().status).toBe(JobStatus.QuotePending);
    await act(async () => useJobSimulator.getState().setStatus(JobStatus.InProgress));

    expect(await screen.findByTestId('screen-JobInProgress')).toBeTruthy();
    await press('job-complete');
    expect(await screen.findByTestId('screen-JobComplete')).toBeTruthy();
    await press('job-collect');
    await press('job-cash-received');
    expect(useJobSimulator.getState().status).toBe(JobStatus.Paid);
    await press('job-done');
    expect(await screen.findByTestId('screen-MechanicHome')).toBeTruthy();
  });

  it('shows day and week earnings', async () => {
    useAuthStore.getState().signIn(mockAccounts.mechanicApproved);
    await render(<App />);
    await go('Mechanic', { screen: 'MechanicTabs', params: { screen: 'MechanicEarnings' } });
    expect(await screen.findByTestId('earnings-net')).toHaveTextContent('₹8,007');
    await press('earnings-day');
    expect(await screen.findByTestId('earnings-net')).toHaveTextContent('₹1,564');
  });
});
