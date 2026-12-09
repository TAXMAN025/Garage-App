jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// lucide-react-native ships .mjs only; tests don't need real SVGs, so every icon is a stub View.
jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  const Icon = (props) => require('react').createElement(View, { testID: 'icon', ...props });
  return new Proxy({}, { get: (_target, name) => (name === '__esModule' ? false : Icon) });
});

jest.mock('react-native-config', () => ({
  USE_MOCKS: 'true',
  API_URL: 'http://localhost:3000/v1',
}));

require('./src/mocks/delay').setMockLatency(0);

// Native map isn't available in Jest: render plain Views.
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Mock = (props) => React.createElement(View, props, props.children);
  return {
    __esModule: true,
    default: Mock,
    Marker: Mock,
    Polyline: Mock,
    PROVIDER_GOOGLE: 'google',
  };
});
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ assets: [{ uri: 'file:///mock/photo.jpg' }] })),
  launchCamera: jest.fn(async () => ({ assets: [{ uri: 'file:///mock/camera.jpg' }] })),
}));
// Reanimated 4 + worklets run without native code via their shipped mocks.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => {
  // Only what PulseRing uses; extend as screens adopt more of the API.
  const { View } = require('react-native');
  const identity = (v) => v;
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (value) => ({ value }),
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => false,
    withRepeat: identity,
    withTiming: identity,
    Easing: { out: identity, quad: identity, ease: identity },
    ReduceMotion: { System: 'system' },
  };
});

// Tests drive the simulator explicitly.
require('./src/mocks/devSettings').useMockSettings.getState().set({ autoSimulate: false });
