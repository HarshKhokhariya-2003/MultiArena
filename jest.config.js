const preset = require('@react-native/jest-preset/jest-preset');

module.exports = {
  ...preset,
  moduleNameMapper: { ...(preset.moduleNameMapper ?? {}), '\\.(wav|mp3)$': '<rootDir>/__mocks__/audioFileMock.js' },
  setupFiles: [...(preset.setupFiles ?? []), "<rootDir>/jest.setup.js"],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-.*|@shopify/react-native-skia)/)',
  ],
};
