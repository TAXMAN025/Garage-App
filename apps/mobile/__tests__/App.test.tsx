import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../src/app/App';
import { directoryFor } from '../src/app/navigation/directory';
import { navigationRef } from '../src/app/navigation/navigationRef';
import { mockAccounts, type MockAccountKey } from '../src/features/auth/mockAccounts';
import { useAuthStore } from '../src/features/auth/store';

beforeEach(() => {
  useAuthStore.getState().signOut();
});

async function openDevMenuAndPress(testID: string) {
  await fireEvent.press(await screen.findByTestId('dev-menu-fab'));
  await fireEvent.press(await screen.findByTestId(testID));
}

describe('auth flow', () => {
  it('splash moves on to onboarding by itself', async () => {
    await render(<App />);
    expect(await screen.findByTestId('screen-Splash')).toBeTruthy();
    expect(await screen.findByTestId('screen-Onboarding', {}, { timeout: 3000 })).toBeTruthy();
  });

  it.each([
    ['role-customer', 'screen-CustomerHome'],
    ['role-mechanic', 'screen-KycUnderReview'],
  ])('signup via %s lands on %s', async (role, home) => {
    await render(<App />);
    await fireEvent.press(await screen.findByTestId('link-Splash-Onboarding'));
    await fireEvent.press(await screen.findByTestId('link-Onboarding-Login'));
    await fireEvent.press(await screen.findByTestId('link-Login-Otp'));
    await fireEvent.press(await screen.findByTestId('link-Otp-RolePicker'));
    await fireEvent.press(await screen.findByTestId(role));
    await fireEvent.press(await screen.findByTestId('profile-setup-finish'));
    expect(await screen.findByTestId(home)).toBeTruthy();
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

  it('log out returns to the auth stack', async () => {
    await render(<App />);
    await openDevMenuAndPress('dev-login-customer');
    await openDevMenuAndPress('dev-logout');
    expect(await screen.findByTestId('screen-Splash')).toBeTruthy();
  });

  it('home screens load mock data', async () => {
    await render(<App />);
    await openDevMenuAndPress('dev-login-customer');
    expect(await screen.findByTestId('data-ready')).toBeTruthy();
    expect(await screen.findByText('Imran Shaikh, 8 min away')).toBeTruthy();
  });
});

describe('every screen is reachable', () => {
  const roles: [MockAccountKey | null, Parameters<typeof directoryFor>[0]][] = [
    [null, 'auth'],
    ['customer', 'customer'],
    ['mechanicApproved', 'mechanic'],
    ['mechanicPending', 'mechanicOnboarding'],
  ];

  it.each(roles)('%s: every directory entry opens its screen', async (account, stack) => {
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
  });
});
