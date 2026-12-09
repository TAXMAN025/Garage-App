import { fireEvent, render, screen } from '@testing-library/react-native';
import App from '../src/app/App';
import { useAuthStore } from '../src/features/auth/store';

beforeEach(() => {
  useAuthStore.getState().signOut();
});

describe('role-based navigation', () => {
  it('starts on the auth stack', async () => {
    await render(<App />);
    expect(await screen.findByTestId('screen-welcome')).toBeTruthy();
  });

  it.each([
    ['dev-login-customer', 'screen-customer-home'],
    ['dev-login-mechanicApproved', 'screen-mechanic-home'],
    ['dev-login-mechanicPending', 'screen-mechanic-onboarding'],
  ])('dev switch %s lands on %s', async (button, home) => {
    await render(<App />);
    await fireEvent.press(await screen.findByTestId(button));
    expect(await screen.findByTestId(home)).toBeTruthy();
  });

  it('role picker: "I need help" signs up a customer', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByTestId('welcome-get-started'));
    await fireEvent.press(await screen.findByTestId('role-customer'));
    expect(await screen.findByTestId('screen-customer-home')).toBeTruthy();
  });

  it('role picker: a new mechanic only sees onboarding', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByTestId('welcome-get-started'));
    await fireEvent.press(await screen.findByTestId('role-mechanic'));
    expect(await screen.findByTestId('screen-mechanic-onboarding')).toBeTruthy();
    expect(screen.queryByTestId('screen-mechanic-home')).toBeNull();
  });

  it('log out returns to the auth stack', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByTestId('dev-login-mechanicPending'));
    await fireEvent.press(await screen.findByTestId('onboarding-logout'));
    expect(await screen.findByTestId('screen-welcome')).toBeTruthy();
  });
});
