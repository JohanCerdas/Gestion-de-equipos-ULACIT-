export default {
  testEnvironment: 'node',
  transform: {},
  coverageDirectory: 'reports/coverage',
  coverageReporters: ['text', 'html', 'json-summary'],
  testMatch: ['**/tests/unit/**/*.test.js'],
  collectCoverageFrom: [
    'src/domain/**/*.js',
    'src/campus/rules.js',
    'src/campus/store.js',
    'src/campus/storage.js',
    'src/campus/routes.js',
  ],
};
