import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../src/app/App';
import { navigationRef } from '../src/app/navigation/navigationRef';
import { mockAccounts } from '../src/features/auth/mockAccounts';
import { useAuthStore } from '../src/features/auth/store';
import { resetMockMe } from '../src/features/shared/profile/api';
import { useJobSimulator, vehicles } from '../src/mocks';

const press = async (testID: string, timeout = 1000) =>
  fireEvent.press(await screen.findByTestId(testID, {}, { timeout }));
const go = (name: string, params?: object) =>
  act(async () => {
    (navigationRef.navigate as (to: string, p?: object) => void)('Customer', {
      screen: name,
      params,
    });
  });

const initialVehicles = vehicles.map((v) => ({ ...v }));

beforeEach(() => {
  useAuthStore.getState().signOut();
  useJobSimulator.getState().setStatus(null);
  vehicles.splice(0, vehicles.length, ...initialVehicles.map((v) => ({ ...v })));
  resetMockMe();
  useAuthStore.getState().signIn(mockAccounts.customer);
});

describe('vehicles (P1.1)', () => {
  it('edits a vehicle from the list', async () => {
    const target = vehicles[0];
    if (!target) throw new Error('mock vehicles missing');
    await render(<App />);
    await go('Vehicles');
    await press(`vehicle-${target.id}`);
    expect(await screen.findByDisplayValue(target.model)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('vehicle-model'), 'Activa 125');
    await press('vehicle-save');
    expect(await screen.findByTestId('screen-Vehicles')).toBeTruthy();
    expect(await screen.findByText(`${target.brand} Activa 125`)).toBeTruthy();
  });

  it('rejects a bad plate', async () => {
    await render(<App />);
    await go('AddVehicle');
    await fireEvent.changeText(await screen.findByTestId('vehicle-brand'), 'Honda');
    await fireEvent.changeText(screen.getByTestId('vehicle-model'), 'Shine');
    await fireEvent.changeText(screen.getByTestId('vehicle-plate'), '1234');
    await press('vehicle-save');
    expect(await screen.findByText('Enter a plate like GJ 05 AB 1234')).toBeTruthy();
  });

  it('makes another vehicle the default', async () => {
    const other = vehicles.find((v) => !v.isDefault);
    if (!other) throw new Error('need a non-default mock vehicle');
    await render(<App />);
    await go('Vehicles');
    await press(`vehicle-make-default-${other.id}`);
    expect(await screen.findByText(`${other.model} is now your default`)).toBeTruthy();
    expect(vehicles.find((v) => v.id === other.id)?.isDefault).toBe(true);
    expect(vehicles.filter((v) => v.isDefault)).toHaveLength(1);
  });
});

describe('verified phone before booking (P1.1)', () => {
  it('sends an email-only customer to Add phone, then back to booking after the OTP', async () => {
    resetMockMe({ phone: null, phoneVerifiedAt: null });
    await render(<App />);
    await press('service-tyre_puncture');
    expect(await screen.findByTestId('screen-AddPhone')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('add-phone-input'), '9876500000');
    await press('add-phone-send');
    await fireEvent.changeText(await screen.findByTestId('add-phone-otp'), '000000');
    expect(await screen.findByText('Wrong code. Try again.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('add-phone-otp'), '123456');
    expect(await screen.findByTestId('screen-BookingService')).toBeTruthy();
  });

  it('lets a customer with a verified phone book straight away', async () => {
    await render(<App />);
    await press('service-tyre_puncture');
    expect(await screen.findByTestId('screen-BookingVehicle')).toBeTruthy();
  });

  it('edits the name on Edit profile', async () => {
    await render(<App />);
    await go('EditProfile');
    await fireEvent.changeText(await screen.findByTestId('edit-name'), 'Riya P');
    await press('edit-profile-save');
    expect(await screen.findByText('Profile updated')).toBeTruthy();
    expect(useAuthStore.getState().session?.name).toBe('Riya P');
  });
});
