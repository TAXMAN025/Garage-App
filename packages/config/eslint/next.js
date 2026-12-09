import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier';
import { garageIgnores, garageRules } from './shared.js';

/** Next.js admin panel. eslint-config-next already brings typescript-eslint. */
export default [
  ...nextVitals,
  ...nextTs,
  garageIgnores,
  { ignores: ['next-env.d.ts', 'out/**'] },
  garageRules,
  prettier,
];
