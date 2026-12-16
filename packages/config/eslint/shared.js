/**
 * Rules every Garage package follows (see CLAUDE.md "Hard rules").
 * Kept plugin-free so it can be layered on top of any preset.
 */
export const garageRules = {
  name: 'garage/rules',
  rules: {
    // TypeScript strict: `any` needs an inline eslint-disable with a reason.
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
    eqeqeq: ['error', 'smart'],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    // UI uses @garage/ui-tokens only: no raw hex, no font names (CLAUDE.md).
    'no-restricted-syntax': [
      'error',
      {
        selector: 'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
        message: 'Raw hex colour. Use a token from @garage/ui-tokens.',
      },
      {
        selector: "Property[key.name='fontFamily'] > Literal",
        message: 'Literal fontFamily. Use fonts.* from @garage/ui-tokens (Space Grotesk + Inter only).',
      },
    ],
  },
};

/** For packages/ui-tokens, the one place raw values are allowed. */
export const allowRawTokens = {
  name: 'garage/allow-raw-tokens',
  rules: { 'no-restricted-syntax': 'off' },
};

export const garageIgnores = {
  name: 'garage/ignores',
  ignores: [
    '**/node_modules/**',
    '**/dist/**',
    '**/.test-dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/.next/**',
    '**/.turbo/**',
    '**/android/**',
    '**/ios/**',
    '**/src/generated/**',
  ],
};
