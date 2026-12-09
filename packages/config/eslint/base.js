import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import { garageIgnores, garageRules } from './shared.js';

/** Base flat config for any TypeScript package. */
export default tseslint.config(
  garageIgnores,
  js.configs.recommended,
  ...tseslint.configs.recommended,
  garageRules,
  {
    name: 'garage/js-files',
    files: ['**/*.{js,cjs,mjs}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  prettier,
);
