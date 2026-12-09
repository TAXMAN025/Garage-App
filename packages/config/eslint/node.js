import globals from 'globals';
import base from './base.js';

/** Node services (NestJS API, scripts) and Jest tests. */
export default [
  ...base,
  {
    name: 'garage/node',
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
    rules: {
      // Nest DI reads constructor param types via emitDecoratorMetadata; a type-only
      // import erases the class and breaks injection, so don't force them here.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];
