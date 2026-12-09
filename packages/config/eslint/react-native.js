import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import base from './base.js';

/** React Native CLI app (no Expo). */
export default [
  ...base,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  reactHooks.configs.flat.recommended,
  {
    name: 'garage/react-native',
    settings: { react: { version: 'detect' } },
    languageOptions: {
      globals: { ...globals.node, ...globals.jest, __DEV__: 'readonly' },
    },
    rules: {
      'react/prop-types': 'off',
      // HTML-entity rule; RN <Text> renders apostrophes literally.
      'react/no-unescaped-entities': 'off',
    },
  },
];
