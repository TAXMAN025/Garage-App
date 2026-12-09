import type { AppStack } from './selectAppStack';
import {
  authScreens,
  customerScreens,
  customerTabs,
  mechanicOnboardingScreens,
  mechanicScreens,
  mechanicTabs,
} from './registry';
import type { StubSpec } from './StubScreen';

export interface DirectoryEntry {
  name: string;
  title: string;
  /** Arguments for navigation.navigate from the root. */
  target: [string, object];
}

const sampleParams = (spec: StubSpec): object =>
  spec.links?.length || spec.data === 'job' || spec.data === 'quote' || spec.data === 'invoice'
    ? { jobId: 'job-accepted', serviceId: 'svc-tyre', vehicleId: 'veh-activa' }
    : {};

function entries(
  root: string,
  screens: Record<string, StubSpec>,
  tabsHost?: string,
): DirectoryEntry[] {
  return Object.entries(screens).map(([name, spec]) => ({
    name,
    title: spec.title,
    target: tabsHost
      ? [root, { screen: tabsHost, params: { screen: name } }]
      : [root, { screen: name, params: sampleParams(spec) }],
  }));
}

/** Screen groups for the dev directory, matching what the current role can open. */
export function directoryFor(stack: AppStack): { title: string; entries: DirectoryEntry[] }[] {
  switch (stack) {
    case 'auth':
      return [{ title: 'Auth', entries: entries('Auth', authScreens) }];
    case 'customer':
      return [
        { title: 'Tabs', entries: entries('Customer', customerTabs, 'CustomerTabs') },
        { title: 'Screens', entries: entries('Customer', customerScreens) },
      ];
    case 'mechanic':
      return [
        { title: 'Tabs', entries: entries('Mechanic', mechanicTabs, 'MechanicTabs') },
        { title: 'Screens', entries: entries('Mechanic', mechanicScreens) },
      ];
    case 'mechanicOnboarding':
      return [{ title: 'KYC', entries: entries('MechanicOnboarding', mechanicOnboardingScreens) }];
  }
}
