import { JobStatus } from '@garage/shared-types';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../src/app/App';
import { press } from './helpers/press';
import { directoryFor } from '../src/app/navigation/directory';
import { navigationRef } from '../src/app/navigation/navigationRef';
import { mockAccounts, type MockAccountKey } from '../src/features/auth/mockAccounts';
import { useAuthStore } from '../src/features/auth/store';
import { useBookingStore } from '../src/features/customer/booking/store';
import { useJobSimulator, useMockSettings, useMockSubscription } from '../src/mocks';

beforeEach(() => {
  useAuthStore.getState().signOut();
  useBookingStore.getState().reset();
  useJobSimulator.getState().setStatus(JobStatus.Accepted);
  useMockSettings.getState().set({ failRequests: false, emptyLists: false });
  useMockSubscription.getState().set(null);
});

async function openDevMenuAndPress(testID: string) {
  await press('dev-menu-fab');
  await press(testID);
}

describe('auth flow', () => {
  it('splash moves on to onboarding by itself', async () => {
    await render(<App />);
    expect(await screen.findByTestId('screen-Splash')).toBeTruthy();
    expect(await screen.findByTestId('screen-Onboarding', {}, { timeout: 3000 })).toBeTruthy();
  });

  it('rejects a bad phone number and a wrong OTP', async () => {
    await render(<App />);
    await press('onboarding-skip', 3000); // after the 1.2 s splash
    await press('role-customer');
    await fireEvent.changeText(await screen.findByTestId('login-phone'), '12345');
    await press('login-continue');
    expect(await screen.findByText('Enter a valid 10-digit mobile number')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('login-phone'), '9876543210');
    await press('login-continue');
    await fireEvent.changeText(await screen.findByTestId('otp-input'), '000000');
    expect(await screen.findByText('Wrong code. Try again.')).toBeTruthy();
  });

  it.each([
    ['role-customer', 'screen-CustomerHome'],
    ['role-mechanic', 'screen-Subscription'], // mechanics buy the plan before KYC
  ])('signup via %s lands on %s', async (role, home) => {
    await render(<App />);
    await press('onboarding-skip', 3000); // after the 1.2 s splash
    await press(role);
    await fireEvent.changeText(await screen.findByTestId('login-phone'), '9876543210');
    await press('login-continue');
    await fireEvent.changeText(await screen.findByTestId('otp-input'), '123456');
    await fireEvent.changeText(await screen.findByTestId('profile-name'), 'Asha Mehta');
    await press('profile-setup-finish');
    expect(await screen.findByTestId(home)).toBeTruthy();
    expect(useAuthStore.getState().session?.name).toBe('Asha Mehta');
  });
});

describe('dev menu', () => {
  it.each([
    ['customer', 'screen-CustomerHome'],
    ['mechanicApproved', 'screen-MechanicHome'],
    ['mechanicPending', 'screen-KycUnderReview'],
  ])('signs in as %s and lands on %s', async (account, home) => {
    await render(<App />);
    await openDevMenuAndPress(`dev-login-${account}`);
    expect(await screen.findByTestId(home)).toBeTruthy();
  });

  it('lets a mechanic leave sign-up from step 1 (back opens a choice, log out works)', async () => {
    useAuthStore.getState().signIn({
      userId: 'm-new',
      name: 'New Mechanic',
      role: 'mechanic',
      kycStatus: 'pending',
    });
    await render(<App />);
    expect(await screen.findByTestId('screen-Subscription')).toBeTruthy();
    await press('kyc-leave');
    expect(await screen.findByTestId('kyc-cancel-signup')).toBeTruthy();
    await press('kyc-logout-later');
    expect(await screen.findByTestId('screen-Splash')).toBeTruthy();
  });

  it('log out returns to the auth stack', async () => {
    await render(<App />);
    await openDevMenuAndPress('dev-login-customer');
    await openDevMenuAndPress('dev-logout');
    expect(await screen.findByTestId('screen-Splash')).toBeTruthy();
  });
});

describe('customer journey (mock data)', () => {
  it('books a tyre puncture and follows it to payment and rating', async () => {
    useJobSimulator.getState().setStatus(null);
    useAuthStore.getState().signIn(mockAccounts.customer);
    await render(<App />);

    // Home → service → booking steps
    await press('service-tyre_puncture');
    expect(await screen.findByTestId('screen-BookingVehicle')).toBeTruthy();
    await press('booking-vehicle-next');
    await press('answer-q-tyre-spare-No');
    await fireEvent.changeText(await screen.findByTestId('issue-text'), 'Flat near Adajan signal');
    await press('booking-issue-next');
    await press('booking-location-next');
    expect(await screen.findByTestId('estimate-total')).toBeTruthy();
    await press('booking-estimate-next');
    await press('booking-confirm');

    // Searching → a mechanic accepts
    expect(await screen.findByTestId('screen-Searching')).toBeTruthy();
    await act(async () => useJobSimulator.getState().setStatus(JobStatus.Accepted));
    expect(await screen.findByTestId('screen-MechanicAssigned')).toBeTruthy();
    expect(screen.getByTestId('start-code')).toBeTruthy();
    await press('assigned-track');
    expect(await screen.findByTestId('screen-Tracking')).toBeTruthy();

    // Revised quote → approve
    await act(async () => useJobSimulator.getState().setStatus(JobStatus.QuotePending));
    expect(await screen.findByTestId('screen-QuoteApproval')).toBeTruthy();
    // The total rolls up to the quoted amount; screen readers get it as one label.
    expect(await screen.findByLabelText('₹549', {}, { timeout: 3000 })).toBeTruthy();
    // Approve is a slide; assistive tech (and this test) activates it directly.
    await act(async () => {
      fireEvent(await screen.findByTestId('quote-approve'), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
    });
    expect(await screen.findByTestId('screen-Tracking')).toBeTruthy();
    expect(useJobSimulator.getState().status).toBe(JobStatus.InProgress);

    // Done → pay → rate
    await act(async () => useJobSimulator.getState().setStatus(JobStatus.Completed));
    expect(await screen.findByTestId('screen-PaymentMethod')).toBeTruthy();
    await press('pay-upi');
    await press('pay-now');
    expect(await screen.findByTestId('screen-PaymentSuccess')).toBeTruthy();
    expect(await screen.findByTestId('invoice-card')).toBeTruthy();
    await press('success-rate');
    await press('star-5');
    await press('rate-submit');
    expect(await screen.findByTestId('screen-CustomerHome')).toBeTruthy();
  });

  it('shows the error state with retry when requests fail', async () => {
    useMockSettings.getState().set({ failRequests: true });
    useAuthStore.getState().signIn(mockAccounts.customer);
    await render(<App />);
    // TanStack Query retries once (~1 s) before showing the error.
    expect(await screen.findByTestId('services-error', {}, { timeout: 4000 })).toBeTruthy();
    useMockSettings.getState().set({ failRequests: false });
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByTestId('service-tyre_puncture')).toBeTruthy();
  });

  it('shows empty states', async () => {
    useMockSettings.getState().set({ emptyLists: true });
    useAuthStore.getState().signIn(mockAccounts.customer);
    await render(<App />);
    await act(async () => {
      (navigationRef.navigate as (to: string, params?: object) => void)('Customer', {
        screen: 'Vehicles',
      });
    });
    expect(await screen.findByTestId('vehicles-empty')).toBeTruthy();
  });
});

describe('every screen is reachable', () => {
  const roles: [MockAccountKey | null, Parameters<typeof directoryFor>[0]][] = [
    [null, 'auth'],
    ['customer', 'customer'],
    ['mechanicApproved', 'mechanic'],
    ['mechanicPending', 'mechanicOnboarding'],
  ];

  it.each(roles)(
    '%s: every directory entry opens its screen',
    async (account, stack) => {
      if (account) useAuthStore.getState().signIn(mockAccounts[account]);
      await render(<App />);
      const entries = directoryFor(stack).flatMap((g) => g.entries);
      expect(entries.length).toBeGreaterThan(0);

      for (const entry of entries) {
        await act(async () => {
          (navigationRef.navigate as (to: string, params?: object) => void)(...entry.target);
        });
        expect(await screen.findByTestId(`screen-${entry.name}`)).toBeTruthy();
      }
      // Walks every screen of a stack; the animated tracking and quote screens need the headroom.
    },
    20000,
  );
});
