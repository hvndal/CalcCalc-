// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'scripts/*', 'design/*'],
  },
  {
    // the calculator engine is pure TypeScript: no UI, platform or state imports
    files: ['src/engine/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react', 'react-*', 'expo', 'expo-*', '@expo/*', '@react-native/*', 'zustand*', 'i18next*'] }],
    },
  },
]);
