import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  RolePicker: undefined;
};

export type CustomerTabParamList = {
  CustomerHome: undefined;
  CustomerBookings: undefined;
  CustomerProfile: undefined;
};

export type MechanicTabParamList = {
  MechanicHome: undefined;
  MechanicJobs: undefined;
  MechanicEarnings: undefined;
  MechanicProfile: undefined;
};

export type MechanicOnboardingParamList = {
  KycStatus: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Customer: NavigatorScreenParams<CustomerTabParamList>;
  Mechanic: NavigatorScreenParams<MechanicTabParamList>;
  MechanicOnboarding: NavigatorScreenParams<MechanicOnboardingParamList>;
  /** Dev-only component gallery. */
  UiKit: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- React Navigation's typing hook
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- must be an interface merge
    interface RootParamList extends RootStackParamList {}
  }
}
