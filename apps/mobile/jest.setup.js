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
