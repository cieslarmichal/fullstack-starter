import { defineConfig } from 'eslint/config';

import { createBaseConfig } from '../../eslint.base.mjs';

export default defineConfig([
  createBaseConfig(import.meta.dirname),
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': ['error', { allowHigherOrderFunctions: true }],
      '@typescript-eslint/explicit-member-accessibility': 'error',
    },
  },
]);
