import js from '@eslint/js';
import prettierConfig from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Shared by every workspace. Formatting is Prettier's job (`npm run format`), so there are no style rules here.
export const createBaseConfig = (tsconfigRootDir) =>
  defineConfig([
    globalIgnores(['**/dist/**', '**/*.mjs', '**/*.js', 'drizzle.config.ts']),
    {
      files: ['**/*.{ts,tsx}'],
      extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
      languageOptions: { parserOptions: { projectService: true, tsconfigRootDir } },
      plugins: { perfectionist },
      rules: {
        curly: ['error', 'multi-line'],
        'lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],
        'no-useless-rename': 'error',
        'object-shorthand': 'error',
        '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
        '@typescript-eslint/no-extraneous-class': 'off',
        '@typescript-eslint/no-empty-function': 'off',
        '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
        '@typescript-eslint/no-unnecessary-condition': ['error', { allowConstantLoopConditions: true }],
        '@typescript-eslint/no-unnecessary-type-parameters': 'off',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
        '@typescript-eslint/require-await': 'off',
        '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        'perfectionist/sort-imports': [
          'error',
          {
            groups: ['side-effect', ['builtin', 'external'], 'internal', 'parent', ['sibling', 'index']],
            internalPattern: ['^@/.+'],
            newlinesBetween: 'ignore',
            order: 'asc',
            type: 'natural',
          },
        ],
      },
    },
    prettierConfig,
  ]);
