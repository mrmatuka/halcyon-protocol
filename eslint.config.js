import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

const engineLayerPattern = {
  group: ['react', 'react-dom', 'react-dom/*', '**/ui/**', '**/platform/**', '**/persistence/**'],
  message: 'A motorréteg nem függhet a UI-tól, a platformtól és a tárolástól.',
};
const engineRandomMessage =
  'A motorban véletlen és idő csak a kapott RNG-állapotból jöhet (determinizmus).';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'playwright-report', 'test-results'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, prettier],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  // Motorréteg (docs/engine-architecture.md 2. és 5.1 pont): tiszta, determinisztikus, UI-független.
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [engineLayerPattern] }],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: engineRandomMessage },
        { object: 'Date', property: 'now', message: engineRandomMessage },
        { object: 'performance', property: 'now', message: engineRandomMessage },
        { object: 'crypto', property: 'getRandomValues', message: engineRandomMessage },
      ],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'localStorage', 'sessionStorage', 'navigator'].map((name) => ({
          name,
          message: 'A motorréteg nem használhat böngészői API-t.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date']", message: engineRandomMessage },
      ],
    },
  },
  // A mag nem függhet a fejezetmotoroktól (csak lefelé mutató függőség).
  {
    files: ['src/engine/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            engineLayerPattern,
            {
              group: ['**/story/**', '**/explore/**'],
              message: 'A mag nem függhet a fejezetmotoroktól.',
            },
          ],
        },
      ],
    },
  },
);
