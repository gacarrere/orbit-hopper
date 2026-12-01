import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Code du jeu : exécuté dans le navigateur.
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Tests et fichiers de configuration : exécutés par Node.
    files: ['tests/**/*.ts', 'e2e/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
);
