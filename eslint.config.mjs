// ESLint: linting layer L1 (docs/development.md#enforcement-layers).
// Setup: research/0004-lint-format-typecheck.md.

import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores([
    'dist/',
    'build/',
    '.astro/',
    '.lighthouseci/',
    'test-results/',
    'playwright-report/',
    'src/content/harness-guide/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  // Plain JS files here are config and tooling run by Node, never the browser.
  { files: ['**/*.{js,mjs,cjs}'], languageOptions: { globals: globals.node } },
  // Imports that climb out of their folder use the @/ alias (ADR 0029);
  // only scripts/*.mjs, which Node runs directly, stays relative.
  {
    files: ['src/**', 'tests/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`^\.\./(?!(?:\.\./)*scripts/.+\.mjs$)`,
              message:
                'Import from src/ through @/ (ADR 0029); only scripts/*.mjs stays relative.',
            },
          ],
        },
      ],
    },
  },
]);
