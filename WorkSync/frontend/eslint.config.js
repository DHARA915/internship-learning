import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // Module boundaries: other code may only import a module through its public index.
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['@/modules/*/*', '!@/modules/*/index'], message: 'Import modules through their public index (e.g. @/modules/employee).' }],
      }],
    },
  },
  {
    // Every button is the shared Button component (variant="bare" for unstyled ones).
    files: ['src/**/*.tsx'],
    ignores: ['src/components/ui/button.tsx'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "JSXOpeningElement[name.name='button']",
        message: 'Use the shared <Button> from @/components/ui/button (variant="bare" for an unstyled one).',
      }],
    },
  },
  {
    // shadcn/ui convention: primitives export their cva variants next to the component.
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Inside a module, relative imports of its own files are fine.
    files: ['src/modules/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // A module's tests live in tests/ (same path as the code) and may reach into the module they test.
    files: ['tests/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
);
