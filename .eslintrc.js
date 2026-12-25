module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    // Collision categories are bit masks and the seeded PRNG is bit arithmetic: bitwise operators are intentional here.
    { files: ['src/games/shared/**/*.ts', 'src/games/shared/**/*.tsx', 'src/games/playground/**/*.ts'], rules: { 'no-bitwise': 'off' } },
  ],
  rules: {
    // `export const X = React.memo(function X() {})` is intentional (keeps display names).
    '@typescript-eslint/no-shadow': 'off',
  },
};
